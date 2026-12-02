import { Response } from 'express';
import { getPool, isDbActive, fallbackStore, sql } from '../config/db';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { calculateAmortizationSchedule, computeLoanCycleStatus, isDebtRepaymentExpense, Loan } from '@expense-tracker/shared';
import { triggerPaymentAcknowledgement } from '../services/emailService';

let loanSchemaEnsured = false;

async function ensureLoanSchemaColumns(pool: any) {
  if (loanSchemaEnsured || !pool) return;
  try {
    await pool.request().query(`
      ALTER TABLE loan_repayments ADD COLUMN IF NOT EXISTS deposited_bank_account_id INT NULL;
      ALTER TABLE loan_repayments ADD COLUMN IF NOT EXISTS receipt_number VARCHAR(100) NULL;
      ALTER TABLE loans ADD COLUMN IF NOT EXISTS borrower_contact VARCHAR(100) NULL;
    `);
    loanSchemaEnsured = true;
  } catch (err: any) {
    // Ignore on non-Postgres drivers or if already migrated
    loanSchemaEnsured = true;
  }
}

export async function getLoans(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        await ensureLoanSchemaColumns(pool);
        const [result, repRes, debtExpRes] = await Promise.all([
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
              ORDER BY l.CurrentOutstanding DESC
            `),
          pool.request()
            .input('UserId', sql.Int, userId)
            .query(`
              SELECT
                r.LoanId AS loanId,
                CONVERT(VARCHAR(10), r.PaymentDate, 120) AS paymentDate,
                CAST(r.TotalPaid AS FLOAT) AS totalPaid,
                r.RepaymentType AS repaymentType
              FROM LoanRepayments r
              JOIN Loans l ON r.LoanId = l.Id
              WHERE l.UserId = @UserId AND l.IsActive = 1
              ORDER BY r.PaymentDate DESC, r.Id DESC
            `).catch(() => ({ recordset: [] })),
          pool.request()
            .input('UserId', sql.Int, userId)
            .query(`
              SELECT
                e.Id AS id,
                CAST(e.Amount AS FLOAT) AS amount,
                CONVERT(VARCHAR(10), e.ExpenseDate, 120) AS expenseDate,
                e.Description AS description,
                e.IsActive AS isActive,
                c.Name AS categoryName,
                c.Type AS categoryType,
                COALESCE(c.IsDebtRepayment, FALSE) AS isDebtRepayment
              FROM Expenses e
              JOIN ExpenseCategories c ON e.CategoryId = c.Id
              WHERE e.UserId = @UserId AND e.IsActive = 1
            `).catch(() => ({ recordset: [] }))
        ]);

        const allRepaymentsList = repRes.recordset || [];
        const debtExpensesList = (debtExpRes.recordset || []).filter(isDebtRepaymentExpense);

        const loans = result.recordset.map((loan: any) => {
          const orig = loan.originalPrincipal || 0;
          const curr = loan.currentOutstanding || 0;
          const repaid = Math.max(0, orig - curr);
          const pct = orig > 0 ? Math.min(100, Math.round((repaid / orig) * 100)) : 0;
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
            progressPercent: pct,
            isOverdue,
            daysUntilDue
          };
          const cycleStatus = computeLoanCycleStatus(baseLoan, allRepaymentsList, debtExpensesList);
          return { ...baseLoan, ...cycleStatus };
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

      const baseLoan: Loan = {
        ...loan,
        direction: loan.direction || (loan.loanType === 'Personal Lending (Given)' ? 'LENT' : 'BORROWED'),
        emiDayOfMonth: loan.emiDayOfMonth || 5,
        isEmiActive: loan.isEmiActive !== false,
        totalPaidSoFar: repaid,
        progressPercent,
        isOverdue,
        daysUntilDue
      };
      const cycleStatus = computeLoanCycleStatus(baseLoan, repayments as any, []);
      return { ...baseLoan, ...cycleStatus };
    });

  return res.json(loans);
}

export async function getAllLoanRepayments(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        await ensureLoanSchemaColumns(pool);
        const result = await pool.request()
          .input('UserId', sql.Int, userId)
          .query(`
            SELECT 
              r.Id AS id,
              r.LoanId AS loanId,
              l.LoanName AS loanName,
              l.LoanType AS loanType,
              l.Direction AS direction,
              CONVERT(VARCHAR(10), r.PaymentDate, 120) AS paymentDate,
              CAST(r.TotalPaid AS FLOAT) AS totalPaid,
              CAST(r.PrincipalComponent AS FLOAT) AS principalComponent,
              CAST(r.InterestComponent AS FLOAT) AS interestComponent,
              r.RepaymentType AS repaymentType,
              r.DepositedBankAccountId AS depositedBankAccountId,
              b.BankName AS bankName,
              r.Notes AS notes,
              r.ReceiptNumber AS receiptNumber,
              r.IsAcknowledged AS isAcknowledged,
              CONVERT(VARCHAR(19), r.AcknowledgedAt, 120) AS acknowledgedAt
            FROM LoanRepayments r
            JOIN Loans l ON r.LoanId = l.Id
            LEFT JOIN BankAccounts b ON r.DepositedBankAccountId = b.Id
            WHERE l.UserId = @UserId
            ORDER BY r.PaymentDate DESC, r.Id DESC
          `);
        return res.json(result.recordset);
      }
    } catch (err: any) {
      console.error('getAllLoanRepayments DB error:', err.message);
    }
  }

  // Fallback store
  const userLoans = fallbackStore.loans.filter(l => l.userId === userId);
  const userLoanIds = new Set(userLoans.map(l => l.id));
  const reps = fallbackStore.loanRepayments
    .filter(r => userLoanIds.has(r.loanId))
    .map(r => {
      const loan = userLoans.find(l => l.id === r.loanId);
      const b = fallbackStore.bankAccounts.find(acc => acc.id === (r as any).depositedBankAccountId);
      return {
        ...r,
        loanName: loan?.loanName || 'Loan',
        loanType: loan?.loanType || 'Bank Loan',
        direction: loan?.direction || 'BORROWED',
        bankName: b?.bankName
      };
    });
  return res.json(reps);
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
        await ensureLoanSchemaColumns(pool);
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
                r.Id AS id,
                r.LoanId AS loanId,
                CONVERT(VARCHAR(10), r.PaymentDate, 120) AS paymentDate,
                CAST(r.TotalPaid AS FLOAT) AS totalPaid,
                CAST(r.PrincipalComponent AS FLOAT) AS principalComponent,
                CAST(r.InterestComponent AS FLOAT) AS interestComponent,
                r.RepaymentType AS repaymentType,
                r.DepositedBankAccountId AS depositedBankAccountId,
                b.BankName AS bankName,
                r.Notes AS notes,
                r.ReceiptNumber AS receiptNumber,
                r.IsAcknowledged AS isAcknowledged,
                r.AcknowledgedAt AS acknowledgedAt
              FROM LoanRepayments r
              LEFT JOIN BankAccounts b ON r.DepositedBankAccountId = b.Id
              WHERE r.LoanId = @LoanId
              ORDER BY r.PaymentDate DESC, r.Id DESC
            `);
          repayments = repRes.recordset;
        }
      }
    } catch (e: any) {
      console.error('getLoanById DB error:', e?.message || e);
    }
  }

  if (!loanData) {
    loanData = fallbackStore.loans.find(l => l.id === loanId && l.userId === userId);
    repayments = fallbackStore.loanRepayments
      .filter(r => r.loanId === loanId)
      .map(r => {
        const b = fallbackStore.bankAccounts.find(acc => acc.id === (r as any).depositedBankAccountId);
        return {
          ...r,
          bankName: b?.bankName
        };
      });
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
  } else if (repaymentType === 'Prepayment' || repaymentType === 'Lump Sum') {
    interestComponent = 0;
    principalComponent = paidAmount;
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
        await ensureLoanSchemaColumns(pool);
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
      return res.status(500).json({ error: `Database error: ${e.message}` });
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

export async function deleteLoanRepayment(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const repaymentId = parseInt(req.params.repaymentId, 10);

  if (isNaN(repaymentId)) {
    return res.status(400).json({ error: 'Valid repayment ID is required' });
  }

  let repayment: any = null;

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        await ensureLoanSchemaColumns(pool);
        // Fetch repayment and associated loan
        const repRes = await pool.request()
          .input('Id', sql.Int, repaymentId)
          .query(`
            SELECT 
              r.Id AS id,
              r.LoanId AS loanId,
              CONVERT(VARCHAR(10), r.PaymentDate, 120) AS paymentDate,
              CAST(r.TotalPaid AS FLOAT) AS totalPaid,
              CAST(r.PrincipalComponent AS FLOAT) AS principalComponent,
              CAST(r.InterestComponent AS FLOAT) AS interestComponent,
              r.RepaymentType AS repaymentType,
              r.DepositedBankAccountId AS depositedBankAccountId,
              l.UserId AS loanUserId,
              l.LoanName AS loanName,
              l.Direction AS direction,
              CAST(l.CurrentOutstanding AS FLOAT) AS currentOutstanding
            FROM LoanRepayments r
            JOIN Loans l ON r.LoanId = l.Id
            WHERE r.Id = @Id
          `);

        if (repRes.recordset.length > 0) {
          repayment = repRes.recordset[0];
          if (repayment.loanUserId !== userId) {
            return res.status(403).json({ error: 'Unauthorized to delete this repayment' });
          }

          const isBorrowed = (repayment.direction || 'BORROWED') === 'BORROWED';
          const totalPaid = Number(repayment.totalPaid);
          const principal = Number(repayment.principalComponent || 0);
          const loanId = repayment.loanId;
          const currentOutstanding = Number(repayment.currentOutstanding);
          const bankAccountId = repayment.depositedBankAccountId;

          // 1. Calculate restored loan outstanding
          const amountToRestoreLoan = isBorrowed
            ? (repayment.repaymentType === 'Interest Only' ? 0 : principal > 0 ? principal : totalPaid)
            : totalPaid;
          const restoredOutstanding = Math.round((currentOutstanding + amountToRestoreLoan) * 100) / 100;

          // Update Loan in DB
          await pool.request()
            .input('LoanId', sql.Int, loanId)
            .input('NewOutstanding', sql.Decimal(18, 2), restoredOutstanding)
            .query('UPDATE Loans SET CurrentOutstanding = @NewOutstanding WHERE Id = @LoanId');

          // 2. Reconcile Bank Account if bank account was associated
          let restoredBankBalance: number | undefined = undefined;
          let debitedCreditedBankName = '';

          if (bankAccountId && bankAccountId > 0) {
            const bRes = await pool.request()
              .input('BankId', sql.Int, bankAccountId)
              .input('UserId', sql.Int, userId)
              .query('SELECT Id, BankName, CurrentBalance FROM BankAccounts WHERE Id = @BankId AND UserId = @UserId');

            if (bRes.recordset.length > 0) {
              const bankAcc = bRes.recordset[0];
              debitedCreditedBankName = bankAcc.BankName;
              const curBankBal = Number(bankAcc.CurrentBalance);

              if (isBorrowed) {
                // Was DEBITED originally, so we REFUND (CREDIT) it back
                restoredBankBalance = Math.round((curBankBal + totalPaid) * 100) / 100;
                await pool.request()
                  .input('BankId', sql.Int, bankAccountId)
                  .input('NewBalance', sql.Decimal(18, 2), restoredBankBalance)
                  .query('UPDATE BankAccounts SET CurrentBalance = @NewBalance, LastUpdated = CAST(GETDATE() AS DATE) WHERE Id = @BankId');

                await pool.request()
                  .input('UserId', sql.Int, userId)
                  .input('BankAccountId', sql.Int, bankAccountId)
                  .input('Amount', sql.Decimal(18, 2), totalPaid)
                  .input('Source', sql.NVarChar(150), `Reversal: Mistaken Repayment (${repayment.loanName})`)
                  .input('Category', sql.NVarChar(50), 'Debt/EMI Reversal')
                  .input('TxDate', sql.Date, new Date())
                  .input('Notes', sql.NVarChar(255), `Deleted mistakenly logged ₹${totalPaid} repayment. Balance restored to ₹${restoredBankBalance}`)
                  .input('BalanceAfter', sql.Decimal(18, 2), restoredBankBalance)
                  .query(`
                    INSERT INTO BankTransactions (UserId, BankAccountId, TransactionType, Amount, SourceOrRecipient, Category, TransactionDate, Notes, BalanceAfter)
                    VALUES (@UserId, @BankAccountId, 'CREDIT', @Amount, @Source, @Category, @TxDate, @Notes, @BalanceAfter)
                  `);
              } else {
                // Was CREDITED originally, so we DEDUCT (DEBIT) it back
                restoredBankBalance = Math.round((curBankBal - totalPaid) * 100) / 100;
                await pool.request()
                  .input('BankId', sql.Int, bankAccountId)
                  .input('NewBalance', sql.Decimal(18, 2), restoredBankBalance)
                  .query('UPDATE BankAccounts SET CurrentBalance = @NewBalance, LastUpdated = CAST(GETDATE() AS DATE) WHERE Id = @BankId');

                await pool.request()
                  .input('UserId', sql.Int, userId)
                  .input('BankAccountId', sql.Int, bankAccountId)
                  .input('Amount', sql.Decimal(18, 2), totalPaid)
                  .input('Source', sql.NVarChar(150), `Reversal: Mistaken Recovery (${repayment.loanName})`)
                  .input('Category', sql.NVarChar(50), 'Loan Recovery Reversal')
                  .input('TxDate', sql.Date, new Date())
                  .input('Notes', sql.NVarChar(255), `Deleted mistakenly logged ₹${totalPaid} recovery. Balance deducted back to ₹${restoredBankBalance}`)
                  .input('BalanceAfter', sql.Decimal(18, 2), restoredBankBalance)
                  .query(`
                    INSERT INTO BankTransactions (UserId, BankAccountId, TransactionType, Amount, SourceOrRecipient, Category, TransactionDate, Notes, BalanceAfter)
                    VALUES (@UserId, @BankAccountId, 'DEBIT', @Amount, @Source, @Category, @TxDate, @Notes, @BalanceAfter)
                  `);
              }
            }
          }

          // 3. Delete from LoanRepayments
          await pool.request()
            .input('Id', sql.Int, repaymentId)
            .query('DELETE FROM LoanRepayments WHERE Id = @Id');

          // Sync fallback store
          const fbLoan = fallbackStore.loans.find(l => l.id === loanId);
          if (fbLoan) fbLoan.currentOutstanding = restoredOutstanding;
          if (bankAccountId) {
            const fbBank = fallbackStore.bankAccounts.find(b => b.id === bankAccountId);
            if (fbBank && restoredBankBalance !== undefined) fbBank.currentBalance = restoredBankBalance;
          }
          fallbackStore.loanRepayments = fallbackStore.loanRepayments.filter(r => r.id !== repaymentId);

          return res.json({
            success: true,
            message: `Mistaken repayment of ₹${totalPaid} deleted successfully. Restored loan outstanding to ₹${restoredOutstanding}` +
              (restoredBankBalance !== undefined ? ` and reconciled ${debitedCreditedBankName} (New balance: ₹${restoredBankBalance}).` : '.'),
            loanId,
            restoredOutstanding,
            restoredBankBalance
          });
        }
      }
    } catch (err: any) {
      console.error('deleteLoanRepayment DB error:', err.message);
      return res.status(500).json({ error: 'Failed to delete loan repayment: ' + err.message });
    }
  }

  // Fallback store deletion
  const repIndex = fallbackStore.loanRepayments.findIndex(r => r.id === repaymentId);
  if (repIndex === -1) {
    return res.status(404).json({ error: 'Repayment record not found' });
  }

  const fbRep = fallbackStore.loanRepayments[repIndex];
  const fbLoan = fallbackStore.loans.find(l => l.id === fbRep.loanId && l.userId === userId);
  if (!fbLoan) {
    return res.status(404).json({ error: 'Associated loan not found' });
  }

  const isBorrowed = fbLoan.direction !== 'LENT';
  const amountToRestore = isBorrowed ? (fbRep.principalComponent || fbRep.totalPaid) : fbRep.totalPaid;
  fbLoan.currentOutstanding = Math.round((fbLoan.currentOutstanding + amountToRestore) * 100) / 100;

  if (fbRep.depositedBankAccountId) {
    const fbBank = fallbackStore.bankAccounts.find(b => b.id === fbRep.depositedBankAccountId && b.userId === userId);
    if (fbBank) {
      if (isBorrowed) {
        fbBank.currentBalance = Math.round((fbBank.currentBalance + fbRep.totalPaid) * 100) / 100;
      } else {
        fbBank.currentBalance = Math.round((fbBank.currentBalance - fbRep.totalPaid) * 100) / 100;
      }
    }
  }

  fallbackStore.loanRepayments.splice(repIndex, 1);

  return res.json({
    success: true,
    message: 'Mistaken repayment deleted successfully from local store.',
    restoredOutstanding: fbLoan.currentOutstanding
  });
}

