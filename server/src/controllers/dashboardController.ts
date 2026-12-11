import { Response } from 'express';
import { getPool, isDbActive, fallbackStore, sql, getDbStatus } from '../config/db';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import {
  calculateTargetEngine,
  generateDailySpendingPoints,
  calculateCategoryDistribution,
  calculateDebtRepaymentDistribution,
  computeLoanCycleStatus,
  isDebtRepaymentExpense,
  buildErpSpendForecast,
  buildCashflowTraceReport,
  DashboardPayload,
  Expense,
  Loan,
  LoanRepayment,
  BankTransaction,
  PlannedEvent,
  ExpenseCategory,
  PaymentMethod
} from '@expense-tracker/shared';
import { getPlannedEventsForUser } from './plannedEventController';

// High-speed in-memory cache for static reference tables (5-minute TTL)
interface RefDataCache {
  timestamp: number;
  categories: ExpenseCategory[];
  loanCategories: any[];
  paymentMethods: PaymentMethod[];
}

let refCache: RefDataCache | null = null;
const REF_CACHE_TTL = 5 * 60 * 1000;

export function invalidateReferenceCache() {
  refCache = null;
}

async function getReferenceData(pool: any): Promise<{ categories: ExpenseCategory[]; loanCategories: any[]; paymentMethods: PaymentMethod[] }> {
  if (refCache && (Date.now() - refCache.timestamp < REF_CACHE_TTL) && refCache.categories.length > 0) {
    return refCache;
  }

  try {
    const [catRes, lcRes, pmRes] = await Promise.all([
      pool.request().query('SELECT Id AS id, Name AS name, Icon AS icon, Type AS type, COALESCE(IsDebtRepayment, FALSE) AS isDebtRepayment, IsActive AS isActive FROM ExpenseCategories WHERE IsActive = 1'),
      pool.request().query('SELECT Id AS id, Name AS name, Icon AS icon, Direction AS direction, IsActive AS isActive FROM LoanCategories WHERE IsActive = 1 ORDER BY Id ASC').catch(() => ({ recordset: [] })),
      pool.request().query('SELECT Id AS id, Name AS name FROM PaymentMethods').catch(() => ({ recordset: [] }))
    ]);

    refCache = {
      timestamp: Date.now(),
      categories: catRes.recordset || [],
      loanCategories: lcRes.recordset || [],
      paymentMethods: pmRes.recordset || []
    };
    return refCache;
  } catch (err) {
    return {
      categories: fallbackStore.categories,
      loanCategories: [],
      paymentMethods: fallbackStore.paymentMethods
    };
  }
}

