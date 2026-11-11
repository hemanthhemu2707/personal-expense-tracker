import { Response } from 'express';
import { getPool, isDbActive, fallbackStore, sql } from '../config/db';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { calculateAmortizationSchedule, Loan } from '@expense-tracker/shared';
import { triggerPaymentAcknowledgement } from '../services/emailService';

export async function getLoans(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        const result = await pool.request()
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
            ORDER BY l.CurrentOutstanding DESC
          `);

        const loans = result.recordset.map((loan: any) => {
          const orig = loan.originalPrincipal || 0;
          const curr = loan.currentOutstanding || 0;
          const repaid = Math.max(0, orig - curr);
          const pct = orig > 0 ? Math.min(100, Math.round((repaid / orig) * 100)) : 0;

          return {
            ...loan,
            totalPaidSoFar: loan.totalPaidSoFar || repaid,
            progressPercent: pct
          };
        });

        return res.json(loans);
      }
    } catch (err: any) {
      console.error('getLoans DB error:', err.message);
    }
  }

  // Fallback store loans
  const loans = fallbackStore.loans
    .filter(l => l.userId === userId && l.isActive)
    .map(loan => {
      const repayments = fallbackStore.loanRepayments.filter(r => r.loanId === loan.id);
      const totalRepaidFromLog = repayments.reduce((s, r) => s + r.totalPaid, 0);
      const repaid = Math.max(totalRepaidFromLog, loan.originalPrincipal - loan.currentOutstanding);
      const progressPercent = loan.originalPrincipal > 0
        ? Math.min(100, Math.round((repaid / loan.originalPrincipal) * 100))
        : 0;

      const todayStr = new Date().toISOString().split('T')[0];
      const isOverdue = Boolean(loan.dueDate && loan.dueDate < todayStr && loan.currentOutstanding > 0);
      const daysUntilDue = loan.dueDate
        ? Math.round((new Date(loan.dueDate).getTime() - new Date(todayStr).getTime()) / 86400000)
        : undefined;

      return {
        ...loan,
        direction: loan.direction || (loan.loanType === 'Personal Lending (Given)' ? 'LENT' : 'BORROWED'),
        emiDayOfMonth: loan.emiDayOfMonth || 5,
        isEmiActive: loan.isEmiActive !== false,
        totalPaidSoFar: repaid,
        progressPercent,
        isOverdue,
        daysUntilDue
      };
    });

  return res.json(loans);
}

export async function getLoanById(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const loanId = parseInt(req.params.id, 10);

  let loanData: any = null;
  let repayments: any[] = [];

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        const loanRes = await pool.request()
          .input('Id', sql.Int, loanId)
          .input('UserId', sql.Int, userId)
          .query(`
            SELECT 
              Id AS id,
              UserId AS userId,
              LoanName AS loanName,
              LoanType AS loanType,
              CAST(OriginalPrincipal AS FLOAT) AS originalPrincipal,
              CAST(InterestRateAnnual AS FLOAT) AS interestRateAnnual,
              TenureMonths AS tenureMonths,
              CAST(CurrentOutstanding AS FLOAT) AS currentOutstanding,
              CAST(MonthlyEMI AS FLOAT) AS monthlyEMI,
              CONVERT(VARCHAR(10), StartDate, 120) AS startDate,
              CONVERT(VARCHAR(10), MaturityDate, 120) AS maturityDate,
              IsActive AS isActive
            FROM Loans
            WHERE Id = @Id AND UserId = @UserId
          `);

        if (loanRes.recordset.length > 0) {
          loanData = loanRes.recordset[0];
          const repRes = await pool.request()
            .input('LoanId', sql.Int, loanId)
            .query(`
              SELECT 
                Id AS id,
                LoanId AS loanId,
                CONVERT(VARCHAR(10), PaymentDate, 120) AS paymentDate,
                CAST(TotalPaid AS FLOAT) AS totalPaid,
                CAST(PrincipalComponent AS FLOAT) AS principalComponent,
                CAST(InterestComponent AS FLOAT) AS interestComponent,
                RepaymentType AS repaymentType
              FROM LoanRepayments
              WHERE LoanId = @LoanId
              ORDER BY PaymentDate DESC
            `);
          repayments = repRes.recordset;
        }
      }
    } catch (e) {}
  }

  if (!loanData) {
    loanData = fallbackStore.loans.find(l => l.id === loanId && l.userId === userId);
    repayments = fallbackStore.loanRepayments.filter(r => r.loanId === loanId);
  }

  if (!loanData) {
    return res.status(404).json({ error: 'Loan not found' });
  }

  // Calculate Amortization Schedule with Reducing-Balance Formula
  const amortization = calculateAmortizationSchedule(
    loanData.currentOutstanding,
    loanData.interestRateAnnual,
    loanData.tenureMonths || 36,
    loanData.monthlyEMI,
    loanData.startDate
  );

  return res.json({
    loan: loanData,
    repayments,
    amortization
  });
}

export async function logLoanRepayment(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const loanId = parseInt(req.params.id, 10);
  const { paymentDate, totalPaid, repaymentType = 'Monthly EMI', bankAccountId } = req.body;

  const paidAmount = parseFloat(totalPaid);
  if (isNaN(paidAmount) || paidAmount <= 0) {
    return res.status(400).json({ error: 'Valid payment amount greater than 0 is required' });
  }

  const dateVal = paymentDate || new Date().toISOString().split('T')[0];

  // Fetch current loan
  let loan: any = null;
  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        const lr = await pool.request()
          .input('Id', sql.Int, loanId)
          .input('UserId', sql.Int, userId)
          .query('SELECT * FROM Loans WHERE Id = @Id AND UserId = @UserId');
        if (lr.recordset.length > 0) loan = lr.recordset[0];
      }
    } catch (e) {}
  }
  if (!loan) {
    loan = fallbackStore.loans.find(l => l.id === loanId && l.userId === userId);
  }

  if (!loan) {
    return res.status(404).json({ error: 'Loan not found' });
  }

  const loanName = loan.LoanName || loan.loanName || 'Loan Repayment';
  const currentOutstanding = Number(loan.CurrentOutstanding ?? loan.currentOutstanding);
  const annualRate = Number(loan.InterestRateAnnual ?? loan.interestRateAnnual);

  // Reducing Balance Interest Split Calculation
  const monthlyRate = annualRate > 0 ? annualRate / (12 * 100) : 0;
  let interestComponent = 0;
  let principalComponent = 0;

  if (repaymentType === 'Interest Only') {
    interestComponent = paidAmount;
    principalComponent = 0;
  } else {
    interestComponent = Math.round(currentOutstanding * monthlyRate * 100) / 100;
    if (interestComponent > paidAmount) {
      interestComponent = paidAmount;
      principalComponent = 0;
    } else {
      principalComponent = Math.round((paidAmount - interestComponent) * 100) / 100;
    }
  }

  if (principalComponent > currentOutstanding) {
    principalComponent = currentOutstanding;
  }

  const newOutstanding = Math.max(0, Math.round((currentOutstanding - principalComponent) * 100) / 100);
  const targetBankId = bankAccountId ? parseInt(bankAccountId, 10) : 0;
  let debitedBankName = '';
  let newBankBalance: number | undefined = undefined;

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        // 1. If bankAccountId specified, deduct from BankAccounts and record audit BankTransaction
        if (targetBankId > 0) {
          const bRes = await pool.request()
            .input('Id', sql.Int, targetBankId)
            .input('UserId', sql.Int, userId)
            .query('SELECT Id, BankName, CurrentBalance FROM BankAccounts WHERE Id = @Id AND UserId = @UserId');

          if (bRes.recordset.length > 0) {
            debitedBankName = bRes.recordset[0].BankName;
            newBankBalance = Math.round((Number(bRes.recordset[0].CurrentBalance) - paidAmount) * 100) / 100;

            await pool.request()
              .input('Id', sql.Int, targetBankId)
              .input('NewBalance', sql.Decimal(18, 2), newBankBalance)
              .input('LastUpdated', sql.Date, dateVal)
              .query('UPDATE BankAccounts SET CurrentBalance = @NewBalance, LastUpdated = @LastUpdated WHERE Id = @Id');

            await pool.request()
              .input('UserId', sql.Int, userId)
              .input('BankAccountId', sql.Int, targetBankId)
              .input('Amount', sql.Decimal(18, 2), paidAmount)
              .input('Source', sql.NVarChar(150), `${loanName} (${repaymentType})`)
              .input('Category', sql.NVarChar(50), 'Debt/EMI Repayment')
              .input('TxDate', sql.Date, dateVal)
              .input('Notes', sql.NVarChar(255), `${repaymentType} paid for ${loanName}. Outstanding remaining: ₹${newOutstanding}`)
              .input('BalanceAfter', sql.Decimal(18, 2), newBankBalance)
              .query(`
                INSERT INTO BankTransactions (UserId, BankAccountId, TransactionType, Amount, SourceOrRecipient, Category, TransactionDate, Notes, BalanceAfter)
                VALUES (@UserId, @BankAccountId, 'DEBIT', @Amount, @Source, @Category, @TxDate, @Notes, @BalanceAfter)
              `);
          }
        }

        // 2. Update loan outstanding
        await pool.request()
          .input('Id', sql.Int, loanId)
          .input('NewOutstanding', sql.Decimal(18, 2), newOutstanding)
          .query('UPDATE Loans SET CurrentOutstanding = @NewOutstanding WHERE Id = @Id');

        // 3. Insert repayment record
        const insertRep = await pool.request()
          .input('LoanId', sql.Int, loanId)
          .input('PaymentDate', sql.Date, dateVal)
          .input('TotalPaid', sql.Decimal(18, 2), paidAmount)
          .input('PrincipalComponent', sql.Decimal(18, 2), principalComponent)
          .input('InterestComponent', sql.Decimal(18, 2), interestComponent)
          .input('RepaymentType', sql.NVarChar(30), repaymentType)
          .input('DepositedBankAccountId', sql.Int, targetBankId > 0 ? targetBankId : null)
          .query(`
            INSERT INTO LoanRepayments (LoanId, PaymentDate, TotalPaid, PrincipalComponent, InterestComponent, RepaymentType, DepositedBankAccountId)
            OUTPUT INSERTED.Id
            VALUES (@LoanId, @PaymentDate, @TotalPaid, @PrincipalComponent, @InterestComponent, @RepaymentType, @DepositedBankAccountId)
          `);

        return res.status(201).json({
          success: true,
          repaymentId: insertRep.recordset[0]?.Id,
          loanId,
          totalPaid: paidAmount,
          principalComponent,
          interestComponent,
          newOutstanding,
          repaymentType,
          debitedBankName,
          newBankBalance
        });
      }
    } catch (e: any) {
      console.error('logLoanRepayment DB error:', e.message);
    }
  }

  // Fallback update
  loan.currentOutstanding = newOutstanding;
  if (targetBankId > 0) {
    const fbAcc = fallbackStore.bankAccounts.find(b => b.id === targetBankId && b.userId === userId);
    if (fbAcc) {
      debitedBankName = fbAcc.bankName;
      fbAcc.currentBalance = Math.round((fbAcc.currentBalance - paidAmount) * 100) / 100;
      newBankBalance = fbAcc.currentBalance;
    }
  }

  const newRep = {
    id: Date.now(),
    loanId,
    paymentDate: dateVal,
    totalPaid: paidAmount,
    principalComponent,
    interestComponent,
    repaymentType,
    depositedBankAccountId: targetBankId > 0 ? targetBankId : undefined
  };
  fallbackStore.loanRepayments.unshift(newRep as any);

  return res.status(201).json({
    success: true,
    repaymentId: newRep.id,
    loanId,
    totalPaid: paidAmount,
    principalComponent,
    interestComponent,
    newOutstanding,
    repaymentType,
    debitedBankName,
    newBankBalance
  });
}

export async function adjustLoanBalance(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const loanId = parseInt(req.params.id, 10);
  const { currentOutstanding, monthlyEMI, interestRateAnnual } = req.body;

  const newOutstanding = parseFloat(currentOutstanding);
  if (isNaN(newOutstanding) || newOutstanding < 0) {
    return res.status(400).json({ error: 'Valid outstanding amount is required' });
  }

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        await pool.request()
          .input('Id', sql.Int, loanId)
          .input('UserId', sql.Int, userId)
          .input('CurrentOutstanding', sql.Decimal(18, 2), newOutstanding)
          .input('MonthlyEMI', sql.Decimal(18, 2), monthlyEMI ? parseFloat(monthlyEMI) : 0)
          .input('InterestRateAnnual', sql.Decimal(5, 2), interestRateAnnual ? parseFloat(interestRateAnnual) : 0)
          .query(`
            UPDATE Loans 
            SET CurrentOutstanding = @CurrentOutstanding,
                MonthlyEMI = CASE WHEN @MonthlyEMI > 0 THEN @MonthlyEMI ELSE MonthlyEMI END,
                InterestRateAnnual = CASE WHEN @InterestRateAnnual >= 0 THEN @InterestRateAnnual ELSE InterestRateAnnual END
            WHERE Id = @Id AND UserId = @UserId
          `);
      }
    } catch (e) {}
  }

  const loan = fallbackStore.loans.find(l => l.id === loanId && l.userId === userId);
  if (loan) {
    loan.currentOutstanding = newOutstanding;
    if (monthlyEMI && parseFloat(monthlyEMI) > 0) loan.monthlyEMI = parseFloat(monthlyEMI);
    if (interestRateAnnual && parseFloat(interestRateAnnual) >= 0) loan.interestRateAnnual = parseFloat(interestRateAnnual);
  }

  return res.json({ success: true, loanId, currentOutstanding: newOutstanding });
}

export async function updateEmiCommitment(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const loanId = parseInt(req.params.id, 10);
  const { monthlyEMI, emiDayOfMonth, isEmiActive } = req.body;

  const emiVal = monthlyEMI !== undefined ? parseFloat(monthlyEMI) : undefined;
  const dayVal = emiDayOfMonth !== undefined ? parseInt(emiDayOfMonth, 10) : undefined;
  const activeVal = isEmiActive !== undefined ? Boolean(isEmiActive) : undefined;

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        await pool.request()
          .input('Id', sql.Int, loanId)
          .input('UserId', sql.Int, userId)
          .input('MonthlyEMI', sql.Decimal(18, 2), emiVal ?? 0)
          .input('EmiDayOfMonth', sql.Int, dayVal ?? 5)
          .input('IsEmiActive', sql.Bit, activeVal ?? 1)
          .query(`
            UPDATE Loans 
            SET 
              MonthlyEMI = CASE WHEN @MonthlyEMI >= 0 THEN @MonthlyEMI ELSE MonthlyEMI END,
              EmiDayOfMonth = CASE WHEN @EmiDayOfMonth > 0 THEN @EmiDayOfMonth ELSE EmiDayOfMonth END,
              IsEmiActive = @IsEmiActive
            WHERE Id = @Id AND UserId = @UserId
          `);
      }
    } catch (e) {}
  }

  const loan = fallbackStore.loans.find(l => l.id === loanId && l.userId === userId);
  if (loan) {
    if (emiVal !== undefined && !isNaN(emiVal)) loan.monthlyEMI = emiVal;
    if (dayVal !== undefined && !isNaN(dayVal)) loan.emiDayOfMonth = dayVal;
    if (activeVal !== undefined) loan.isEmiActive = activeVal;
  }

  return res.json({
    success: true,
    loanId,
    monthlyEMI: loan?.monthlyEMI,
    emiDayOfMonth: loan?.emiDayOfMonth,
    isEmiActive: loan?.isEmiActive
  });
}

export async function acknowledgeReceivedPayment(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const loanId = parseInt(req.params.id, 10);
  const { amount, paymentDate, notes, bankAccountId } = req.body;

  const numAmount = parseFloat(amount);
  if (isNaN(numAmount) || numAmount <= 0) {
    return res.status(400).json({ error: 'Valid positive payment amount received is required' });
  }

  const dateVal = paymentDate || new Date().toISOString().split('T')[0];
  const receiptNum = `ACK-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const loan = fallbackStore.loans.find(l => l.id === loanId && l.userId === userId);
  if (!loan) {
    return res.status(404).json({ error: 'Loan not found' });
  }

  const newOutstanding = Math.max(0, Math.round((loan.currentOutstanding - numAmount) * 100) / 100);
  loan.currentOutstanding = newOutstanding;

  const targetBankId = bankAccountId ? parseInt(bankAccountId, 10) : 0;
  let depositedBankName = 'Cash in Hand';
  let newBankBalance: number | undefined = undefined;

  // If a bank account is selected, deposit to it automatically!
  if (targetBankId > 0) {
    const pool = getPool();
    if (pool) {
      try {
        const bRes = await pool.request()
          .input('Id', sql.Int, targetBankId)
          .input('UserId', sql.Int, userId)
          .query(`SELECT Id, BankName, CurrentBalance FROM BankAccounts WHERE Id = @Id AND UserId = @UserId`);
        if (bRes.recordset.length > 0) {
          depositedBankName = bRes.recordset[0].BankName;
          newBankBalance = Math.round((Number(bRes.recordset[0].CurrentBalance) + numAmount) * 100) / 100;

          await pool.request()
            .input('Id', sql.Int, targetBankId)
            .input('NewBalance', sql.Decimal(18, 2), newBankBalance)
            .input('LastUpdated', sql.Date, dateVal)
            .query(`UPDATE BankAccounts SET CurrentBalance = @NewBalance, LastUpdated = @LastUpdated WHERE Id = @Id`);

          await pool.request()
            .input('UserId', sql.Int, userId)
            .input('BankAccountId', sql.Int, targetBankId)
            .input('Amount', sql.Decimal(18, 2), numAmount)
            .input('Source', sql.NVarChar(150), loan.borrowerName || loan.loanName)
            .input('Category', sql.NVarChar(50), 'Loan Repayment Recovery')
            .input('TxDate', sql.Date, dateVal)
            .input('Notes', sql.NVarChar(255), notes || `Repayment received from ${loan.borrowerName || loan.loanName}`)
            .input('BalanceAfter', sql.Decimal(18, 2), newBankBalance)
            .query(`
              INSERT INTO BankTransactions (UserId, BankAccountId, TransactionType, Amount, SourceOrRecipient, Category, TransactionDate, Notes, BalanceAfter)
              VALUES (@UserId, @BankAccountId, 'CREDIT', @Amount, @Source, @Category, @TxDate, @Notes, @BalanceAfter)
            `);
        }
      } catch (err: any) {
        console.error('Error updating bank balance on repayment ack:', err.message);
      }
    }

    const fbAccount = fallbackStore.bankAccounts.find(b => b.id === targetBankId && b.userId === userId);
    if (fbAccount) {
      depositedBankName = fbAccount.bankName;
      newBankBalance = Math.round((Number(fbAccount.currentBalance) + numAmount) * 100) / 100;
      fbAccount.currentBalance = newBankBalance;
      fbAccount.lastUpdated = dateVal;
    }
  }

  const repaymentRecord = {
    id: Date.now(),
    loanId,
    paymentDate: dateVal,
    totalPaid: numAmount,
    principalComponent: numAmount,
    interestComponent: 0,
    repaymentType: 'Payment Received',
    isAcknowledged: true,
    acknowledgedAt: new Date().toISOString(),
    receiptNumber: receiptNum,
    depositedBankAccountId: targetBankId > 0 ? targetBankId : undefined,
    notes: notes || `Repayment of ₹${numAmount} received and credited to ${depositedBankName}.`
  };

  fallbackStore.loanRepayments.unshift(repaymentRecord as any);

  // Background email acknowledgement trigger
  triggerPaymentAcknowledgement(userId, loanId, repaymentRecord).catch(err => {
    console.warn('Background payment ack trigger warning:', err.message);
  });

  return res.status(201).json({
    success: true,
    receiptNumber: receiptNum,
    amountReceived: numAmount,
    newOutstanding,
    depositedBankName,
    newBankBalance,
    acknowledgedAt: repaymentRecord.acknowledgedAt,
    borrowerName: loan.borrowerName || loan.loanName,
    message: `Receipt ${receiptNum}: ₹${numAmount} acknowledged & credited to ${depositedBankName}!`
  });
}

