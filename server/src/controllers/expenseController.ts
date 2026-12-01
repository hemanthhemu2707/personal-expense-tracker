import { Response } from 'express';
import { getPool, isDbActive, fallbackStore, sql } from '../config/db';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { Expense, isDebtRepaymentExpense } from '@expense-tracker/shared';
import { triggerBudgetBreachAlert } from '../services/emailService';

export async function getExpenses(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const {
    startDate,
    endDate,
    categoryId,
    paymentMethodId,
    minAmount,
    maxAmount,
    search,
    limit = 100,
    offset = 0
  } = req.query;

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        let query = `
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
            c.Type AS categoryType,
            COALESCE(c.IsDebtRepayment, FALSE) AS isDebtRepayment,
            p.Name AS paymentMethodName
          FROM Expenses e
          JOIN ExpenseCategories c ON e.CategoryId = c.Id
          JOIN PaymentMethods p ON e.PaymentMethodId = p.Id
          WHERE e.UserId = @UserId AND e.IsActive = 1
        `;

        const request = pool.request().input('UserId', sql.Int, userId);

        if (startDate) {
          query += ` AND e.ExpenseDate >= @StartDate`;
          request.input('StartDate', sql.Date, startDate as string);
        }
        if (endDate) {
          query += ` AND e.ExpenseDate <= @EndDate`;
          request.input('EndDate', sql.Date, endDate as string);
        }
        if (categoryId) {
          query += ` AND e.CategoryId = @CategoryId`;
          request.input('CategoryId', sql.Int, parseInt(categoryId as string, 10));
        }
        if (paymentMethodId) {
          query += ` AND e.PaymentMethodId = @PaymentMethodId`;
          request.input('PaymentMethodId', sql.Int, parseInt(paymentMethodId as string, 10));
        }
        if (minAmount) {
          query += ` AND e.Amount >= @MinAmount`;
          request.input('MinAmount', sql.Decimal(18, 2), parseFloat(minAmount as string));
        }
        if (maxAmount) {
          query += ` AND e.Amount <= @MaxAmount`;
          request.input('MaxAmount', sql.Decimal(18, 2), parseFloat(maxAmount as string));
        }
        if (search) {
          query += ` AND (e.Description LIKE @Search OR c.Name LIKE @Search)`;
          request.input('Search', sql.NVarChar, `%${search}%`);
        }

        query += ` ORDER BY e.ExpenseDate DESC, e.CreatedAt DESC OFFSET @Offset ROWS FETCH NEXT @Limit ROWS ONLY`;
        request.input('Offset', sql.Int, parseInt(offset as string, 10) || 0);
        request.input('Limit', sql.Int, parseInt(limit as string, 10) || 100);

        const result = await request.query(query);
        return res.json(result.recordset);
      }
    } catch (err: any) {
      console.error('getExpenses DB error:', err.message);
    }
  }

  // Fallback store handling
  let list = fallbackStore.expenses
    .filter(e => e.userId === userId && e.isActive)
    .map(e => {
      const cat = fallbackStore.categories.find(c => c.id === e.categoryId);
      const pm = fallbackStore.paymentMethods.find(p => p.id === e.paymentMethodId);
      return {
        ...e,
        categoryName: cat?.name || 'Other',
        categoryIcon: cat?.icon || '📦',
        categoryType: cat?.type || 'Expense',
        isDebtRepayment: Boolean(cat?.isDebtRepayment),
        paymentMethodName: pm?.name || 'UPI'
      };
    });

  if (startDate) list = list.filter(e => e.expenseDate >= (startDate as string));
  if (endDate) list = list.filter(e => e.expenseDate <= (endDate as string));
  if (categoryId) list = list.filter(e => e.categoryId === parseInt(categoryId as string, 10));
  if (paymentMethodId) list = list.filter(e => e.paymentMethodId === parseInt(paymentMethodId as string, 10));
  if (minAmount) list = list.filter(e => e.amount >= parseFloat(minAmount as string));
  if (maxAmount) list = list.filter(e => e.amount <= parseFloat(maxAmount as string));
  if (search) {
    const s = (search as string).toLowerCase();
    list = list.filter(e => (e.description || '').toLowerCase().includes(s) || (e.categoryName || '').toLowerCase().includes(s));
  }

  list.sort((a, b) => (b.expenseDate > a.expenseDate ? 1 : -1));
  const page = list.slice(
    parseInt(offset as string, 10) || 0,
    (parseInt(offset as string, 10) || 0) + (parseInt(limit as string, 10) || 100)
  );
  return res.json(page);
}