export async function getDashboardData(req: AuthenticatedRequest, res: Response) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Surrogate-Control', 'no-store');

  const userId = req.user?.id || 1;

  let monthlyIncome = 0.0;
  let salaryDay = 1;
  let dailyBudgetMode: 'dynamic' | 'custom' = 'dynamic';
  let customDailyTarget = 0;
  let targetSavings = 0;
  let userEmail = req.user?.email || 'user@expensetracker.local';
  let userCreatedAt = new Date().toISOString();
  let expenses: Expense[] = [];
  let loans: Loan[] = [];
  let categories: ExpenseCategory[] = [];
  let loanCategories: any[] = [];
  let paymentMethods: PaymentMethod[] = [];
  let dbBankAccounts: any[] = [];
  let dbBankTransactions: BankTransaction[] = [];
  let dbRecentRepayments: LoanRepayment[] = [];
  let plannedEvents: PlannedEvent[] = [];

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        // Execute Reference Data + User Queries simultaneously in parallel via Promise.all
        // This cuts down response latency from 7 sequential round trips (~1.8s) to 1 concurrent window (~200ms)!
        const [refData, userRes, expRes, loanRes, bankRes, repRes, bankTxRes, plannedRes] = await Promise.all([
          getReferenceData(pool),
          pool.request()
            .input('UserId', sql.Int, userId)
            .query(`
              SELECT TOP 1 
                UserId AS id, Email, DisplayName,
                CAST(MonthlyIncome AS FLOAT) AS MonthlyIncome,
                UpdatedAt AS CreatedAt,
                ISNULL(SalaryDay, 1) AS SalaryDay,
                ISNULL(DailyBudgetMode, 'dynamic') AS DailyBudgetMode,
                CAST(ISNULL(CustomDailyTarget, 0) AS FLOAT) AS CustomDailyTarget,
                CAST(ISNULL(TargetSavings, 0) AS FLOAT) AS TargetSavings
              FROM UserSettings 
              WHERE UserId = @UserId
            `).catch(() => ({ recordset: [] })),
          pool.request()
            .input('UserId', sql.Int, userId)
            .query(`
              SELECT 
                e.Id AS id,
                e.UserId AS userId,
                CAST(e.Amount AS FLOAT) AS amount,
                e.CategoryId AS categoryId,
                e.PaymentMethodId AS paymentMethodId,
                e.BankAccountId AS bankAccountId,
                CONVERT(VARCHAR(10), e.ExpenseDate, 120) AS expenseDate,
                e.Description AS description,
                e.CreatedAt AS createdAt,
                e.IsActive AS isActive,
                c.Name AS categoryName,
                c.Icon AS categoryIcon,
                c.Type AS categoryType,
                COALESCE(c.IsDebtRepayment, FALSE) AS isDebtRepayment,
                p.Name AS paymentMethodName,
                b.BankName AS bankName
              FROM Expenses e
              JOIN ExpenseCategories c ON e.CategoryId = c.Id
              JOIN PaymentMethods p ON e.PaymentMethodId = p.Id
              LEFT JOIN BankAccounts b ON e.BankAccountId = b.Id
              WHERE e.UserId = @UserId AND e.IsActive = 1
              ORDER BY e.ExpenseDate DESC, e.CreatedAt DESC
            `).catch(() => ({ recordset: [] })),
          pool.request()
            .input('UserId', sql.Int, userId)
            .query(`
              SELECT 
                l.Id AS id,
                l.UserId AS userId,
                l.LoanName AS loanName,
                l.LoanType AS loanType,
                ISNULL(l.Direction, 'BORROWED') AS direction,
                CAST(l.OriginalPrincipal AS FLOAT) AS originalPrincipal,
                CAST(l.InterestRateAnnual AS FLOAT) AS interestRateAnnual,
                l.TenureMonths AS tenureMonths,
                CAST(l.CurrentOutstanding AS FLOAT) AS currentOutstanding,
                CAST(l.MonthlyEMI AS FLOAT) AS monthlyEMI,
                ISNULL(l.EmiDayOfMonth, 5) AS emiDayOfMonth,
                ISNULL(l.IsEmiActive, 1) AS isEmiActive,
                l.BorrowerName AS borrowerName,
                l.BorrowerContact AS borrowerContact,
                CONVERT(VARCHAR(10), l.StartDate, 120) AS startDate,
                CONVERT(VARCHAR(10), l.MaturityDate, 120) AS maturityDate,
                CONVERT(VARCHAR(10), l.DueDate, 120) AS dueDate,
                l.IsActive AS isActive,
                ISNULL(SUM(CAST(r.TotalPaid AS FLOAT)), 0) AS totalPaidSoFar
              FROM Loans l
              LEFT JOIN LoanRepayments r ON l.Id = r.LoanId
              WHERE l.UserId = @UserId AND l.IsActive = 1
              GROUP BY 
                l.Id, l.UserId, l.LoanName, l.LoanType, l.Direction, l.OriginalPrincipal, 
                l.InterestRateAnnual, l.TenureMonths, l.CurrentOutstanding, 
                l.MonthlyEMI, l.EmiDayOfMonth, l.IsEmiActive, l.BorrowerName, l.BorrowerContact,
                l.StartDate, l.MaturityDate, l.DueDate, l.IsActive
            `).catch(() => ({ recordset: [] })),
          pool.request()
            .input('UserId', sql.Int, userId)
            .query(`
              SELECT 
                Id AS id,
                UserId AS userId,
                BankName AS bankName,
                AccountType AS accountType,
                CAST(CurrentBalance AS FLOAT) AS currentBalance,
                IsPrimarySalary AS isPrimarySalary,
                AccountNumberMasked AS accountNumberMasked,
                CONVERT(VARCHAR(10), LastUpdated, 120) AS lastUpdated
              FROM BankAccounts
              WHERE UserId = @UserId
              ORDER BY IsPrimarySalary DESC, Id ASC
            `).catch(() => ({ recordset: [] })),
          pool.request()
            .input('UserId', sql.Int, userId)
            .query(`
              SELECT
                r.Id AS id,
                r.LoanId AS loanId,
                l.LoanName AS loanName,
                l.LoanType AS loanType,
                ISNULL(l.Direction, 'BORROWED') AS direction,
                CONVERT(VARCHAR(10), r.PaymentDate, 120) AS paymentDate,
                CAST(r.TotalPaid AS FLOAT) AS totalPaid,
                CAST(r.PrincipalComponent AS FLOAT) AS principalComponent,
                CAST(r.InterestComponent AS FLOAT) AS interestComponent,
                r.RepaymentType AS repaymentType,
                r.Notes AS notes
              FROM LoanRepayments r
              JOIN Loans l ON r.LoanId = l.Id
              WHERE l.UserId = @UserId AND l.IsActive = 1
              ORDER BY r.PaymentDate DESC, r.Id DESC
            `).catch(() => ({ recordset: [] })),
          pool.request()
            .input('UserId', sql.Int, userId)
            .query(`
              SELECT
                t.Id AS id,
                t.UserId AS userId,
                t.BankAccountId AS bankAccountId,
                b.BankName AS bankName,
                t.TransactionType AS transactionType,
                CAST(t.Amount AS FLOAT) AS amount,
                t.SourceOrRecipient AS sourceOrRecipient,
                t.Category AS category,
                CONVERT(VARCHAR(10), t.TransactionDate, 120) AS transactionDate,
                t.Notes AS notes,
                t.CreatedAt AS createdAt
              FROM BankTransactions t
              LEFT JOIN BankAccounts b ON t.BankAccountId = b.Id
              WHERE t.UserId = @UserId
              ORDER BY t.TransactionDate DESC, t.Id DESC
            `).catch(() => ({ recordset: [] })),
          getPlannedEventsForUser(userId, pool)
        ]);

        categories = refData.categories;
        loanCategories = refData.loanCategories;
        paymentMethods = refData.paymentMethods;
        expenses = expRes.recordset || [];
        dbBankAccounts = bankRes.recordset || [];
        dbRecentRepayments = repRes.recordset || [];
        dbBankTransactions = bankTxRes.recordset || [];
        plannedEvents = plannedRes || [];

        // Parse UserSettings
        if (userRes.recordset && userRes.recordset.length > 0) {
          const row = userRes.recordset[0];
          monthlyIncome = Number(row.MonthlyIncome || 0);
          salaryDay = Number(row.SalaryDay || 1);
          dailyBudgetMode = row.DailyBudgetMode || 'dynamic';
          customDailyTarget = Number(row.CustomDailyTarget || 0);
          targetSavings = Number(row.TargetSavings || 0);
          userEmail = row.Email;
          userCreatedAt = row.CreatedAt;
        } else {
          // Fallback user settings check
          try {
            const fallbackUserRes = await pool.request()
              .input('UserId', sql.Int, userId)
              .query('SELECT Id, Email, CAST(MonthlyIncome AS FLOAT) AS MonthlyIncome, CreatedAt FROM Users WHERE Id = @UserId');
            if (fallbackUserRes.recordset && fallbackUserRes.recordset.length > 0) {
              const uRow = fallbackUserRes.recordset[0];
              userEmail = uRow.Email;
              monthlyIncome = Number(uRow.MonthlyIncome || 0);
              userCreatedAt = uRow.CreatedAt;
            }
          } catch (e) {}
        }

        // Parse Loans & enrich with current cycle payment status
        const debtExpenses = expenses.filter(isDebtRepaymentExpense);
        loans = (loanRes.recordset || []).map((loan: any) => {
          const orig = loan.originalPrincipal || 0;
          const curr = loan.currentOutstanding || 0;
          const repaid = Math.max(0, orig - curr);
          const todayStr = new Date().toISOString().split('T')[0];
          const isOverdue = Boolean(loan.dueDate && loan.dueDate < todayStr && curr > 0);
          const daysUntilDue = loan.dueDate
            ? Math.round((new Date(loan.dueDate).getTime() - new Date(todayStr).getTime()) / 86400000)
            : undefined;

          const baseLoan: Loan = {
            ...loan,
            direction: loan.direction || (loan.loanType === 'Personal Lending (Given)' ? 'LENT' : 'BORROWED'),
            emiDayOfMonth: loan.emiDayOfMonth || 5,
            isEmiActive: loan.isEmiActive !== false,
            totalPaidSoFar: loan.totalPaidSoFar || repaid,
            progressPercent: orig > 0 ? Math.min(100, Math.round((repaid / orig) * 100)) : 0,
            isOverdue,
            daysUntilDue
          };
          const cycleStatus = computeLoanCycleStatus(baseLoan, dbRecentRepayments, debtExpenses);
          return { ...baseLoan, ...cycleStatus };
        });
      }
    } catch (err: any) {
      console.error('getDashboardData DB error:', err.message);
    }
  }

  // If DB was not active or returned empty
  if (categories.length === 0) {
    const user = fallbackStore.users.find(u => u.id === userId) || {
      id: userId,
      email: req.user?.email || 'user@expensetracker.local',
      monthlyIncome: 0,
      salaryDay: 1,
      dailyBudgetMode: 'dynamic' as const,
      customDailyTarget: 0,
      targetSavings: 0,
      createdAt: new Date().toISOString()
    };
    monthlyIncome = user.monthlyIncome || 0;
    salaryDay = user.salaryDay || 1;
    dailyBudgetMode = user.dailyBudgetMode || 'dynamic';
    customDailyTarget = user.customDailyTarget || 0;
    targetSavings = user.targetSavings || 0;
    userEmail = user.email || req.user?.email || 'user@expensetracker.local';
    userCreatedAt = user.createdAt || new Date().toISOString();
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
          categoryType: cat?.type || 'Expense',
          isDebtRepayment: Boolean(cat?.isDebtRepayment),
          paymentMethodName: pm?.name || 'UPI'
        };
      })
      .sort((a, b) => (b.expenseDate > a.expenseDate ? 1 : -1));

    const fbDebtExpenses = expenses.filter(isDebtRepaymentExpense);
    loans = fallbackStore.loans
      .filter(l => l.userId === userId && l.isActive)
      .map(loan => {
        const reps = fallbackStore.loanRepayments.filter(r => r.loanId === loan.id);
        const totalPaid = reps.reduce((s, r) => s + r.totalPaid, 0);
        const repaid = Math.max(totalPaid, loan.originalPrincipal - loan.currentOutstanding);
        const todayStr = new Date().toISOString().split('T')[0];
        const isOverdue = Boolean(loan.dueDate && loan.dueDate < todayStr && loan.currentOutstanding > 0);
        const daysUntilDue = loan.dueDate
          ? Math.round((new Date(loan.dueDate).getTime() - new Date(todayStr).getTime()) / 86400000)
          : undefined;

        const baseLoan: Loan = {
          ...loan,
          direction: loan.direction || (loan.loanType === 'Personal Lending (Given)' ? 'LENT' : 'BORROWED'),
          emiDayOfMonth: loan.emiDayOfMonth || 5,
          isEmiActive: loan.isEmiActive !== false,
          totalPaidSoFar: repaid,
          progressPercent: loan.originalPrincipal > 0 ? Math.min(100, Math.round((repaid / loan.originalPrincipal) * 100)) : 0,
          isOverdue,
          daysUntilDue
        };
        const cycleStatus = computeLoanCycleStatus(baseLoan, reps as any, fbDebtExpenses);
        return { ...baseLoan, ...cycleStatus };
      });
  }

  // Bank Accounts & Total Liquid Cash
  const bankAccounts = isDbActive()
    ? (dbBankAccounts || [])
    : (fallbackStore.bankAccounts || []).filter(b => b.userId === userId);
  const totalLiquidCash = bankAccounts.reduce((sum, b) => sum + Number(b.currentBalance || 0), 0);

  // Compute Target Metrics Engine with configurable Salary Day and Budget Mode
  const metrics = calculateTargetEngine(
    monthlyIncome,
    loans,
    expenses,
    targetSavings,
    new Date(),
    salaryDay,
    dailyBudgetMode,
    customDailyTarget,
    totalLiquidCash
  );
  metrics.totalLiquidCash = totalLiquidCash;

  // 14-day spending trajectory
  const dailySpendingHistory = generateDailySpendingPoints(expenses, metrics.dailyTarget, 14, new Date());

  // Category Distribution (variable expenses) & Debt Repayment Distribution
  const categoryDistribution = calculateCategoryDistribution(expenses);
  const debtRepaymentDistribution = calculateDebtRepaymentDistribution(expenses);

  const effectiveBankTransactions = isDbActive()
    ? dbBankTransactions
    : (fallbackStore.bankTransactions || []).filter(t => t.userId === userId);

  const effectiveLoanRepayments = isDbActive()
    ? dbRecentRepayments
    : (fallbackStore.loanRepayments || []) as unknown as LoanRepayment[];

  const effectivePlannedEvents = isDbActive()
    ? plannedEvents
    : (fallbackStore.plannedEvents || []).filter(p => p.userId === userId);

  const erpForecast = buildErpSpendForecast({
    expenses,
    bankTransactions: effectiveBankTransactions,
    loanRepayments: effectiveLoanRepayments,
    loans,
    plannedEvents: effectivePlannedEvents,
    monthlyIncome,
    salaryDay,
    targetSavings,
    currentDate: new Date()
  });

  const payload: DashboardPayload & { dbStatus: any } = {
    user: {
      id: userId,
      email: userEmail,
      monthlyIncome,
      salaryDay,
      dailyBudgetMode,
      customDailyTarget,
      targetSavings,
      createdAt: userCreatedAt
    },
    metrics,
    recentExpenses: expenses.slice(0, 15),
    allExpenses: expenses,
    categories,
    loanCategories: loanCategories.length > 0 ? loanCategories : [
      { id: 1, name: 'Bank Loan', icon: '🏦', direction: 'BORROWED', isActive: true },
      { id: 2, name: 'Credit Card', icon: '💳', direction: 'BORROWED', isActive: true },
      { id: 3, name: 'Gold Loan', icon: '💰', direction: 'BORROWED', isActive: true },
      { id: 4, name: 'Friend/Family', icon: '🤝', direction: 'BOTH', isActive: true },
      { id: 5, name: 'Personal Loan', icon: '💼', direction: 'BORROWED', isActive: true },
      { id: 6, name: 'Vehicle Loan', icon: '🚗', direction: 'BORROWED', isActive: true },
      { id: 7, name: 'Home Loan', icon: '🏠', direction: 'BORROWED', isActive: true },
      { id: 8, name: 'Education Loan', icon: '🎓', direction: 'BORROWED', isActive: true },
      { id: 9, name: 'Personal Lending (Given)', icon: '💸', direction: 'LENT', isActive: true }
    ],
    paymentMethods,
    loans,
    bankAccounts,
    bankTransactions: effectiveBankTransactions,
    loanRepayments: effectiveLoanRepayments,
    plannedEvents: effectivePlannedEvents,
    erpForecast,
    dailySpendingHistory,
    categoryDistribution,
    debtRepaymentDistribution,
    dbStatus: getDbStatus()
  };

  return res.json(payload);
}

