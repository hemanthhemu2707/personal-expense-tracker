import { Response } from 'express';
import sql from 'mssql';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { getPool, fallbackStore } from '../config/db';
import { BankAccount, BankTransaction } from '@expense-tracker/shared';

// Credit money / Inflow / Refund to Bank Account
export async function creditBankAccount(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const {
    bankAccountId,
    amount,
    sourceOrRecipient,
    category = 'Other Inflow',
    transactionDate,
    notes
  } = req.body;

  const numAmount = parseFloat(amount);
  if (isNaN(numAmount) || numAmount <= 0) {
    return res.status(400).json({ error: 'Valid positive credit amount is required' });
  }

  const targetBankId = parseInt(bankAccountId, 10);
  const dateVal = transactionDate || new Date().toISOString().split('T')[0];
  const sourceVal = (sourceOrRecipient || 'Direct Inflow').trim();
  const categoryVal = (category || 'Other Inflow').trim();
  const notesVal = notes ? notes.trim() : null;

  let newBalance = 0;
  let bankName = 'Cash / Unknown';
  const pool = getPool();

  if (pool) {
    try {
      // 1. Fetch current bank account
      const accRes = await pool.request()
        .input('Id', sql.Int, targetBankId)
        .input('UserId', sql.Int, userId)
        .query(`SELECT Id, BankName, CurrentBalance FROM BankAccounts WHERE Id = @Id AND UserId = @UserId`);

      if (accRes.recordset.length > 0) {
        const acc = accRes.recordset[0];
        bankName = acc.BankName;
        newBalance = Math.round((Number(acc.CurrentBalance) + numAmount) * 100) / 100;

        // 2. Update balance
        await pool.request()
          .input('Id', sql.Int, targetBankId)
          .input('NewBalance', sql.Decimal(18, 2), newBalance)
          .input('LastUpdated', sql.Date, dateVal)
          .query(`UPDATE BankAccounts SET CurrentBalance = @NewBalance, LastUpdated = @LastUpdated WHERE Id = @Id`);

        // 3. Record transaction
        await pool.request()
          .input('UserId', sql.Int, userId)
          .input('BankAccountId', sql.Int, targetBankId)
          .input('Amount', sql.Decimal(18, 2), numAmount)
          .input('Source', sql.NVarChar(150), sourceVal)
          .input('Category', sql.NVarChar(50), categoryVal)
          .input('TxDate', sql.Date, dateVal)
          .input('Notes', sql.NVarChar(255), notesVal)
          .input('BalanceAfter', sql.Decimal(18, 2), newBalance)
          .query(`
            INSERT INTO BankTransactions (UserId, BankAccountId, TransactionType, Amount, SourceOrRecipient, Category, TransactionDate, Notes, BalanceAfter)
            VALUES (@UserId, @BankAccountId, 'CREDIT', @Amount, @Source, @Category, @TxDate, @Notes, @BalanceAfter)
          `);
      }
    } catch (err: any) {
      console.error('creditBankAccount DB error:', err.message);
    }
  }

  // Always update in-memory / fallbackStore
  const fbAccount = fallbackStore.bankAccounts.find(b => b.id === targetBankId && b.userId === userId);
  if (fbAccount) {
    bankName = fbAccount.bankName;
    newBalance = Math.round((Number(fbAccount.currentBalance) + numAmount) * 100) / 100;
    fbAccount.currentBalance = newBalance;
    fbAccount.lastUpdated = dateVal;
  }

  const newTx: BankTransaction = {
    id: Date.now(),
    userId,
    bankAccountId: targetBankId,
    transactionType: 'CREDIT',
    amount: numAmount,
    sourceOrRecipient: sourceVal,
    category: categoryVal,
    transactionDate: dateVal,
    notes: notesVal || undefined,
    balanceAfter: newBalance,
    createdAt: new Date().toISOString()
  };

  if (!fallbackStore.bankTransactions) fallbackStore.bankTransactions = [];
  fallbackStore.bankTransactions.unshift(newTx);

  return res.status(201).json({
    success: true,
    message: `₹${numAmount} credited successfully to ${bankName}!`,
    bankName,
    amountCredited: numAmount,
    newBalance,
    transaction: newTx
  });
}

// Adjust Bank Account Balance directly
export async function adjustBankAccountBalance(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const bankAccountId = parseInt(req.params.id, 10);
  const { currentBalance, notes } = req.body;

  const numBalance = parseFloat(currentBalance);
  if (isNaN(numBalance)) {
    return res.status(400).json({ error: 'Valid numeric balance is required' });
  }

  const pool = getPool();
  let bankName = '';
  const dateVal = new Date().toISOString().split('T')[0];

  if (pool) {
    try {
      const updateRes = await pool.request()
        .input('Id', sql.Int, bankAccountId)
        .input('UserId', sql.Int, userId)
        .input('CurrentBalance', sql.Decimal(18, 2), numBalance)
        .input('LastUpdated', sql.Date, dateVal)
        .query(`
          UPDATE BankAccounts
          SET CurrentBalance = @CurrentBalance, LastUpdated = @LastUpdated
          OUTPUT INSERTED.BankName
          WHERE Id = @Id AND UserId = @UserId
        `);
      if (updateRes.recordset.length > 0) {
        bankName = updateRes.recordset[0].BankName;
      }
    } catch (err: any) {
      console.error('adjustBankAccountBalance DB error:', err.message);
    }
  }

  const fbAccount = fallbackStore.bankAccounts.find(b => b.id === bankAccountId && b.userId === userId);
  if (fbAccount) {
    bankName = fbAccount.bankName;
    fbAccount.currentBalance = numBalance;
    fbAccount.lastUpdated = dateVal;
  }

  return res.json({
    success: true,
    message: `${bankName || 'Account'} balance updated to ₹${numBalance}`,
    bankAccountId,
    currentBalance: numBalance
  });
}

// Get Recent Bank Transactions / Inflow Credits
export async function getBankTransactions(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const pool = getPool();

  if (pool) {
    try {
      const txRes = await pool.request()
        .input('UserId', sql.Int, userId)
        .query(`
          SELECT TOP 25
            Id AS id,
            UserId AS userId,
            BankAccountId AS bankAccountId,
            TransactionType AS transactionType,
            CAST(Amount AS FLOAT) AS amount,
            SourceOrRecipient AS sourceOrRecipient,
            Category AS category,
            CONVERT(VARCHAR(10), TransactionDate, 120) AS transactionDate,
            Notes AS notes,
            CAST(BalanceAfter AS FLOAT) AS balanceAfter,
            CreatedAt AS createdAt
          FROM BankTransactions
          WHERE UserId = @UserId
          ORDER BY Id DESC
        `);
      return res.json(txRes.recordset);
    } catch (err: any) {
      console.error('getBankTransactions DB error:', err.message);
    }
  }

  return res.json(fallbackStore.bankTransactions || []);
}
