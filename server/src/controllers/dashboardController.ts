import { Response } from 'express';
import { getPool, isDbActive, fallbackStore, sql, getDbStatus } from '../config/db';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import {
  calculateTargetEngine,
  generateDailySpendingPoints,
  calculateCategoryDistribution,
  DashboardPayload,
  Expense,
  Loan,
  ExpenseCategory,
  PaymentMethod
} from '@expense-tracker/shared';

export async function getDashboardData(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;

  let monthlyIncome = 98000.0;
  let userEmail = 'admin@expensetracker.local';
  let userCreatedAt = new Date().toISOString();
  let expenses: Expense[] = [];
  let loans: Loan[] = [];
  let categories: ExpenseCategory[] = [];
  let paymentMethods: PaymentMethod[] = [];

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        // User Info
        const userRes = await pool.request()
          .input('UserId', sql.Int, userId)
          .query('SELECT TOP 1 Id, Email, CAST(MonthlyIncome AS FLOAT) AS MonthlyIncome, CreatedAt FROM Users WHERE Id = @UserId');
        if (userRes.recordset.length > 0) {
          monthlyIncome = userRes.recordset[0].MonthlyIncome;
          userEmail = userRes.recordset[0].Email;
          userCreatedAt = userRes.recordset[0].CreatedAt;
        }

        // Categories
        const catRes = await pool.request().query('SELECT Id AS id, Name AS name, Icon AS icon, Type AS type, IsActive AS isActive FROM ExpenseCategories WHERE IsActive = 1');
        categories = catRes.recordset;

        // Payment Methods
        const pmRes = await pool.request().query('SELECT Id AS id, Name AS name FROM PaymentMethods');
        paymentMethods = pmRes.recordset;

        // Expenses (last 60 days)
        const expRes = await pool.request()
          .input('UserId', sql.Int, userId)
          .query(`
            SELECT 
              e.Id AS id,
              e.UserId AS userId,
              CAST(e.Amount AS FLOAT) AS amount,
              e.CategoryId AS categoryId,
              e.PaymentMethodId AS paymentMethodId,
              CONVERT(VARCHAR(10), e.ExpenseDate, 120) AS expenseDate,
              e.Description AS description,
              e.CreatedAt AS createdAt,
              e.IsActive AS isActive,
              c.Name AS categoryName,
              c.Icon AS categoryIcon,
              p.Name AS paymentMethodName
            FROM Expenses e
            JOIN ExpenseCategories c ON e.CategoryId = c.Id
            JOIN PaymentMethods p ON e.PaymentMethodId = p.Id
            WHERE e.UserId = @UserId AND e.IsActive = 1
            ORDER BY e.ExpenseDate DESC, e.CreatedAt DESC
          `);
        expenses = expRes.recordset;

        // Loans
        const loanRes = await pool.request()
          .input('UserId', sql.Int, userId)
          .query(`
            SELECT 
              l.Id AS id,
              l.UserId AS userId,
              l.LoanName AS loanName,
              l.LoanType AS loanType,
              CAST(l.OriginalPrincipal AS FLOAT) AS originalPrincipal,
              CAST(l.InterestRateAnnual AS FLOAT) AS interestRateAnnual,
              l.TenureMonths AS tenureMonths,
              CAST(l.CurrentOutstanding AS FLOAT) AS currentOutstanding,
              CAST(l.MonthlyEMI AS FLOAT) AS monthlyEMI,
              CONVERT(VARCHAR(10), l.StartDate, 120) AS startDate,
              CONVERT(VARCHAR(10), l.MaturityDate, 120) AS maturityDate,
              l.IsActive AS isActive,
              ISNULL(SUM(CAST(r.TotalPaid AS FLOAT)), 0) AS totalPaidSoFar
            FROM Loans l
            LEFT JOIN LoanRepayments r ON l.Id = r.LoanId
            WHERE l.UserId = @UserId AND l.IsActive = 1
            GROUP BY 
              l.Id, l.UserId, l.LoanName, l.LoanType, l.OriginalPrincipal, 
              l.InterestRateAnnual, l.TenureMonths, l.CurrentOutstanding, 
              l.MonthlyEMI, l.StartDate, l.MaturityDate, l.IsActive
          `);
        loans = loanRes.recordset.map((loan: any) => {
          const orig = loan.originalPrincipal || 0;
          const curr = loan.currentOutstanding || 0;
          const repaid = Math.max(0, orig - curr);
          return {
            ...loan,
            totalPaidSoFar: loan.totalPaidSoFar || repaid,
            progressPercent: orig > 0 ? Math.min(100, Math.round((repaid / orig) * 100)) : 0
          };
        });
      }
    } catch (err: any) {
      console.error('getDashboardData DB error:', err.message);
    }
  }

  // If DB was not active or returned empty
  if (categories.length === 0) {
    const user = fallbackStore.users.find(u => u.id === userId) || fallbackStore.users[0];
    monthlyIncome = user.monthlyIncome;
    userEmail = user.email;
    userCreatedAt = user.createdAt;
    categories = fallbackStore.categories;
    paymentMethods = fallbackStore.paymentMethods;
    expenses = fallbackStore.expenses
      .filter(e => e.userId === userId && e.isActive)
      .map(e => {
        const cat = categories.find(c => c.id === e.categoryId);
        const pm = paymentMethods.find(p => p.id === e.paymentMethodId);
        return {
          ...e,
          categoryName: cat?.name || 'Other',
          categoryIcon: cat?.icon || '📦',
          paymentMethodName: pm?.name || 'UPI'
        };
      })
      .sort((a, b) => (b.expenseDate > a.expenseDate ? 1 : -1));

    loans = fallbackStore.loans
      .filter(l => l.userId === userId && l.isActive)
      .map(loan => {
        const reps = fallbackStore.loanRepayments.filter(r => r.loanId === loan.id);
        const totalPaid = reps.reduce((s, r) => s + r.totalPaid, 0);
        const repaid = Math.max(totalPaid, loan.originalPrincipal - loan.currentOutstanding);
        return {
          ...loan,
          totalPaidSoFar: repaid,
          progressPercent: loan.originalPrincipal > 0 ? Math.min(100, Math.round((repaid / loan.originalPrincipal) * 100)) : 0
        };
      });
  }

  // Compute Target Metrics Engine
  const metrics = calculateTargetEngine(monthlyIncome, loans, expenses, 0, new Date());

  // 14-day spending trajectory
  const dailySpendingHistory = generateDailySpendingPoints(expenses, metrics.dailyTarget, 14, new Date());

  // Category Distribution
  const categoryDistribution = calculateCategoryDistribution(expenses);

  const payload: DashboardPayload & { dbStatus: any } = {
    user: {
      id: userId,
      email: userEmail,
      monthlyIncome,
      createdAt: userCreatedAt
    },
    metrics,
    recentExpenses: expenses.slice(0, 15),
    categories,
    paymentMethods,
    loans,
    dailySpendingHistory,
    categoryDistribution,
    dbStatus: getDbStatus()
  };

  return res.json(payload);
}