export async function createLoan(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const {
    loanName,
    loanType,
    direction = 'BORROWED',
    originalPrincipal,
    interestRateAnnual = 0,
    tenureMonths = 12,
    currentOutstanding,
    monthlyEMI = 0,
    startDate,
    maturityDate,
    dueDate,
    emiDayOfMonth = 5,
    isEmiActive = true,
    borrowerName,
    bankAccountId,
    deductFromAccount = true
  } = req.body;

  const principal = parseFloat(originalPrincipal);
  const outstanding = currentOutstanding ? parseFloat(currentOutstanding) : principal;
  const rate = parseFloat(interestRateAnnual) || 0;
  const emi = parseFloat(monthlyEMI) || 0;
  const tenure = parseInt(tenureMonths, 10) || 12;
  const targetBankId = bankAccountId ? parseInt(bankAccountId, 10) : 0;
  const dateVal = startDate || new Date().toISOString().split('T')[0];

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        // 1. If money is LENT and deductFromAccount is true, deduct from bank account & record in BankTransactions
        if (direction === 'LENT' && deductFromAccount && targetBankId > 0) {
          const bRes = await pool.request()
            .input('Id', sql.Int, targetBankId)
            .input('UserId', sql.Int, userId)
            .query('SELECT Id, BankName, CurrentBalance FROM BankAccounts WHERE Id = @Id AND UserId = @UserId');

          if (bRes.recordset.length > 0) {
            const fundedBankName = bRes.recordset[0].BankName;
            const newBal = Math.round((Number(bRes.recordset[0].CurrentBalance) - principal) * 100) / 100;

            await pool.request()
              .input('Id', sql.Int, targetBankId)
              .input('NewBalance', sql.Decimal(18, 2), newBal)
              .input('LastUpdated', sql.Date, dateVal)
              .query('UPDATE BankAccounts SET CurrentBalance = @NewBalance, LastUpdated = @LastUpdated WHERE Id = @Id');

            await pool.request()
              .input('UserId', sql.Int, userId)
              .input('BankAccountId', sql.Int, targetBankId)
              .input('Amount', sql.Decimal(18, 2), principal)
              .input('Source', sql.NVarChar(150), `Lent to ${borrowerName || loanName}`)
              .input('Category', sql.NVarChar(50), 'Money Lent (Given)')
              .input('TxDate', sql.Date, dateVal)
              .input('Notes', sql.NVarChar(255), `Lent ₹${principal} to ${borrowerName || loanName} via ${fundedBankName}. Expected recovery: ${dueDate || 'Flexible'}`)
              .input('BalanceAfter', sql.Decimal(18, 2), newBal)
              .query(`
                INSERT INTO BankTransactions (UserId, BankAccountId, TransactionType, Amount, SourceOrRecipient, Category, TransactionDate, Notes, BalanceAfter)
                VALUES (@UserId, @BankAccountId, 'DEBIT', @Amount, @Source, @Category, @TxDate, @Notes, @BalanceAfter)
              `);
          }
        }

        const resInsert = await pool.request()
          .input('UserId', sql.Int, userId)
          .input('LoanName', sql.NVarChar(100), loanName)
          .input('LoanType', sql.NVarChar(50), loanType || 'Bank Loan')
          .input('Direction', sql.NVarChar(20), direction || 'BORROWED')
          .input('OriginalPrincipal', sql.Decimal(18, 2), principal)
          .input('InterestRateAnnual', sql.Decimal(5, 2), rate)
          .input('TenureMonths', sql.Int, tenure)
          .input('CurrentOutstanding', sql.Decimal(18, 2), outstanding)
          .input('MonthlyEMI', sql.Decimal(18, 2), emi)
          .input('StartDate', sql.Date, dateVal)
          .input('MaturityDate', sql.Date, maturityDate || null)
          .input('DueDate', sql.Date, dueDate || null)
          .input('EmiDayOfMonth', sql.Int, parseInt(emiDayOfMonth, 10) || 5)
          .input('IsEmiActive', sql.Bit, isEmiActive ? 1 : 0)
          .input('BorrowerName', sql.NVarChar(100), borrowerName || null)
          .query(`
            INSERT INTO Loans (UserId, LoanName, LoanType, Direction, OriginalPrincipal, InterestRateAnnual, TenureMonths, CurrentOutstanding, MonthlyEMI, StartDate, MaturityDate, DueDate, EmiDayOfMonth, IsEmiActive, BorrowerName)
            OUTPUT INSERTED.Id
            VALUES (@UserId, @LoanName, @LoanType, @Direction, @OriginalPrincipal, @InterestRateAnnual, @TenureMonths, @CurrentOutstanding, @MonthlyEMI, @StartDate, @MaturityDate, @DueDate, @EmiDayOfMonth, @IsEmiActive, @BorrowerName)
          `);

        return res.status(201).json({
          id: resInsert.recordset[0]?.Id,
          loanName,
          direction,
          currentOutstanding: outstanding,
          monthlyEMI: emi,
          dueDate
        });
      }
    } catch (e: any) {
      console.error('createLoan DB error:', e.message);
    }
  }

  if (direction === 'LENT' && deductFromAccount && targetBankId > 0) {
    const fbAcc = fallbackStore.bankAccounts.find(b => b.id === targetBankId && b.userId === userId);
    if (fbAcc) fbAcc.currentBalance = Math.round((fbAcc.currentBalance - principal) * 100) / 100;
  }

  const newLoan = {
    id: Date.now(),
    userId,
    loanName,
    loanType: loanType || (direction === 'LENT' ? 'Personal Lending (Given)' : 'Bank Loan'),
    direction: direction as 'BORROWED' | 'LENT',
    originalPrincipal: principal,
    interestRateAnnual: rate,
    tenureMonths: tenure,
    currentOutstanding: outstanding,
    monthlyEMI: emi,
    startDate: startDate || new Date().toISOString().split('T')[0],
    maturityDate,
    dueDate,
    emiDayOfMonth: parseInt(emiDayOfMonth, 10) || 5,
    isEmiActive: Boolean(isEmiActive),
    borrowerName: borrowerName || (direction === 'LENT' ? loanName : undefined),
    isActive: true
  };
  fallbackStore.loans.push(newLoan);

  return res.status(201).json(newLoan);
}