export async function updateLoanRepayment(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const repaymentId = parseInt(req.params.repaymentId, 10);
  const { totalPaid, paymentDate, repaymentType, bankAccountId } = req.body;

  const newTotalPaid = parseFloat(totalPaid);
  if (isNaN(newTotalPaid) || newTotalPaid <= 0) {
    return res.status(400).json({ error: 'Valid payment amount greater than 0 is required' });
  }

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        await ensureLoanSchemaColumns(pool);
        // Fetch old repayment and loan
        const repRes = await pool.request()
          .input('Id', sql.Int, repaymentId)
          .query(`
            SELECT 
              r.Id AS id,
              r.LoanId AS loanId,
              CONVERT(VARCHAR(10), r.PaymentDate, 120) AS paymentDate,
              CAST(r.TotalPaid AS FLOAT) AS totalPaid,
              CAST(r.PrincipalComponent AS FLOAT) AS principalComponent,
              CAST(r.InterestComponent AS FLOAT) AS interestComponent,
              r.RepaymentType AS repaymentType,
              r.DepositedBankAccountId AS depositedBankAccountId,
              l.UserId AS loanUserId,
              l.LoanName AS loanName,
              l.Direction AS direction,
              CAST(l.CurrentOutstanding AS FLOAT) AS currentOutstanding,
              CAST(l.InterestRateAnnual AS FLOAT) AS interestRateAnnual
            FROM LoanRepayments r
            JOIN Loans l ON r.LoanId = l.Id
            WHERE r.Id = @Id
          `);

        if (repRes.recordset.length > 0) {
          const oldRep = repRes.recordset[0];
          if (oldRep.loanUserId !== userId) {
            return res.status(403).json({ error: 'Unauthorized to edit this repayment' });
          }

          const isBorrowed = (oldRep.direction || 'BORROWED') === 'BORROWED';
          const oldTotal = Number(oldRep.totalPaid);
          const oldPrincipal = Number(oldRep.principalComponent || 0);
          const oldBankId = oldRep.depositedBankAccountId;
          const targetBankId = bankAccountId ? parseInt(bankAccountId, 10) : oldBankId;
          const dateVal = paymentDate || oldRep.paymentDate;
          const repType = repaymentType || oldRep.repaymentType;
          const loanId = oldRep.loanId;
          const currentOutstanding = Number(oldRep.currentOutstanding);
          const annualRate = Number(oldRep.interestRateAnnual || 0);

          // 1. Calculate new principal & interest
          let newInterest = 0;
          let newPrincipal = 0;
          let newOutstanding = currentOutstanding;

          if (isBorrowed) {
            // Restore old principal first to find base outstanding
            const baseOutstanding = Math.round((currentOutstanding + oldPrincipal) * 100) / 100;
            const monthlyRate = annualRate > 0 ? annualRate / (12 * 100) : 0;

            if (repType === 'Interest Only') {
              newInterest = newTotalPaid;
              newPrincipal = 0;
            } else if (repType === 'Prepayment' || repType === 'Lump Sum') {
              newInterest = 0;
              newPrincipal = newTotalPaid;
            } else {
              newInterest = Math.round(baseOutstanding * monthlyRate * 100) / 100;
              if (newInterest > newTotalPaid) {
                newInterest = newTotalPaid;
                newPrincipal = 0;
              } else {
                newPrincipal = Math.round((newTotalPaid - newInterest) * 100) / 100;
              }
            }
            if (newPrincipal > baseOutstanding) newPrincipal = baseOutstanding;
            newOutstanding = Math.max(0, Math.round((baseOutstanding - newPrincipal) * 100) / 100);
          } else {
            const baseOutstanding = Math.round((currentOutstanding + oldTotal) * 100) / 100;
            newPrincipal = newTotalPaid;
            newInterest = 0;
            newOutstanding = Math.max(0, Math.round((baseOutstanding - newTotalPaid) * 100) / 100);
          }

          // 2. Adjust Bank Accounts
          if (oldBankId && targetBankId && oldBankId === targetBankId) {
            const diff = newTotalPaid - oldTotal; // positive = paid more
            if (Math.abs(diff) > 0.001) {
              const bRes = await pool.request()
                .input('BankId', sql.Int, targetBankId)
                .query('SELECT CurrentBalance FROM BankAccounts WHERE Id = @BankId');
              if (bRes.recordset.length > 0) {
                const curBal = Number(bRes.recordset[0].CurrentBalance);
                const newBal = isBorrowed
                  ? Math.round((curBal - diff) * 100) / 100
                  : Math.round((curBal + diff) * 100) / 100;

                await pool.request()
                  .input('BankId', sql.Int, targetBankId)
                  .input('NewBal', sql.Decimal(18, 2), newBal)
                  .query('UPDATE BankAccounts SET CurrentBalance = @NewBal, LastUpdated = CAST(GETDATE() AS DATE) WHERE Id = @BankId');

                await pool.request()
                  .input('UserId', sql.Int, userId)
                  .input('BankAccountId', sql.Int, targetBankId)
                  .input('Amount', sql.Decimal(18, 2), Math.abs(diff))
                  .input('Type', sql.NVarChar(20), (isBorrowed ? diff > 0 : diff < 0) ? 'DEBIT' : 'CREDIT')
                  .input('Source', sql.NVarChar(150), `Repayment Edit: ${oldRep.loanName}`)
                  .input('Category', sql.NVarChar(50), 'Repayment Adjustment')
                  .input('TxDate', sql.Date, dateVal)
                  .input('Notes', sql.NVarChar(255), `Payment edited from ₹${oldTotal} to ₹${newTotalPaid}`)
                  .input('BalanceAfter', sql.Decimal(18, 2), newBal)
                  .query(`
                    INSERT INTO BankTransactions (UserId, BankAccountId, TransactionType, Amount, SourceOrRecipient, Category, TransactionDate, Notes, BalanceAfter)
                    VALUES (@UserId, @BankAccountId, @Type, @Amount, @Source, @Category, @TxDate, @Notes, @BalanceAfter)
                  `);
              }
            }
          } else {
            // Bank account changed: refund old account, debit/credit new account
            if (oldBankId) {
              const refundBal = isBorrowed ? oldTotal : -oldTotal;
              await pool.request()
                .input('OldBankId', sql.Int, oldBankId)
                .input('Diff', sql.Decimal(18, 2), refundBal)
                .query('UPDATE BankAccounts SET CurrentBalance = CurrentBalance + @Diff WHERE Id = @OldBankId');
            }
            if (targetBankId) {
              const applyBal = isBorrowed ? -newTotalPaid : newTotalPaid;
              await pool.request()
                .input('NewBankId', sql.Int, targetBankId)
                .input('Diff', sql.Decimal(18, 2), applyBal)
                .query('UPDATE BankAccounts SET CurrentBalance = CurrentBalance + @Diff WHERE Id = @NewBankId');
            }
          }

          // 3. Update Loans & LoanRepayments
          await pool.request()
            .input('LoanId', sql.Int, loanId)
            .input('NewOutstanding', sql.Decimal(18, 2), newOutstanding)
            .query('UPDATE Loans SET CurrentOutstanding = @NewOutstanding WHERE Id = @LoanId');

          await pool.request()
            .input('Id', sql.Int, repaymentId)
            .input('PaymentDate', sql.Date, dateVal)
            .input('TotalPaid', sql.Decimal(18, 2), newTotalPaid)
            .input('PrincipalComponent', sql.Decimal(18, 2), newPrincipal)
            .input('InterestComponent', sql.Decimal(18, 2), newInterest)
            .input('RepaymentType', sql.NVarChar(30), repType)
            .input('DepositedBankAccountId', sql.Int, targetBankId || null)
            .query(`
              UPDATE LoanRepayments 
              SET PaymentDate = @PaymentDate, TotalPaid = @TotalPaid, 
                  PrincipalComponent = @PrincipalComponent, InterestComponent = @InterestComponent,
                  RepaymentType = @RepaymentType, DepositedBankAccountId = @DepositedBankAccountId
              WHERE Id = @Id
            `);

          return res.json({
            success: true,
            message: 'Repayment updated and balances reconciled successfully.',
            repaymentId,
            loanId,
            newOutstanding,
            newTotalPaid,
            newPrincipal,
            newInterest
          });
        }
      }
    } catch (err: any) {
      console.error('updateLoanRepayment DB error:', err.message);
      return res.status(500).json({ error: 'Failed to update loan repayment: ' + err.message });
    }
  }

  return res.status(500).json({ error: 'Database inactive' });
}