export async function createExpense(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const { amount, categoryId, paymentMethodId, bankAccountId, expenseDate, description } = req.body;

  const numAmount = parseFloat(amount);
  if (isNaN(numAmount) || numAmount <= 0) {
    return res.status(400).json({ error: 'Valid expense amount greater than 0 is required' });
  }

  const catId = parseInt(categoryId, 10);
  const pmId = parseInt(paymentMethodId, 10);
  let targetBankId = bankAccountId ? parseInt(bankAccountId, 10) : undefined;
  const dateVal = expenseDate || new Date().toISOString().split('T')[0];
  const desc = (description || '').trim();

  let newBalance: number | undefined = undefined;
  let bankName: string | undefined = undefined;
  let pmName = 'UPI';
  let catName = 'Other';
  let catIcon = '📦';
  let catType = 'Expense';
  let catIsDebt = false;

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        // Parallel fetch: Payment Method & Category details
        const [pmRes, catRes] = await Promise.all([
          pool.request().input('Id', sql.Int, pmId).query('SELECT Name FROM PaymentMethods WHERE Id = @Id'),
          pool.request().input('Id', sql.Int, catId).query('SELECT Name, Icon, Type, COALESCE(IsDebtRepayment, FALSE) AS IsDebtRepayment FROM ExpenseCategories WHERE Id = @Id')
        ]);

        if (pmRes.recordset.length > 0) {
          pmName = pmRes.recordset[0].Name;
        }
        if (catRes.recordset.length > 0) {
          catName = catRes.recordset[0].Name;
          catIcon = catRes.recordset[0].Icon || '📦';
          catType = catRes.recordset[0].Type || 'Expense';
          catIsDebt = Boolean(catRes.recordset[0].IsDebtRepayment);
        }

        // Auto-resolve bank account if not specified
        if (!targetBankId) {
          if (pmName === 'Cash') {
            const cashAcc = await pool.request()
              .input('UserId', sql.Int, userId)
              .query("SELECT TOP 1 Id FROM BankAccounts WHERE UserId = @UserId AND (AccountType = 'Cash Wallet' OR BankName LIKE '%Cash%')");
            if (cashAcc.recordset.length > 0) {
              targetBankId = cashAcc.recordset[0].Id;
            }
          } else if (pmName === 'UPI' || pmName === 'Debit Card' || pmName === 'Net Banking') {
            const defaultAcc = await pool.request()
              .input('UserId', sql.Int, userId)
              .query("SELECT TOP 1 Id FROM BankAccounts WHERE UserId = @UserId ORDER BY IsPrimarySalary DESC, Id ASC");
            if (defaultAcc.recordset.length > 0) {
              targetBankId = defaultAcc.recordset[0].Id;
            }
          }
        }

        // Deduct from bank account balance and create BankTransactions audit log
        if (targetBankId) {
          const accRes = await pool.request()
            .input('Id', sql.Int, targetBankId)
            .input('UserId', sql.Int, userId)
            .query('SELECT Id, BankName, CurrentBalance FROM BankAccounts WHERE Id = @Id AND UserId = @UserId');

          if (accRes.recordset.length > 0) {
            const acc = accRes.recordset[0];
            bankName = acc.BankName;
            newBalance = Math.round((Number(acc.CurrentBalance) - numAmount) * 100) / 100;

            await Promise.all([
              pool.request()
                .input('Id', sql.Int, targetBankId)
                .input('NewBalance', sql.Decimal(18, 2), newBalance)
                .input('LastUpdated', sql.Date, dateVal)
                .query('UPDATE BankAccounts SET CurrentBalance = @NewBalance, LastUpdated = @LastUpdated WHERE Id = @Id'),
              pool.request()
                .input('UserId', sql.Int, userId)
                .input('BankAccountId', sql.Int, targetBankId)
                .input('Amount', sql.Decimal(18, 2), numAmount)
                .input('Source', sql.NVarChar(150), desc || catName)
                .input('Category', sql.NVarChar(50), catName)
                .input('TxDate', sql.Date, dateVal)
                .input('Notes', sql.NVarChar(255), `Expense payment: ${desc || catName} via ${pmName}`)
                .input('BalanceAfter', sql.Decimal(18, 2), newBalance)
                .query(`
                  INSERT INTO BankTransactions (UserId, BankAccountId, TransactionType, Amount, SourceOrRecipient, Category, TransactionDate, Notes, BalanceAfter)
                  VALUES (@UserId, @BankAccountId, 'DEBIT', @Amount, @Source, @Category, @TxDate, @Notes, @BalanceAfter)
                `)
            ]);
          }
        }

        // Insert expense record
        const insertRes = await pool.request()
          .input('UserId', sql.Int, userId)
          .input('Amount', sql.Decimal(18, 2), numAmount)
          .input('CategoryId', sql.Int, catId)
          .input('PaymentMethodId', sql.Int, pmId)
          .input('BankAccountId', sql.Int, targetBankId || null)
          .input('ExpenseDate', sql.Date, dateVal)
          .input('Description', sql.NVarChar(255), desc)
          .query(`
            INSERT INTO Expenses (UserId, Amount, CategoryId, PaymentMethodId, BankAccountId, ExpenseDate, Description)
            OUTPUT 
              INSERTED.Id AS id,
              INSERTED.UserId AS userId,
              CAST(INSERTED.Amount AS FLOAT) AS amount,
              INSERTED.CategoryId AS categoryId,
              INSERTED.PaymentMethodId AS paymentMethodId,
              INSERTED.BankAccountId AS bankAccountId,
              CONVERT(VARCHAR(10), INSERTED.ExpenseDate, 120) AS expenseDate,
              INSERTED.Description AS description,
              INSERTED.CreatedAt AS createdAt,
              INSERTED.IsActive AS isActive
            VALUES (@UserId, @Amount, @CategoryId, @PaymentMethodId, @BankAccountId, @ExpenseDate, @Description)
          `);

        if (insertRes.recordset.length > 0) {
          const item = insertRes.recordset[0];
          item.categoryName = catName;
          item.categoryIcon = catIcon;
          item.categoryType = catType;
          item.isDebtRepayment = catIsDebt;
          item.paymentMethodName = pmName;
          item.bankName = bankName;
          item.balanceAfter = newBalance;

          if (!isDebtRepaymentExpense(item)) {
            triggerBudgetBreachAlert(userId, item).catch(err => {
              console.warn('Background budget breach trigger warning:', err.message);
            });
          }

          return res.status(201).json(item);
        }
      }
    } catch (err: any) {
      console.error('createExpense DB error:', err.message);
    }
  }

  // Fallback store create
  const newId = Date.now();
  const cat = fallbackStore.categories.find(c => c.id === catId);
  const pm = fallbackStore.paymentMethods.find(p => p.id === pmId);
  if (!targetBankId && fallbackStore.bankAccounts?.length) {
    targetBankId = fallbackStore.bankAccounts[0].id;
  }
  const fbAcc = fallbackStore.bankAccounts?.find(b => b.id === targetBankId);
  if (fbAcc) {
    fbAcc.currentBalance = Math.round((Number(fbAcc.currentBalance) - numAmount) * 100) / 100;
    bankName = fbAcc.bankName;
    newBalance = fbAcc.currentBalance;
  }

  const newExpense = {
    id: newId,
    userId,
    amount: numAmount,
    categoryId: catId,
    paymentMethodId: pmId,
    bankAccountId: targetBankId,
    expenseDate: dateVal,
    description: desc,
    createdAt: new Date().toISOString(),
    isActive: true,
    categoryName: cat?.name || 'Other',
    categoryIcon: cat?.icon || '📦',
    categoryType: cat?.type || 'Expense',
    isDebtRepayment: Boolean(cat?.isDebtRepayment),
    paymentMethodName: pm?.name || 'UPI',
    bankName,
    balanceAfter: newBalance
  };

  fallbackStore.expenses.unshift(newExpense);

  // Background email alert if budget breached (only for variable daily spends)
  if (!isDebtRepaymentExpense(newExpense)) {
    triggerBudgetBreachAlert(userId, newExpense).catch(err => {
      console.warn('Background budget breach trigger warning:', err.message);
    });
  }

  return res.status(201).json(newExpense);
}

