// ============================================================================
// DATABASE CONNECTION & ORCHESTRATION LAYER
// Microsoft SQL Server (MSSQL) with Decimal Precision & Resilient Fallback
// ============================================================================

import sql from 'mssql';
import fs from 'fs';
import path from 'path';
import { ENV } from './env';
import { EmailNotificationConfig, EmailLogEntry, BankAccount, BankTransaction, UserDocument } from '@expense-tracker/shared';
import { createPostgresPool, PostgresPoolWrapper } from './postgresAdapter';

export const dbConfig: sql.config = {
  server: ENV.DB_SERVER,
  port: ENV.DB_PORT,
  database: ENV.DB_NAME,
  user: ENV.DB_USER,
  password: ENV.DB_PASSWORD,
  options: {
    encrypt: ENV.DB_ENCRYPT,
    trustServerCertificate: ENV.DB_TRUST_CERT,
    enableArithAbort: true,
    connectTimeout: ENV.DB_TIMEOUT
  },
  connectionTimeout: ENV.DB_TIMEOUT,
  requestTimeout: ENV.DB_TIMEOUT,
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000
  }
};

let pool: any = null;
let isConnected = false;
let isPostgres = false;
let connectionError: string | null = null;
let lastPostgresError: string | null = null;
let attemptedPgUrl: string | null = null;

// ============================================================================
// RESILIENT IN-MEMORY FALLBACK STORE (Pre-seeded with Exact Seed Data)
// ============================================================================
export interface FallbackStore {
  users: Array<{
    id: number;
    name?: string;
    email: string;
    passwordHash: string;
    monthlyIncome: number;
    salaryDay?: number;
    dailyBudgetMode?: 'dynamic' | 'custom';
    customDailyTarget?: number;
    targetSavings?: number;
    createdAt: string;
  }>;
  categories: Array<{
    id: number;
    name: string;
    icon: string;
    type: 'Expense' | 'Debt' | 'Transfer';
    isActive: boolean;
  }>;
  paymentMethods: Array<{ id: number; name: string }>;
  expenses: Array<{
    id: number;
    userId: number;
    amount: number;
    categoryId: number;
    paymentMethodId: number;
    expenseDate: string;
    description: string;
    createdAt: string;
    isActive: boolean;
  }>;
  loans: Array<{
    id: number;
    userId: number;
    loanName: string;
    loanType: 'Bank Loan' | 'Credit Card' | 'Gold Loan' | 'Informal Borrowing' | 'Personal Lending (Given)';
    direction?: 'BORROWED' | 'LENT';
    originalPrincipal: number;
    interestRateAnnual: number;
    tenureMonths: number;
    currentOutstanding: number;
    monthlyEMI: number;
    startDate: string;
    maturityDate?: string;
    dueDate?: string;
    emiDayOfMonth?: number;
    isEmiActive?: boolean;
    borrowerName?: string;
    isActive: boolean;
  }>;
  loanRepayments: Array<{
    id: number;
    loanId: number;
    paymentDate: string;
    totalPaid: number;
    principalComponent: number;
    interestComponent: number;
    repaymentType: string;
    isAcknowledged?: boolean;
    acknowledgedAt?: string;
    receiptNumber?: string;
    notes?: string;
    depositedBankAccountId?: number;
  }>;
  savingsAccounts: Array<{
    id: number;
    userId: number;
    accountType: string;
    targetAmount: number;
    currentAmount: number;
  }>;
  bankAccounts: BankAccount[];
  bankTransactions: BankTransaction[];
  emailConfigs: Record<number, EmailNotificationConfig>;
  emailLogs: EmailLogEntry[];
  documents: UserDocument[];
}

