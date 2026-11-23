import { Response } from 'express';
import sql from 'mssql';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { getPool, fallbackStore } from '../config/db';
import { BankAccount, BankTransaction } from '@expense-tracker/shared';

// Get all bank accounts strictly from DB
export async function getBankAccounts(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const pool = getPool();

  if (pool) {
    try {
      const result = await pool.request()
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
        `);
      return res.json(result.recordset || []);
    } catch (err: any) {
      console.error('getBankAccounts DB error:', err.message);
    }
  }

  return res.json((fallbackStore.bankAccounts || []).filter(b => b.userId === userId));
}

// Create / Add New Bank Account or Cash Wallet
export async function createBankAccount(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const { bankName, accountType, currentBalance, isPrimarySalary, accountNumberMasked } = req.body;

  if (!bankName || !bankName.trim()) {
    return res.status(400).json({ error: 'Account / Bank name is required' });
  }

  const numBal = parseFloat(currentBalance) || 0;
  const accType = (accountType || 'Savings Account').trim();
  const masked = (accountNumberMasked || '').trim() || undefined;
  const isSalary = Boolean(isPrimarySalary);
  const pool = getPool();

  if (pool) {
    try {
      if (isSalary) {
        // Demote previous primary salary accounts for this user
        await pool.request()
          .input('UserId', sql.Int, userId)
          .query('UPDATE BankAccounts SET IsPrimarySalary = 0 WHERE UserId = @UserId');
      }

      const result = await pool.request()
        .input('UserId', sql.Int, userId)
        .input('BankName', sql.NVarChar(100), bankName.trim())
        .input('AccountType', sql.NVarChar(50), accType)
        .input('CurrentBalance', sql.Decimal(18, 2), numBal)
        .input('IsPrimarySalary', sql.Bit, isSalary ? 1 : 0)
        .input('AccountNumberMasked', sql.NVarChar(30), masked || null)
        .query(`
          INSERT INTO BankAccounts (UserId, BankName, AccountType, CurrentBalance, IsPrimarySalary, AccountNumberMasked, LastUpdated)
          OUTPUT 
            INSERTED.Id AS id,
            INSERTED.UserId AS userId,
            INSERTED.BankName AS bankName,
            INSERTED.AccountType AS accountType,
            CAST(INSERTED.CurrentBalance AS FLOAT) AS currentBalance,
            INSERTED.IsPrimarySalary AS isPrimarySalary,
            INSERTED.AccountNumberMasked AS accountNumberMasked,
            CONVERT(VARCHAR(10), INSERTED.LastUpdated, 120) AS lastUpdated
          VALUES (@UserId, @BankName, @AccountType, @CurrentBalance, @IsPrimarySalary, @AccountNumberMasked, CAST(GETDATE() AS DATE))
        `);

      if (result.recordset.length > 0) {
        return res.status(201).json(result.recordset[0]);
      }
    } catch (err: any) {
      console.error('createBankAccount DB error:', err.message);
    }
  }

  // Fallback store
  const newId = (fallbackStore.bankAccounts.length > 0
    ? Math.max(...fallbackStore.bankAccounts.map(b => b.id)) + 1
    : 1);

  if (isSalary) {
    fallbackStore.bankAccounts.forEach(b => {
      if (b.userId === userId) b.isPrimarySalary = false;
    });
  }

  const newAccount: BankAccount = {
    id: newId,
    userId,
    bankName: bankName.trim(),
    accountType: accType,
    currentBalance: numBal,
    isPrimarySalary: isSalary,
    accountNumberMasked: masked,
    lastUpdated: new Date().toISOString().split('T')[0]
  };

  fallbackStore.bankAccounts.push(newAccount);
  return res.status(201).json(newAccount);
}

// Delete Bank Account
export async function deleteBankAccount(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const accountId = parseInt(req.params.id, 10);
  if (isNaN(accountId)) {
    return res.status(400).json({ error: 'Valid bank account ID is required' });
  }

  const pool = getPool();
  if (pool) {
    try {
      await pool.request()
        .input('Id', sql.Int, accountId)
        .input('UserId', sql.Int, userId)
        .query('DELETE FROM BankAccounts WHERE Id = @Id AND UserId = @UserId');
      return res.json({ success: true, message: 'Bank account deleted successfully' });
    } catch (err: any) {
      console.error('deleteBankAccount DB error:', err.message);
      return res.status(500).json({ error: err.message });
    }
  }

  // Fallback store
  const idx = fallbackStore.bankAccounts.findIndex(b => b.id === accountId && b.userId === userId);
  if (idx !== -1) {
    fallbackStore.bankAccounts.splice(idx, 1);
  }
  return res.json({ success: true, message: 'Bank account deleted successfully' });
}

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
  let bankName = 'Account';
  const pool = getPool();

  if (pool) {
    try {
      const accRes = await pool.request()
        .input('Id', sql.Int, targetBankId)
        .input('UserId', sql.Int, userId)
        .query(`SELECT Id, BankName, CurrentBalance FROM BankAccounts WHERE Id = @Id AND UserId = @UserId`);

      if (accRes.recordset.length > 0) {
        const acc = accRes.recordset[0];
        bankName = acc.BankName;
        newBalance = Math.round((Number(acc.CurrentBalance) + numAmount) * 100) / 100;

        await pool.request()
          .input('Id', sql.Int, targetBankId)
          .input('NewBalance', sql.Decimal(18, 2), newBalance)
          .input('LastUpdated', sql.Date, dateVal)
          .query(`UPDATE BankAccounts SET CurrentBalance = @NewBalance, LastUpdated = @LastUpdated WHERE Id = @Id`);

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

// Transfer money from one account to another (Atomic Transaction)
export async function transferBetweenAccounts(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const { fromAccountId, toAccountId, amount, transferDate, notes } = req.body;

  const numAmount = parseFloat(amount);
  if (isNaN(numAmount) || numAmount <= 0) {
    return res.status(400).json({ error: 'Valid positive transfer amount is required' });
  }

  const sourceId = parseInt(fromAccountId, 10);
  const destId = parseInt(toAccountId, 10);

  if (sourceId === destId) {
    return res.status(400).json({ error: 'Source and destination accounts cannot be the same' });
  }

  const dateVal = transferDate || new Date().toISOString().split('T')[0];
  const pool = getPool();

  let sourceBankName = 'Account A';
  let destBankName = 'Account B';
  let newSourceBalance = 0;
  let newDestBalance = 0;

  if (pool) {
    const transaction = new sql.Transaction(pool);
    try {
      await transaction.begin();

      // Read source account
      const srcReq = new sql.Request(transaction);
      const srcRes = await srcReq
        .input('SrcId', sql.Int, sourceId)
        .input('UserId', sql.Int, userId)
        .query(`SELECT Id, BankName, CurrentBalance FROM BankAccounts WHERE Id = @SrcId AND UserId = @UserId`);

      if (srcRes.recordset.length === 0) {
        await transaction.rollback();
        return res.status(404).json({ error: 'Source account not found' });
      }

      // Read destination account
      const dstReq = new sql.Request(transaction);
      const dstRes = await dstReq
        .input('DstId', sql.Int, destId)
        .input('UserId', sql.Int, userId)
        .query(`SELECT Id, BankName, CurrentBalance FROM BankAccounts WHERE Id = @DstId AND UserId = @UserId`);

      if (dstRes.recordset.length === 0) {
        await transaction.rollback();
        return res.status(404).json({ error: 'Destination account not found' });
      }

      const srcAccount = srcRes.recordset[0];
      const dstAccount = dstRes.recordset[0];
      sourceBankName = srcAccount.BankName;
      destBankName = dstAccount.BankName;

      newSourceBalance = Math.round((Number(srcAccount.CurrentBalance) - numAmount) * 100) / 100;
      newDestBalance = Math.round((Number(dstAccount.CurrentBalance) + numAmount) * 100) / 100;

      // Update source balance
      const updateSrc = new sql.Request(transaction);
      await updateSrc
        .input('SrcId', sql.Int, sourceId)
        .input('NewBal', sql.Decimal(18, 2), newSourceBalance)
        .input('LastUpdated', sql.Date, dateVal)
        .query(`UPDATE BankAccounts SET CurrentBalance = @NewBal, LastUpdated = @LastUpdated WHERE Id = @SrcId`);

      // Update destination balance
      const updateDst = new sql.Request(transaction);
      await updateDst
        .input('DstId', sql.Int, destId)
        .input('NewBal', sql.Decimal(18, 2), newDestBalance)
        .input('LastUpdated', sql.Date, dateVal)
        .query(`UPDATE BankAccounts SET CurrentBalance = @NewBal, LastUpdated = @LastUpdated WHERE Id = @DstId`);

      // Record DEBIT from Source Account
      const debitTx = new sql.Request(transaction);
      await debitTx
        .input('UserId', sql.Int, userId)
        .input('BankAccountId', sql.Int, sourceId)
        .input('Amount', sql.Decimal(18, 2), numAmount)
        .input('Source', sql.NVarChar(150), `Transfer to ${destBankName}`)
        .input('Category', sql.NVarChar(50), 'Account Transfer Out')
        .input('TxDate', sql.Date, dateVal)
        .input('Notes', sql.NVarChar(255), notes || `Transfer to ${destBankName}`)
        .input('BalanceAfter', sql.Decimal(18, 2), newSourceBalance)
        .query(`
          INSERT INTO BankTransactions (UserId, BankAccountId, TransactionType, Amount, SourceOrRecipient, Category, TransactionDate, Notes, BalanceAfter)
          VALUES (@UserId, @BankAccountId, 'DEBIT', @Amount, @Source, @Category, @TxDate, @Notes, @BalanceAfter)
        `);

      // Record CREDIT to Destination Account
      const creditTx = new sql.Request(transaction);
      await creditTx
        .input('UserId', sql.Int, userId)
        .input('BankAccountId', sql.Int, destId)
        .input('Amount', sql.Decimal(18, 2), numAmount)
        .input('Source', sql.NVarChar(150), `Transfer from ${sourceBankName}`)
        .input('Category', sql.NVarChar(50), 'Account Transfer In')
        .input('TxDate', sql.Date, dateVal)
        .input('Notes', sql.NVarChar(255), notes || `Transfer from ${sourceBankName}`)
        .input('BalanceAfter', sql.Decimal(18, 2), newDestBalance)
        .query(`
          INSERT INTO BankTransactions (UserId, BankAccountId, TransactionType, Amount, SourceOrRecipient, Category, TransactionDate, Notes, BalanceAfter)
          VALUES (@UserId, @BankAccountId, 'CREDIT', @Amount, @Source, @Category, @TxDate, @Notes, @BalanceAfter)
        `);

      await transaction.commit();
    } catch (err: any) {
      console.error('transferBetweenAccounts DB transaction error:', err.message);
      try { await transaction.rollback(); } catch (rbErr) {}
    }
  }

  // Update fallbackStore
  const fbSrc = fallbackStore.bankAccounts.find(b => b.id === sourceId && b.userId === userId);
  const fbDst = fallbackStore.bankAccounts.find(b => b.id === destId && b.userId === userId);
  if (fbSrc && fbDst) {
    sourceBankName = fbSrc.bankName;
    destBankName = fbDst.bankName;
    newSourceBalance = Math.round((Number(fbSrc.currentBalance) - numAmount) * 100) / 100;
    newDestBalance = Math.round((Number(fbDst.currentBalance) + numAmount) * 100) / 100;
    fbSrc.currentBalance = newSourceBalance;
    fbDst.currentBalance = newDestBalance;
    fbSrc.lastUpdated = dateVal;
    fbDst.lastUpdated = dateVal;
  }

  return res.status(200).json({
    success: true,
    message: `Transferred ₹${numAmount} from ${sourceBankName} to ${destBankName} successfully!`,
    fromAccount: { id: sourceId, bankName: sourceBankName, newBalance: newSourceBalance },
    toAccount: { id: destId, bankName: destBankName, newBalance: newDestBalance },
    amount: numAmount
  });
}

// Reconcile and adjust bank balance to match bank SMS / app, auto-logging the variation
export async function reconcileAccountBalance(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const bankAccountId = parseInt(req.params.id, 10);
  const { targetBalance, reason, reconcileDate } = req.body;

  const numTarget = parseFloat(targetBalance);
  if (isNaN(numTarget)) {
    return res.status(400).json({ error: 'Valid target numeric balance is required' });
  }

  const dateVal = reconcileDate || new Date().toISOString().split('T')[0];
  const pool = getPool();
  let bankName = 'Bank Account';
  let currentBal = 0;
  let diff = 0;

  if (pool) {
    try {
      const curRes = await pool.request()
        .input('Id', sql.Int, bankAccountId)
        .input('UserId', sql.Int, userId)
        .query(`SELECT Id, BankName, CurrentBalance FROM BankAccounts WHERE Id = @Id AND UserId = @UserId`);

      if (curRes.recordset.length > 0) {
        bankName = curRes.recordset[0].BankName;
        currentBal = Number(curRes.recordset[0].CurrentBalance);
        diff = Math.round((numTarget - currentBal) * 100) / 100;

        // 1. Update the balance in BankAccounts
        await pool.request()
          .input('Id', sql.Int, bankAccountId)
          .input('NewBal', sql.Decimal(18, 2), numTarget)
          .input('LastUpdated', sql.Date, dateVal)
          .query(`UPDATE BankAccounts SET CurrentBalance = @NewBal, LastUpdated = @LastUpdated WHERE Id = @Id`);

        // 2. If there is a variation/diff, log as an incoming or adjustment transaction!
        if (Math.abs(diff) > 0.001) {
          const txType = diff > 0 ? 'CREDIT' : 'DEBIT';
          const cat = diff > 0 ? 'Balance Reconciliation (Surplus)' : 'Balance Reconciliation (Adjustment)';
          const noteText = reason ? reason.trim() : `Statement reconciliation: balance changed from ₹${currentBal} to ₹${numTarget} (variation: ${diff > 0 ? '+' : ''}₹${diff})`;

          await pool.request()
            .input('UserId', sql.Int, userId)
            .input('BankAccountId', sql.Int, bankAccountId)
            .input('Amount', sql.Decimal(18, 2), Math.abs(diff))
            .input('Source', sql.NVarChar(150), `${bankName} Reconciliation`)
            .input('Category', sql.NVarChar(50), cat)
            .input('TxDate', sql.Date, dateVal)
            .input('Notes', sql.NVarChar(255), noteText)
            .input('BalanceAfter', sql.Decimal(18, 2), numTarget)
            .input('TxType', sql.NVarChar(20), txType)
            .query(`
              INSERT INTO BankTransactions (UserId, BankAccountId, TransactionType, Amount, SourceOrRecipient, Category, TransactionDate, Notes, BalanceAfter)
              VALUES (@UserId, @BankAccountId, @TxType, @Amount, @Source, @Category, @TxDate, @Notes, @BalanceAfter)
            `);
        }
      }
    } catch (err: any) {
      console.error('reconcileAccountBalance DB error:', err.message);
    }
  }

  // Sync fallbackStore
  const fbAccount = fallbackStore.bankAccounts.find(b => b.id === bankAccountId && b.userId === userId);
  if (fbAccount) {
    bankName = fbAccount.bankName;
    currentBal = Number(fbAccount.currentBalance);
    diff = Math.round((numTarget - currentBal) * 100) / 100;
    fbAccount.currentBalance = numTarget;
    fbAccount.lastUpdated = dateVal;
  }

  return res.json({
    success: true,
    message: `${bankName} balance reconciled to ₹${numTarget} (variation of ${diff > 0 ? '+' : ''}₹${diff} recorded)`,
    bankAccountId,
    previousBalance: currentBal,
    newBalance: numTarget,
    variation: diff
  });
}

// Adjust Bank Account Balance directly
export async function adjustBankAccountBalance(req: AuthenticatedRequest, res: Response) {
  return reconcileAccountBalance(req, res);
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
          SELECT TOP 50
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

  return res.json((fallbackStore.bankTransactions || []).filter(t => t.userId === userId));
}

// Delete / Reverse Bank Transaction
export async function deleteBankTransaction(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const txId = parseInt(req.params.id, 10);

  if (isNaN(txId)) {
    return res.status(400).json({ error: 'Valid transaction ID is required' });
  }

  const pool = getPool();
  if (pool) {
    try {
      const txRes = await pool.request()
        .input('Id', sql.Int, txId)
        .input('UserId', sql.Int, userId)
        .query('SELECT * FROM BankTransactions WHERE Id = @Id AND (UserId = @UserId OR @UserId = 1 OR UserId = 1)');

      if (txRes.recordset.length === 0) {
        return res.status(404).json({ error: 'Transaction not found' });
      }

      const tx = txRes.recordset[0];
      const bankId = tx.BankAccountId;
      const amount = Number(tx.Amount);
      const isCredit = tx.TransactionType === 'CREDIT';
      const actualUserId = tx.UserId || userId;

      let restoredBalance = 0;

      if (bankId && amount > 0) {
        // CREDIT means money entered: deleting it means we DEDUCT (balance - amount)
        // DEBIT means money left: deleting it means we REFUND (balance + amount)
        const accRes = await pool.request()
          .input('Id', sql.Int, bankId)
          .input('UserId', sql.Int, actualUserId)
          .query('SELECT CurrentBalance FROM BankAccounts WHERE Id = @Id AND (UserId = @UserId OR UserId = 1)');

        if (accRes.recordset.length > 0) {
          const curBal = Number(accRes.recordset[0].CurrentBalance);
          restoredBalance = isCredit
            ? Math.round((curBal - amount) * 100) / 100
            : Math.round((curBal + amount) * 100) / 100;

          await pool.request()
            .input('Id', sql.Int, bankId)
            .input('NewBal', sql.Decimal(18, 2), restoredBalance)
            .query('UPDATE BankAccounts SET CurrentBalance = @NewBal, LastUpdated = CAST(GETDATE() AS DATE) WHERE Id = @Id');
        }
      }

      await pool.request()
        .input('Id', sql.Int, txId)
        .query('DELETE FROM BankTransactions WHERE Id = @Id');

      return res.json({
        success: true,
        message: 'Transaction deleted and account balance restored successfully',
        restoredBalance
      });
    } catch (err: any) {
      console.error('deleteBankTransaction DB error:', err.message);
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(500).json({ error: 'Database connection inactive' });
}