export async function updateExpense(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const id = parseInt(req.params.id, 10);
  const { amount, categoryId, paymentMethodId, bankAccountId, expenseDate, description } = req.body;

  const numAmount = parseFloat(amount);
  if (isNaN(numAmount) || numAmount <= 0) {
    return res.status(400).json({ error: 'Valid expense amount greater than 0 is required' });
  }

  const catId = parseInt(categoryId, 10);
  const pmId = parseInt(paymentMethodId, 10);
  let targetBankId = bankAccountId ? parseInt(bankAccountId, 10) : undefined;
  const dateVal = expenseDate || new Date().toISOString().split('T')[0];
  const desc = (description || '').trim();

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        // Fetch current expense record before update
        const curExpRes = await pool.request()
          .input('Id', sql.Int, id)
          .input('UserId', sql.Int, userId)
          .query('SELECT Amount, BankAccountId, CategoryId, PaymentMethodId, Description FROM Expenses WHERE Id = @Id AND UserId = @UserId AND IsActive = 1');

        if (curExpRes.recordset.length > 0) {
          const oldExp = curExpRes.recordset[0];
          const oldAmount = Number(oldExp.Amount);
          const oldBankId = oldExp.BankAccountId;

          // If no bankAccountId specified, auto-resolve by payment method
          const pmRes = await pool.request().input('Id', sql.Int, pmId).query('SELECT Name FROM PaymentMethods WHERE Id = @Id');
          const pmName = pmRes.recordset[0]?.Name || 'UPI';

          if (!targetBankId) {
            if (pmName === 'Cash') {
              const cashAcc = await pool.request()
                .input('UserId', sql.Int, userId)
                .query("SELECT TOP 1 Id FROM BankAccounts WHERE UserId = @UserId AND (AccountType = 'Cash Wallet' OR BankName LIKE '%Cash%')");
              if (cashAcc.recordset.length > 0) targetBankId = cashAcc.recordset[0].Id;
            } else if (['UPI', 'Debit Card', 'Net Banking'].includes(pmName)) {
              const defAcc = await pool.request()
                .input('UserId', sql.Int, userId)
                .query("SELECT TOP 1 Id FROM BankAccounts WHERE UserId = @UserId ORDER BY IsPrimarySalary DESC, Id ASC");
              if (defAcc.recordset.length > 0) targetBankId = defAcc.recordset[0].Id;
            }
          }

          // Balance adjustments:
          if (oldBankId && targetBankId && oldBankId === targetBankId) {
            // Same account: adjust difference
            const diff = numAmount - oldAmount; // positive = more spent, negative = refund
            if (Math.abs(diff) > 0.001) {
              await pool.request()
                .input('BankId', sql.Int, targetBankId)
                .input('Diff', sql.Decimal(18, 2), diff)
                .query('UPDATE BankAccounts SET CurrentBalance = CurrentBalance - @Diff, LastUpdated = CAST(GETDATE() AS DATE) WHERE Id = @BankId');

              const newBalRes = await pool.request().input('BankId', sql.Int, targetBankId).query('SELECT CurrentBalance FROM BankAccounts WHERE Id = @BankId');
              const newBal = newBalRes.recordset[0]?.CurrentBalance || 0;

              await pool.request()
                .input('UserId', sql.Int, userId)
                .input('BankAccountId', sql.Int, targetBankId)
                .input('Amount', sql.Decimal(18, 2), Math.abs(diff))
                .input('Type', sql.NVarChar(20), diff > 0 ? 'DEBIT' : 'CREDIT')
                .input('Source', sql.NVarChar(150), `Expense Edit: ${desc || 'Updated'}`)
                .input('Category', sql.NVarChar(50), diff > 0 ? 'Expense Adjustment (Debit)' : 'Expense Adjustment (Refund)')
                .input('TxDate', sql.Date, dateVal)
                .input('Notes', sql.NVarChar(255), `Expense edited from ₹${oldAmount} to ₹${numAmount}`)
                .input('BalanceAfter', sql.Decimal(18, 2), newBal)
                .query(`
                  INSERT INTO BankTransactions (UserId, BankAccountId, TransactionType, Amount, SourceOrRecipient, Category, TransactionDate, Notes, BalanceAfter)
                  VALUES (@UserId, @BankAccountId, @Type, @Amount, @Source, @Category, @TxDate, @Notes, @BalanceAfter)
                `);
            }
          } else {
            // Different account or account changed
            if (oldBankId) {
              // Refund to old account
              await pool.request()
                .input('OldBankId', sql.Int, oldBankId)
                .input('OldAmount', sql.Decimal(18, 2), oldAmount)
                .query('UPDATE BankAccounts SET CurrentBalance = CurrentBalance + @OldAmount WHERE Id = @OldBankId');
            }
            if (targetBankId) {
              // Deduct from new account
              await pool.request()
                .input('NewBankId', sql.Int, targetBankId)
                .input('NewAmount', sql.Decimal(18, 2), numAmount)
                .query('UPDATE BankAccounts SET CurrentBalance = CurrentBalance - @NewAmount WHERE Id = @NewBankId');
            }
          }

          // Update Expenses table
          await pool.request()
            .input('Id', sql.Int, id)
            .input('UserId', sql.Int, userId)
            .input('Amount', sql.Decimal(18, 2), numAmount)
            .input('CategoryId', sql.Int, catId)
            .input('PaymentMethodId', sql.Int, pmId)
            .input('BankAccountId', sql.Int, targetBankId || null)
            .input('ExpenseDate', sql.Date, dateVal)
            .input('Description', sql.NVarChar(255), desc)
            .query(`
              UPDATE Expenses 
              SET Amount = @Amount, CategoryId = @CategoryId, PaymentMethodId = @PaymentMethodId, 
                  BankAccountId = @BankAccountId, ExpenseDate = @ExpenseDate, Description = @Description
              WHERE Id = @Id AND UserId = @UserId
            `);
        }
      }
    } catch (e: any) {
      console.error('updateExpense DB error:', e.message);
    }
  }

  const exp = fallbackStore.expenses.find(e => e.id === id && e.userId === userId);
  if (exp) {
    exp.amount = numAmount;
    exp.categoryId = catId;
    exp.paymentMethodId = pmId;
    (exp as any).bankAccountId = targetBankId;
    exp.expenseDate = dateVal;
    exp.description = desc;
  }

  return res.json({ success: true, id, message: 'Expense updated successfully' });
}