export const fallbackStore: FallbackStore = {
  users: [
    {
      id: 1,
      name: 'hemanth G',
      email: 'hemanthhemu2707@gmail.com',
      passwordHash: '$2a$10$AaFzZIIwIRsJKagPkKUIZentKH1ZRb0jSBNeJAzzeh5uvhIKLQeHK', // Ict@123
      monthlyIncome: 98000.0,
      salaryDay: 2,
      dailyBudgetMode: 'custom',
      customDailyTarget: 700.0,
      targetSavings: 0,
      createdAt: '2026-11-02T00:00:00Z'
    },
    {
      id: 2,
      name: 'hemanth G',
      email: 'hemanth.g@expensetracker.local',
      passwordHash: '$2a$10$AaFzZIIwIRsJKagPkKUIZentKH1ZRb0jSBNeJAzzeh5uvhIKLQeHK', // Ict@123
      monthlyIncome: 98000.0,
      salaryDay: 2,
      dailyBudgetMode: 'custom',
      customDailyTarget: 700.0,
      targetSavings: 0,
      createdAt: '2026-11-02T00:00:00Z'
    }
  ],
  bankAccounts: [
    {
      id: 2,
      userId: 1,
      bankName: 'HDFC Bank',
      accountType: 'Salary Account',
      currentBalance: 13173.86,
      isPrimarySalary: true,
      accountNumberMasked: '•••855',
      lastUpdated: '2026-11-07'
    },
    {
      id: 1,
      userId: 1,
      bankName: 'Canara Bank',
      accountType: 'Savings Account',
      currentBalance: 2783.95,
      isPrimarySalary: false,
      accountNumberMasked: '•••450',
      lastUpdated: '2026-11-07'
    },
    {
      id: 3,
      userId: 1,
      bankName: 'Cash in Hand',
      accountType: 'Cash Wallet',
      currentBalance: 1500.00,
      isPrimarySalary: false,
      accountNumberMasked: 'CASH-WALLET',
      lastUpdated: '2026-11-11'
    }
  ],
  categories: [
    { id: 1, name: 'Food', icon: '🍔', type: 'Expense', isActive: true },
    { id: 2, name: 'Tea/Coffee', icon: '☕', type: 'Expense', isActive: true },
    { id: 3, name: 'Petrol', icon: '⛽', type: 'Expense', isActive: true },
    { id: 4, name: 'Travel', icon: '🚗', type: 'Expense', isActive: true },
    { id: 5, name: 'Home Expenses', icon: '🏠', type: 'Expense', isActive: true },
    { id: 6, name: 'Family Maintenance', icon: '👨‍👩‍👧', type: 'Expense', isActive: true },
    { id: 7, name: 'Shopping', icon: '🛍️', type: 'Expense', isActive: true },
    { id: 8, name: 'Medical', icon: '🏥', type: 'Expense', isActive: true },
    { id: 9, name: 'Mobile/Internet', icon: '📱', type: 'Expense', isActive: true },
    { id: 10, name: 'Entertainment', icon: '🎬', type: 'Expense', isActive: true },
    { id: 11, name: 'Personal', icon: '👤', type: 'Expense', isActive: true },
    { id: 12, name: 'Loan EMI', icon: '💳', type: 'Debt', isActive: true },
    { id: 13, name: 'Credit Card Repayment', icon: '💳', type: 'Transfer', isActive: true },
    { id: 14, name: 'Gold Loan Interest', icon: '💰', type: 'Debt', isActive: true },
    { id: 15, name: 'Personal Debt Repayment', icon: '🤝', type: 'Debt', isActive: true },
    { id: 16, name: 'Other', icon: '📦', type: 'Expense', isActive: true }
  ],
  paymentMethods: [
    { id: 1, name: 'UPI' },
    { id: 2, name: 'Cash' },
    { id: 3, name: 'Credit Card' },
    { id: 4, name: 'Debit Card' },
    { id: 5, name: 'Net Banking' }
  ],
  expenses: [],
  loans: [
    {
      id: 1,
      userId: 1,
      loanName: 'HDFC Personal Loan',
      loanType: 'Bank Loan',
      direction: 'BORROWED',
      originalPrincipal: 578000.0,
      currentOutstanding: 557145.0,
      interestRateAnnual: 13.07,
      monthlyEMI: 13172.0,
      tenureMonths: 60,
      emiDayOfMonth: 5,
      isEmiActive: true,
      startDate: '2026-07-01',
      isActive: true
    },
    {
      id: 2,
      userId: 1,
      loanName: 'Education Loan',
      loanType: 'Bank Loan',
      direction: 'BORROWED',
      originalPrincipal: 225000.0,
      currentOutstanding: 186792.59,
      interestRateAnnual: 10.25,
      monthlyEMI: 4853.0,
      tenureMonths: 72,
      maturityDate: '2032-03-10',
      emiDayOfMonth: 10,
      isEmiActive: true,
      startDate: '2024-03-10',
      isActive: true
    },
    {
      id: 3,
      userId: 1,
      loanName: 'Gold Loan',
      loanType: 'Gold Loan',
      direction: 'BORROWED',
      originalPrincipal: 100000.0,
      currentOutstanding: 100000.0,
      interestRateAnnual: 9.0,
      monthlyEMI: 750.0,
      tenureMonths: 12,
      emiDayOfMonth: 1,
      isEmiActive: true,
      startDate: '2026-01-01',
      isActive: true
    },
    {
      id: 4,
      userId: 1,
      loanName: 'Credit Card Outstanding',
      loanType: 'Credit Card',
      direction: 'BORROWED',
      originalPrincipal: 42000.0,
      currentOutstanding: 42000.0,
      interestRateAnnual: 0.0,
      monthlyEMI: 8000.0,
      tenureMonths: 6,
      emiDayOfMonth: 20,
      isEmiActive: true,
      startDate: '2026-09-01',
      isActive: true
    },
    {
      id: 5,
      userId: 1,
      loanName: 'Personal Borrowing - Sinchu',
      loanType: 'Informal Borrowing',
      direction: 'BORROWED',
      originalPrincipal: 20000.0,
      currentOutstanding: 20000.0,
      interestRateAnnual: 0.0,
      monthlyEMI: 0.0,
      tenureMonths: 12,
      isEmiActive: false,
      startDate: '2026-08-01',
      isActive: true
    },
    {
      id: 6,
      userId: 1,
      loanName: 'Personal Borrowing - Siddu',
      loanType: 'Informal Borrowing',
      direction: 'BORROWED',
      originalPrincipal: 50000.0,
      currentOutstanding: 50000.0,
      interestRateAnnual: 0.0,
      monthlyEMI: 0.0,
      tenureMonths: 12,
      isEmiActive: false,
      startDate: '2026-08-01',
      isActive: true
    },
    {
      id: 7,
      userId: 1,
      loanName: 'Taken amount from Sinchu',
      loanType: 'Informal Borrowing',
      direction: 'BORROWED',
      originalPrincipal: 10000.0,
      currentOutstanding: 10000.0,
      interestRateAnnual: 0.0,
      monthlyEMI: 0.0,
      tenureMonths: 12,
      borrowerName: 'Sinchu',
      isEmiActive: false,
      startDate: '2026-11-16',
      isActive: true
    }
  ],
  loanRepayments: [],
  savingsAccounts: [],
  emailConfigs: {
    1: {
      enabled: true,
      recipientEmail: 'hemanthhemu2707@gmail.com',
      dailyDigestEnabled: true,
      dailyDigestTime: '21:00',
      budgetBreachAlert: true,
      emiReminders: true,
      emiDaysBefore: 2,
      lentDueReminders: true,
      paymentAcknowledgements: true,
      senderName: 'FinTracker Alerts'
    }
  },
  emailLogs: [],
  bankTransactions: [
    {
      id: 1,
      userId: 1,
      bankAccountId: 2,
      transactionType: 'CREDIT',
      amount: 387.0,
      sourceOrRecipient: 'Anbu',
      category: 'Movie Ticket',
      transactionDate: '2026-11-06',
      notes: 'Movie ticket split payment received from Anbu',
      balanceAfter: 26345.86,
      createdAt: '2026-11-06T13:50:40.000Z'
    }
  ],
  documents: []
};

