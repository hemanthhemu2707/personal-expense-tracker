import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { getPool, isDbActive, fallbackStore, sql } from '../config/db';

export async function exportExpensesCSV(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const { startDate, endDate, categoryId } = req.query;

  let records: any[] = [];

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        let query = `
          SELECT 
            CONVERT(VARCHAR(10), e.ExpenseDate, 120) AS Date,
            c.Name AS Category,
            p.Name AS PaymentMode,
            CAST(e.Amount AS FLOAT) AS Amount,
            ISNULL(e.Description, '') AS Description
          FROM Expenses e
          JOIN ExpenseCategories c ON e.CategoryId = c.Id
          JOIN PaymentMethods p ON e.PaymentMethodId = p.Id
          WHERE e.UserId = @UserId AND e.IsActive = 1
        `;
        const r = pool.request().input('UserId', sql.Int, userId);
        if (startDate) {
          query += ' AND e.ExpenseDate >= @StartDate';
          r.input('StartDate', sql.Date, startDate as string);
        }
        if (endDate) {
          query += ' AND e.ExpenseDate <= @EndDate';
          r.input('EndDate', sql.Date, endDate as string);
        }
        if (categoryId) {
          query += ' AND e.CategoryId = @CategoryId';
          r.input('CategoryId', sql.Int, parseInt(categoryId as string, 10));
        }
        query += ' ORDER BY e.ExpenseDate DESC';
        const resDb = await r.query(query);
        records = resDb.recordset;
      }
    } catch (e) {}
  }

  if (records.length === 0) {
    records = fallbackStore.expenses
      .filter(e => e.userId === userId && e.isActive)
      .map(e => {
        const cat = fallbackStore.categories.find(c => c.id === e.categoryId);
        const pm = fallbackStore.paymentMethods.find(p => p.id === e.paymentMethodId);
        return {
          Date: e.expenseDate,
          Category: cat?.name || 'Other',
          PaymentMode: pm?.name || 'UPI',
          Amount: e.amount,
          Description: e.description || ''
        };
      });
  }

  // Construct CSV
  const headers = ['Date', 'Category', 'Payment Mode', 'Amount (INR)', 'Description'];
  const rows = records.map(r => [
    `"${r.Date}"`,
    `"${r.Category}"`,
    `"${r.PaymentMode}"`,
    r.Amount,
    `"${(r.Description || '').replace(/"/g, '""')}"`
  ]);

  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="Expense_Ledger.csv"');
  return res.send(csv);
}