export async function deleteExpense(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const id = parseInt(req.params.id, 10);

  if (isNaN(id)) {
    return res.status(400).json({ error: 'Valid expense ID is required' });
  }

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        // Fetch expense first (allowing userId match or userId = 1)
        const expRes = await pool.request()
          .input('Id', sql.Int, id)
          .input('UserId', sql.Int, userId)
          .query(`
            SELECT Id, UserId, Amount, BankAccountId, Description 
            FROM Expenses 
            WHERE Id = @Id AND (UserId = @UserId OR @UserId = 1 OR UserId = 1) AND IsActive = 1
          `);

        if (expRes.recordset.length > 0) {
          const exp = expRes.recordset[0];
          const refundAmount = Number(exp.Amount);
          const bankId = exp.BankAccountId;
          const actualUserId = exp.UserId || userId;

          if (bankId && refundAmount > 0) {
            try {
              // Restore bank account balance
              const accRes = await pool.request()
                .input('Id', sql.Int, bankId)
                .input('UserId', sql.Int, actualUserId)
                .query('SELECT BankName, CurrentBalance FROM BankAccounts WHERE Id = @Id AND (UserId = @UserId OR UserId = 1)');

              if (accRes.recordset.length > 0) {
                const acc = accRes.recordset[0];
                const restoredBal = Math.round((Number(acc.CurrentBalance) + refundAmount) * 100) / 100;

                await pool.request()
                  .input('Id', sql.Int, bankId)
                  .input('NewBal', sql.Decimal(18, 2), restoredBal)
                  .query('UPDATE BankAccounts SET CurrentBalance = @NewBal, LastUpdated = CAST(GETDATE() AS DATE) WHERE Id = @Id');

                try {
                  await pool.request()
                    .input('UserId', sql.Int, actualUserId)
                    .input('BankAccountId', sql.Int, bankId)
                    .input('Amount', sql.Decimal(18, 2), refundAmount)
                    .input('Source', sql.NVarChar(150), `Deleted Expense Refund: ${exp.Description || 'Expense'}`)
                    .input('Category', sql.NVarChar(50), 'Refund / Reversal')
                    .input('BalanceAfter', sql.Decimal(18, 2), restoredBal)
                    .query(`
                      INSERT INTO BankTransactions (UserId, BankAccountId, TransactionType, Amount, SourceOrRecipient, Category, TransactionDate, Notes, BalanceAfter)
                      VALUES (@UserId, @BankAccountId, 'CREDIT', @Amount, @Source, @Category, CAST(GETDATE() AS DATE), 'Refund for deleted expense', @BalanceAfter)
                    `);
                } catch (txErr: any) {
                  console.warn('BankTransactions logging skipped:', txErr.message);
                }
              }
            } catch (bankErr: any) {
              console.warn('Bank refund update warning:', bankErr.message);
            }
          }

          // Mark expense inactive
          await pool.request()
            .input('Id', sql.Int, id)
            .query('UPDATE Expenses SET IsActive = 0 WHERE Id = @Id');
        } else {
          // If not found in active query, try direct soft delete by Id
          await pool.request()
            .input('Id', sql.Int, id)
            .query('UPDATE Expenses SET IsActive = 0 WHERE Id = @Id');
        }
      }
    } catch (e: any) {
      console.error('deleteExpense error:', e.message);
      return res.status(500).json({ error: e.message || 'Failed to delete expense from database' });
    }
  }

  const exp = fallbackStore.expenses.find(e => e.id === id);
  if (exp) {
    exp.isActive = false;
    const expBankId = (exp as any).bankAccountId;
    if (expBankId && exp.amount) {
      const fbAcc = fallbackStore.bankAccounts?.find(b => b.id === expBankId);
      if (fbAcc) {
        fbAcc.currentBalance = Math.round((Number(fbAcc.currentBalance) + Number(exp.amount)) * 100) / 100;
      }
    }
  }

  return res.json({ success: true, message: 'Expense deleted and account balance restored successfully' });
}