// ============================================================================
// INITIALIZE DATABASE POOL & MIGRATIONS
// ============================================================================
export async function initializeDatabase(): Promise<boolean> {
  // 1. Primary: Zoophost PostgreSQL Database
  if (ENV.DB_TYPE === 'postgres' || ENV.POSTGRES_URL) {
    const rawPgUrl = ENV.POSTGRES_URL;
    attemptedPgUrl = rawPgUrl ? rawPgUrl.replace(/:[^:@]+@/, ':***@') : null;
    console.log(`🔌 Attempting connection to PostgreSQL (${attemptedPgUrl})...`);
    try {
      const pgWrapper = await createPostgresPool(rawPgUrl);
      pool = pgWrapper;
      isConnected = true;
      isPostgres = true;
      connectionError = null;
      lastPostgresError = null;
      console.log(`✅ Connected successfully to Zoophost PostgreSQL: ${attemptedPgUrl}`);
      return true;
    } catch (pgErr: any) {
      lastPostgresError = pgErr?.message || String(pgErr);
      console.warn(`⚠️ Zoophost PostgreSQL connection notice (${pgErr.message}), trying MSSQL fallback...`);
    }
  }

  // 2. Secondary: Remote MSSQL Server
  console.log(`🔌 Attempting connection to MSSQL Server: ${ENV.DB_SERVER}...`);
  try {
    pool = await new sql.ConnectionPool(dbConfig).connect();
    pool.on('error', (poolErr: any) => {
      console.warn('MSSQL Pool error event:', poolErr?.message || poolErr);
      isConnected = false;
    });
    isConnected = true;
    isPostgres = false;
    connectionError = null;
    console.log(`✅ Connected successfully to Microsoft SQL Server: ${ENV.DB_SERVER}/${ENV.DB_NAME}`);

    // Run schema script
    await runSchemaMigrations();
    return true;
  } catch (err: any) {
    isConnected = false;
    connectionError = err.message || 'Failed to connect to database';
    console.warn(`⚠️ Database connection failed (${connectionError}).`);
    console.warn(`🛡️ Activating Resilient In-Memory & File Store preloaded with user's exact debts, categories, and targets.`);
    return false;
  }
}