/**
 * Standalone Date-Range Cashflow Trace & ERP Forecast API
 * GET /api/analytics/trace?from=YYYY-MM-DD&to=YYYY-MM-DD&category=...
 */
export async function getAnalyticsTrace(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const now = new Date();
  const defaultFrom = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const defaultTo = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const fromDate = ((req.query.from as string) || defaultFrom).slice(0, 10);
  const toDate = ((req.query.to as string) || defaultTo).slice(0, 10);
  const categoryFilter = (req.query.category as string) || 'ALL';

  let expenses: Expense[] = [];
  let bankTransactions: BankTransaction[] = [];
  let loanRepayments: LoanRepayment[] = [];
  let loans: Loan[] = [];
  let monthlyIncome = 0;
  let salaryDay = 1;
  let targetSavings = 0;

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        const [userRes, expRes, loanRes, repRes, bankTxRes] = await Promise.all([
          pool.request()
            .input('UserId', sql.Int, userId)
            .query(`SELECT TOP 1 CAST(MonthlyIncome AS FLOAT) AS MonthlyIncome, ISNULL(SalaryDay, 1) AS SalaryDay, CAST(ISNULL(TargetSavings, 0) AS FLOAT) AS TargetSavings FROM UserSettings WHERE UserId = @UserId`)
            .catch(() => ({ recordset: [] })),
          pool.request()
            .input('UserId', sql.Int, userId)
            .query(`
              SELECT e.Id AS id, e.UserId AS userId, CAST(e.Amount AS FLOAT) AS amount,
                e.CategoryId AS categoryId, e.PaymentMethodId AS paymentMethodId, e.BankAccountId AS bankAccountId,
                CONVERT(VARCHAR(10), e.ExpenseDate, 120) AS expenseDate, e.Description AS description,
                e.CreatedAt AS createdAt, e.IsActive AS isActive,
                c.Name AS categoryName, c.Icon AS categoryIcon, c.Type AS categoryType,
                COALESCE(c.IsDebtRepayment, FALSE) AS isDebtRepayment
              FROM Expenses e
              JOIN ExpenseCategories c ON e.CategoryId = c.Id
              WHERE e.UserId = @UserId AND e.IsActive = 1
              ORDER BY e.ExpenseDate DESC
            `).catch(() => ({ recordset: [] })),
          pool.request()
            .input('UserId', sql.Int, userId)
            .query(`SELECT Id AS id, UserId AS userId, LoanName AS loanName, LoanType AS loanType, ISNULL(Direction, 'BORROWED') AS direction, CAST(CurrentOutstanding AS FLOAT) AS currentOutstanding, CAST(MonthlyEMI AS FLOAT) AS monthlyEMI, ISNULL(IsEmiActive, 1) AS isEmiActive, IsActive AS isActive FROM Loans WHERE UserId = @UserId AND IsActive = 1`)
            .catch(() => ({ recordset: [] })),
          pool.request()
            .input('UserId', sql.Int, userId)
            .query(`
              SELECT r.Id AS id, r.LoanId AS loanId, l.LoanName AS loanName, ISNULL(l.Direction, 'BORROWED') AS direction,
                CONVERT(VARCHAR(10), r.PaymentDate, 120) AS paymentDate,
                CAST(r.TotalPaid AS FLOAT) AS totalPaid,
                CAST(r.PrincipalComponent AS FLOAT) AS principalComponent,
                CAST(r.InterestComponent AS FLOAT) AS interestComponent,
                r.RepaymentType AS repaymentType
              FROM LoanRepayments r
              JOIN Loans l ON r.LoanId = l.Id
              WHERE l.UserId = @UserId AND l.IsActive = 1
            `).catch(() => ({ recordset: [] })),
          pool.request()
            .input('UserId', sql.Int, userId)
            .query(`
              SELECT Id AS id, UserId AS userId, BankAccountId AS bankAccountId, TransactionType AS transactionType,
                CAST(Amount AS FLOAT) AS amount, SourceOrRecipient AS sourceOrRecipient, Category AS category,
                CONVERT(VARCHAR(10), TransactionDate, 120) AS transactionDate, Notes AS notes, CreatedAt AS createdAt
              FROM BankTransactions
              WHERE UserId = @UserId
            `).catch(() => ({ recordset: [] }))
        ]);

        if (userRes.recordset?.[0]) {
          monthlyIncome = Number(userRes.recordset[0].MonthlyIncome || 0);
          salaryDay = Number(userRes.recordset[0].SalaryDay || 1);
          targetSavings = Number(userRes.recordset[0].TargetSavings || 0);
        }
        expenses = expRes.recordset || [];
        loans = loanRes.recordset || [];
        loanRepayments = repRes.recordset || [];
        bankTransactions = bankTxRes.recordset || [];
      }
    } catch (err: any) {
      console.error('getAnalyticsTrace DB error:', err.message);
    }
  } else {
    const fbUser = fallbackStore.users.find(u => u.id === userId);
    monthlyIncome = fbUser?.monthlyIncome || 0;
    salaryDay = fbUser?.salaryDay || 1;
    targetSavings = fbUser?.targetSavings || 0;
    const fbCats = fallbackStore.categories || [];
    expenses = (fallbackStore.expenses || [])
      .filter(e => e.userId === userId && e.isActive)
      .map(e => {
        const cat = fbCats.find(c => c.id === e.categoryId);
        return {
          ...e,
          categoryName: cat?.name || 'Other',
          categoryIcon: cat?.icon || '📦',
          categoryType: cat?.type || 'Expense',
          isDebtRepayment: Boolean(cat?.isDebtRepayment)
        };
      }) as any;
    loans = (fallbackStore.loans || []).filter(l => l.userId === userId && l.isActive) as any;
    loanRepayments = (fallbackStore.loanRepayments || []) as any;
    bankTransactions = (fallbackStore.bankTransactions || []).filter(t => t.userId === userId);
  }

  const trace = buildCashflowTraceReport({
    fromDate,
    toDate,
    expenses,
    bankTransactions,
    loanRepayments,
    categoryFilter,
    monthlyIncome,
    salaryDay
  });

  const forecast = buildErpSpendForecast({
    expenses,
    bankTransactions,
    loanRepayments,
    loans,
    monthlyIncome,
    salaryDay,
    targetSavings,
    currentDate: now
  });

  return res.json({ trace, forecast });
}