/**
 * PWA Offline Batch Synchronization Endpoint
 */
export async function syncOfflineExpenses(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const { expenses } = req.body;

  if (!Array.isArray(expenses) || expenses.length === 0) {
    return res.json({ success: true, syncedCount: 0 });
  }

  const syncedResults = [];

  for (const item of expenses) {
    const numAmount = parseFloat(item.amount);
    if (isNaN(numAmount) || numAmount <= 0) continue;

    const catId = parseInt(item.categoryId, 10) || 1;
    const pmId = parseInt(item.paymentMethodId, 10) || 1;
    const targetBankId = item.bankAccountId ? parseInt(item.bankAccountId, 10) : undefined;
    const dateVal = item.expenseDate || new Date().toISOString().split('T')[0];
    const desc = (item.description || '').trim();

    if (isDbActive()) {
      try {
        const pool = getPool();
        if (pool) {
          // Deduct from bank account if specified
          if (targetBankId) {
            try {
              const accRes = await pool.request()
                .input('Id', sql.Int, targetBankId)
                .input('UserId', sql.Int, userId)
                .query('SELECT Id, BankName, CurrentBalance FROM BankAccounts WHERE Id = @Id AND UserId = @UserId');
              if (accRes.recordset.length > 0) {
                const acc = accRes.recordset[0];
                const newBal = Math.round((Number(acc.CurrentBalance) - numAmount) * 100) / 100;
                await pool.request()
                  .input('Id', sql.Int, targetBankId)
                  .input('NewBalance', sql.Decimal(18, 2), newBal)
                  .input('LastUpdated', sql.Date, dateVal)
                  .query('UPDATE BankAccounts SET CurrentBalance = @NewBalance, LastUpdated = @LastUpdated WHERE Id = @Id');

                await pool.request()
                  .input('UserId', sql.Int, userId)
                  .input('BankAccountId', sql.Int, targetBankId)
                  .input('Amount', sql.Decimal(18, 2), numAmount)
                  .input('Source', sql.NVarChar(150), desc || 'Synced Expense')
                  .input('Category', sql.NVarChar(50), 'Expense')
                  .input('TxDate', sql.Date, dateVal)
                  .input('Notes', sql.NVarChar(255), `Offline synced expense: ${desc}`)
                  .input('BalanceAfter', sql.Decimal(18, 2), newBal)
                  .query(`
                    INSERT INTO BankTransactions (UserId, BankAccountId, TransactionType, Amount, SourceOrRecipient, Category, TransactionDate, Notes, BalanceAfter)
                    VALUES (@UserId, @BankAccountId, 'DEBIT', @Amount, @Source, @Category, @TxDate, @Notes, @BalanceAfter)
                  `);
              }
            } catch (bErr) {
              console.warn('Sync offline bank deduction warning:', bErr);
            }
          }

          const insertRes = await pool.request()
            .input('UserId', sql.Int, userId)
            .input('Amount', sql.Decimal(18, 2), numAmount)
            .input('CategoryId', sql.Int, catId)
            .input('PaymentMethodId', sql.Int, pmId)
            .input('BankAccountId', sql.Int, targetBankId || null)
            .input('ExpenseDate', sql.Date, dateVal)
            .input('Description', sql.NVarChar(255), desc)
            .query(`
              INSERT INTO Expenses (UserId, Amount, CategoryId, PaymentMethodId, BankAccountId, ExpenseDate, Description)
              OUTPUT INSERTED.Id
              VALUES (@UserId, @Amount, @CategoryId, @PaymentMethodId, @BankAccountId, @ExpenseDate, @Description)
            `);
          syncedResults.push({ localId: item.localId, serverId: insertRes.recordset[0]?.Id });
          continue;
        }
      } catch (e) {
        console.error('syncOfflineExpenses DB error:', e);
      }
    }

    const fallbackId = Date.now() + Math.floor(Math.random() * 1000);
    fallbackStore.expenses.unshift({
      id: fallbackId,
      userId,
      amount: numAmount,
      categoryId: catId,
      paymentMethodId: pmId,
      expenseDate: dateVal,
      description: desc,
      createdAt: new Date().toISOString(),
      isActive: true
    });
    syncedResults.push({ localId: item.localId, serverId: fallbackId });
  }

  return res.json({
    success: true,
    syncedCount: syncedResults.length,
    results: syncedResults
  });
}