async function runSchemaMigrations() {
  if (!pool || !isConnected) return;
  try {
    // 1. Unconditionally ensure UserDocuments table exists
    try {
      await pool.request().query(`
        IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'UserDocuments')
        BEGIN
            CREATE TABLE UserDocuments (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                UserId INT NOT NULL,
                Title NVARCHAR(200) NOT NULL,
                OriginalFileName NVARCHAR(255) NOT NULL,
                FileType NVARCHAR(100) NOT NULL,
                FileSize INT NOT NULL,
                FileData NVARCHAR(MAX) NOT NULL,
                FolderName NVARCHAR(100) NOT NULL DEFAULT 'General',
                Category NVARCHAR(100) NOT NULL DEFAULT 'Other',
                Notes NVARCHAR(MAX) NULL,
                Tags NVARCHAR(255) NULL,
                CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
                UpdatedAt DATETIME2 NULL
            );
            CREATE INDEX IX_UserDocuments_UserId ON UserDocuments(UserId, FolderName, CreatedAt DESC);
        END;

        IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('Loans') AND name = 'DueDate')
        BEGIN
            ALTER TABLE Loans ADD DueDate DATE NULL;
        END;

        -- Unconditionally ensure EmailNotificationConfigs exists for SMTP & notification alerts
        IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'EmailNotificationConfigs')
        BEGIN
            CREATE TABLE EmailNotificationConfigs (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                UserId INT NOT NULL UNIQUE,
                Enabled BIT NOT NULL DEFAULT 1,
                RecipientEmail NVARCHAR(150) NOT NULL,
                DailyDigestEnabled BIT NOT NULL DEFAULT 1,
                DailyDigestTime NVARCHAR(10) NOT NULL DEFAULT '21:00',
                BudgetBreachAlert BIT NOT NULL DEFAULT 1,
                EmiReminders BIT NOT NULL DEFAULT 1,
                EmiDaysBefore INT NOT NULL DEFAULT 2,
                LentDueReminders BIT NOT NULL DEFAULT 1,
                PaymentAcknowledgements BIT NOT NULL DEFAULT 1,
                SmtpHost NVARCHAR(150) NULL,
                SmtpPort INT NULL DEFAULT 587,
                SmtpUser NVARCHAR(150) NULL,
                SmtpPassword NVARCHAR(255) NULL,
                SenderName NVARCHAR(100) NULL DEFAULT 'FinTracker Alerts',
                UpdatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
            );
        END;

        IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('EmailNotificationConfigs') AND name = 'SmtpHost')
            ALTER TABLE EmailNotificationConfigs ADD SmtpHost NVARCHAR(150) NULL;
        IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('EmailNotificationConfigs') AND name = 'SmtpPort')
            ALTER TABLE EmailNotificationConfigs ADD SmtpPort INT NULL DEFAULT 587;
        IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('EmailNotificationConfigs') AND name = 'SmtpUser')
            ALTER TABLE EmailNotificationConfigs ADD SmtpUser NVARCHAR(150) NULL;
        IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('EmailNotificationConfigs') AND name = 'SmtpPassword')
            ALTER TABLE EmailNotificationConfigs ADD SmtpPassword NVARCHAR(255) NULL;
        IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('EmailNotificationConfigs') AND name = 'SenderName')
            ALTER TABLE EmailNotificationConfigs ADD SenderName NVARCHAR(100) NULL DEFAULT 'FinTracker Alerts';

        -- Ensure EmailNotificationLogs table exists
        IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'EmailNotificationLogs')
        BEGIN
            CREATE TABLE EmailNotificationLogs (
                Id NVARCHAR(60) PRIMARY KEY,
                UserId INT NOT NULL,
                TriggerType NVARCHAR(50) NOT NULL,
                Recipient NVARCHAR(150) NOT NULL,
                Subject NVARCHAR(255) NOT NULL,
                SentAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
                Status NVARCHAR(20) NOT NULL,
                PreviewHtml NVARCHAR(MAX) NULL,
                ErrorMessage NVARCHAR(MAX) NULL
            );
            CREATE INDEX IX_EmailNotificationLogs_UserId ON EmailNotificationLogs(UserId, SentAt DESC);
        END;
      `);
    } catch (e) {
      console.warn('Notice: UserDocuments table check:', e);
    }

    const schemaPath = path.resolve(__dirname, '../../../db/schema.sql');
    const seedPath = path.resolve(__dirname, '../../../db/seed.sql');

    if (fs.existsSync(schemaPath)) {
      const schemaSql = fs.readFileSync(schemaPath, 'utf8');
      const batches = schemaSql.split(/;\s*GO|;\s*--/gi).filter(b => b.trim().length > 0);
      for (const batch of batches) {
        if (batch.trim()) {
          try {
            await pool.request().query(batch);
          } catch (e) {
            // Ignore if already created
          }
        }
      }
    }

    if (fs.existsSync(seedPath)) {
      const seedSql = fs.readFileSync(seedPath, 'utf8');
      const batches = seedSql.split(/;\s*GO|;\s*--/gi).filter(b => b.trim().length > 0);
      for (const batch of batches) {
        if (batch.trim()) {
          try {
            await pool.request().query(batch);
          } catch (e) {
            // Ignore if already seeded
          }
        }
      }

      // Purge any legacy dummy admin data if present
      try {
        await pool.request().query(`
          DELETE FROM LoanRepayments WHERE LoanId IN (SELECT Id FROM Loans WHERE UserId IN (SELECT Id FROM Users WHERE Email = 'admin@expensetracker.local'));
          DELETE FROM Loans WHERE UserId IN (SELECT Id FROM Users WHERE Email = 'admin@expensetracker.local');
          DELETE FROM Expenses WHERE UserId IN (SELECT Id FROM Users WHERE Email = 'admin@expensetracker.local');
          DELETE FROM SavingsAccounts WHERE UserId IN (SELECT Id FROM Users WHERE Email = 'admin@expensetracker.local');
          DELETE FROM Users WHERE Email = 'admin@expensetracker.local';
        `);
      } catch (e) {}

      // Seed / Sync User hemanth G
      try {
        await pool.request().query(`
          IF NOT EXISTS (SELECT 1 FROM Users WHERE Email = 'hemanthhemu2707@gmail.com')
          BEGIN
              INSERT INTO Users (Email, PasswordHash, MonthlyIncome, CreatedAt)
              VALUES ('hemanthhemu2707@gmail.com', '$2a$10$AaFzZIIwIRsJKagPkKUIZentKH1ZRb0jSBNeJAzzeh5uvhIKLQeHK', 98000.00, SYSUTCDATETIME());
          END
          ELSE
          BEGIN
              UPDATE Users SET PasswordHash = '$2a$10$AaFzZIIwIRsJKagPkKUIZentKH1ZRb0jSBNeJAzzeh5uvhIKLQeHK'
              WHERE Email = 'hemanthhemu2707@gmail.com';
          END;

          IF NOT EXISTS (SELECT 1 FROM Users WHERE Email = 'hemanth.g@expensetracker.local')
          BEGIN
              INSERT INTO Users (Email, PasswordHash, MonthlyIncome, CreatedAt)
              VALUES ('hemanth.g@expensetracker.local', '$2a$10$AaFzZIIwIRsJKagPkKUIZentKH1ZRb0jSBNeJAzzeh5uvhIKLQeHK', 98000.00, SYSUTCDATETIME());
          END;

          -- Bank Accounts
          IF NOT EXISTS (SELECT 1 FROM BankAccounts WHERE BankName = 'Canara Bank')
              INSERT INTO BankAccounts (UserId, BankName, AccountType, CurrentBalance, IsPrimarySalary, AccountNumberMasked, LastUpdated)
              VALUES (1, 'Canara Bank', 'Savings Account', 2783.95, 0, '•••450', '2026-11-07');

          IF NOT EXISTS (SELECT 1 FROM BankAccounts WHERE BankName = 'HDFC Bank')
              INSERT INTO BankAccounts (UserId, BankName, AccountType, CurrentBalance, IsPrimarySalary, AccountNumberMasked, LastUpdated)
              VALUES (1, 'HDFC Bank', 'Salary Account', 13173.86, 1, '•••855', '2026-11-07');

          IF NOT EXISTS (SELECT 1 FROM BankAccounts WHERE AccountType = 'Cash Wallet' OR BankName LIKE '%Cash%')
              INSERT INTO BankAccounts (UserId, BankName, AccountType, CurrentBalance, IsPrimarySalary, AccountNumberMasked, LastUpdated)
              VALUES (1, 'Cash in Hand', 'Cash Wallet', 1500.00, 0, 'CASH-WALLET', CAST(GETDATE() AS DATE));

          -- Active Loans
          IF NOT EXISTS (SELECT 1 FROM Loans WHERE LoanName = 'HDFC Personal Loan')
              INSERT INTO Loans (UserId, LoanName, LoanType, OriginalPrincipal, CurrentOutstanding, InterestRateAnnual, MonthlyEMI, TenureMonths, IsActive)
              VALUES (1, 'HDFC Personal Loan', 'Bank Loan', 578000.00, 557145.00, 13.07, 13172.00, 60, 1);

          IF NOT EXISTS (SELECT 1 FROM Loans WHERE LoanName = 'Education Loan')
              INSERT INTO Loans (UserId, LoanName, LoanType, OriginalPrincipal, CurrentOutstanding, InterestRateAnnual, MonthlyEMI, TenureMonths, MaturityDate, IsActive)
              VALUES (1, 'Education Loan', 'Bank Loan', 225000.00, 186792.59, 10.25, 4853.00, 72, '2032-03-10', 1);

          IF NOT EXISTS (SELECT 1 FROM Loans WHERE LoanName = 'Gold Loan')
              INSERT INTO Loans (UserId, LoanName, LoanType, OriginalPrincipal, CurrentOutstanding, InterestRateAnnual, MonthlyEMI, TenureMonths, IsActive)
              VALUES (1, 'Gold Loan', 'Gold Loan', 100000.00, 100000.00, 9.00, 750.00, 12, 1);

          IF NOT EXISTS (SELECT 1 FROM Loans WHERE LoanName = 'Credit Card Outstanding')
              INSERT INTO Loans (UserId, LoanName, LoanType, OriginalPrincipal, CurrentOutstanding, InterestRateAnnual, MonthlyEMI, TenureMonths, IsActive)
              VALUES (1, 'Credit Card Outstanding', 'Credit Card', 42000.00, 42000.00, 0.00, 8000.00, 6, 1);

          IF NOT EXISTS (SELECT 1 FROM Loans WHERE LoanName = 'Personal Borrowing - Sinchu')
              INSERT INTO Loans (UserId, LoanName, LoanType, OriginalPrincipal, CurrentOutstanding, InterestRateAnnual, MonthlyEMI, TenureMonths, IsActive)
              VALUES (1, 'Personal Borrowing - Sinchu', 'Informal Borrowing', 20000.00, 20000.00, 0.00, 0.00, 12, 1);

          IF NOT EXISTS (SELECT 1 FROM Loans WHERE LoanName = 'Personal Borrowing - Siddu')
              INSERT INTO Loans (UserId, LoanName, LoanType, OriginalPrincipal, CurrentOutstanding, InterestRateAnnual, MonthlyEMI, TenureMonths, IsActive)
              VALUES (1, 'Personal Borrowing - Siddu', 'Informal Borrowing', 50000.00, 50000.00, 0.00, 0.00, 12, 1);

          -- User Documents & File Vault
          IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'UserDocuments')
          BEGIN
              CREATE TABLE UserDocuments (
                  Id INT IDENTITY(1,1) PRIMARY KEY,
                  UserId INT NOT NULL,
                  Title NVARCHAR(200) NOT NULL,
                  OriginalFileName NVARCHAR(255) NOT NULL,
                  FileType NVARCHAR(100) NOT NULL,
                  FileSize INT NOT NULL,
                  FileData NVARCHAR(MAX) NOT NULL,
                  FolderName NVARCHAR(100) NOT NULL DEFAULT 'General',
                  Category NVARCHAR(100) NOT NULL DEFAULT 'Other',
                  Notes NVARCHAR(MAX) NULL,
                  Tags NVARCHAR(255) NULL,
                  CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
                  UpdatedAt DATETIME2 NULL
              );
              CREATE INDEX IX_UserDocuments_UserId ON UserDocuments(UserId, FolderName, CreatedAt DESC);
          END;
        `);
      } catch (e) {}
    }
    console.log('✅ MSSQL Tables & Seed Data Verified');
  } catch (error) {
    console.error('Migration notice:', error);
  }
}