export async function deleteLoan(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const loanId = parseInt(req.params.id, 10);

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        await pool.request()
          .input('Id', sql.Int, loanId)
          .input('UserId', sql.Int, userId)
          .query('UPDATE Loans SET IsActive = 0 WHERE Id = @Id AND UserId = @UserId');

        return res.json({ success: true, message: 'Loan deleted successfully' });
      }
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  const loan = fallbackStore.loans.find(l => l.id === loanId && l.userId === userId);
  if (loan) loan.isActive = false;
  return res.json({ success: true, message: 'Loan deleted successfully' });
}

export async function updateLoan(req: AuthenticatedRequest, res: Response) {
  const userId = req.user?.id || 1;
  const loanId = parseInt(req.params.id, 10);
  const {
    loanName,
    loanType,
    originalPrincipal,
    currentOutstanding,
    interestRateAnnual,
    monthlyEMI,
    emiDayOfMonth,
    dueDate,
    borrowerName
  } = req.body;

  if (isDbActive()) {
    try {
      const pool = getPool();
      if (pool) {
        await pool.request()
          .input('Id', sql.Int, loanId)
          .input('UserId', sql.Int, userId)
          .input('LoanName', sql.NVarChar(100), loanName)
          .input('LoanType', sql.NVarChar(50), loanType)
          .input('OriginalPrincipal', sql.Decimal(18, 2), parseFloat(originalPrincipal))
          .input('CurrentOutstanding', sql.Decimal(18, 2), parseFloat(currentOutstanding))
          .input('InterestRateAnnual', sql.Decimal(5, 2), parseFloat(interestRateAnnual) || 0)
          .input('MonthlyEMI', sql.Decimal(18, 2), parseFloat(monthlyEMI) || 0)
          .input('EmiDayOfMonth', sql.Int, parseInt(emiDayOfMonth, 10) || 5)
          .input('DueDate', sql.Date, dueDate || null)
          .input('BorrowerName', sql.NVarChar(100), borrowerName || null)
          .query(`
            UPDATE Loans
            SET LoanName = @LoanName,
                LoanType = @LoanType,
                OriginalPrincipal = @OriginalPrincipal,
                CurrentOutstanding = @CurrentOutstanding,
                InterestRateAnnual = @InterestRateAnnual,
                MonthlyEMI = @MonthlyEMI,
                EmiDayOfMonth = @EmiDayOfMonth,
                DueDate = @DueDate,
                BorrowerName = @BorrowerName
            WHERE Id = @Id AND UserId = @UserId
          `);

        return res.json({ success: true, message: 'Loan updated successfully' });
      }
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  const fbLoan = fallbackStore.loans.find(l => l.id === loanId && l.userId === userId);
  if (fbLoan) {
    if (loanName) fbLoan.loanName = loanName;
    if (loanType) fbLoan.loanType = loanType;
    if (originalPrincipal) fbLoan.originalPrincipal = parseFloat(originalPrincipal);
    if (currentOutstanding) fbLoan.currentOutstanding = parseFloat(currentOutstanding);
    if (interestRateAnnual !== undefined) fbLoan.interestRateAnnual = parseFloat(interestRateAnnual);
    if (monthlyEMI !== undefined) fbLoan.monthlyEMI = parseFloat(monthlyEMI);
    if (emiDayOfMonth !== undefined) fbLoan.emiDayOfMonth = parseInt(emiDayOfMonth, 10);
    if (dueDate !== undefined) fbLoan.dueDate = dueDate;
    if (borrowerName !== undefined) fbLoan.borrowerName = borrowerName;
  }
  return res.json({ success: true, message: 'Loan updated successfully' });
}