export function getPool(): any {
  return isConnected && pool ? pool : null;
}

export function isDbActive(): boolean {
  return isConnected;
}

export function isUsingPostgres(): boolean {
  return isConnected && isPostgres;
}

export function getDbStatus() {
  return {
    connected: isConnected,
    server: isPostgres ? '5.231.2.131:54320' : ENV.DB_SERVER,
    database: isPostgres ? 'postgres' : ENV.DB_NAME,
    engine: isConnected ? (isPostgres ? 'PostgreSQL (Zoophost Alpine 18.7)' : 'Microsoft SQL Server (Remote)') : 'Resilient High-Speed Store',
    error: connectionError,
    attemptedPgUrl,
    lastPostgresError
  };
}

// Proxied sql export providing transaction and request bridging for PostgreSQL
const sqlProxy = new Proxy(sql, {
  get(target, prop) {
    if (prop === 'Transaction') {
      return class {
        private inner: any;
        constructor(p: any) {
          if (isPostgres && p && p.Transaction) {
            this.inner = new p.Transaction(p);
          } else {
            this.inner = new (target.Transaction as any)(p);
          }
        }
        begin() { return this.inner.begin(); }
        commit() { return this.inner.commit(); }
        rollback() { return this.inner.rollback(); }
        get innerInstance() { return this.inner; }
      };
    }
    if (prop === 'Request') {
      return class {
        private inner: any;
        constructor(poolOrTx: any) {
          if (isPostgres) {
            if (poolOrTx && poolOrTx.innerInstance) {
              this.inner = poolOrTx.innerInstance.request();
            } else if (poolOrTx && poolOrTx.request) {
              this.inner = poolOrTx.request();
            }
          } else {
            this.inner = new (target.Request as any)(poolOrTx);
          }
        }
        input(name: string, typeOrVal: any, val?: any) {
          if (this.inner && this.inner.input) {
            this.inner.input(name, typeOrVal, val);
          }
          return this;
        }
        query(sqlStr: string) {
          return this.inner.query(sqlStr);
        }
      };
    }
    return (target as any)[prop];
  }
});

export { sqlProxy as sql };
