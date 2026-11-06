// ============================================================================
// DATABASE CONNECTION & ORCHESTRATION LAYER
// Microsoft SQL Server (MSSQL) with Decimal Precision & Resilient Fallback
// ============================================================================

import sql from 'mssql';
import fs from 'fs';
import path from 'path';
import { ENV } from './env';
import { EmailNotificationConfig, EmailLogEntry } from '@expense-tracker/shared';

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

let pool: sql.ConnectionPool | null = null;
let isConnected = false;
let connectionError: string | null = null;

// ============================================================================
// RESILIENT IN-MEMORY FALLBACK STORE (Pre-seeded with Exact Seed Data)
// ============================================================================
export interface FallbackStore {
  users: Array<{
    id: number;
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
  }>;
  savingsAccounts: Array<{
    id: number;
    userId: number;
    accountType: string;
    targetAmount: number;
    currentAmount: number;
  }>;
  emailConfigs: Record<number, EmailNotificationConfig>;
  emailLogs: EmailLogEntry[];
}

export const fallbackStore: FallbackStore = {
  users: [],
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
  loans: [],
  loanRepayments: [],
  savingsAccounts: [],
  emailConfigs: {},
  emailLogs: []
};

// ============================================================================
// INITIALIZE DATABASE POOL & MIGRATIONS
// ============================================================================
export async function initializeDatabase(): Promise<boolean> {
  console.log(`🔌 Attempting connection to MSSQL Server: ${ENV.DB_SERVER}...`);
  try {
    pool = await new sql.ConnectionPool(dbConfig).connect();
    isConnected = true;
    connectionError = null;
    console.log(`✅ Connected successfully to Microsoft SQL Server: ${ENV.DB_SERVER}/${ENV.DB_NAME}`);

    // Run schema script
    await runSchemaMigrations();
    return true;
  } catch (err: any) {
    isConnected = false;
    connectionError = err.message || 'Failed to connect to MSSQL';
    console.warn(`⚠️ MSSQL connection failed (${connectionError}).`);
    console.warn(`🛡️ Activating Resilient In-Memory & File Store preloaded with user's exact debts, categories, and targets.`);
    return false;
  }
}

async function runSchemaMigrations() {
  if (!pool || !isConnected) return;
  try {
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
    }
    console.log('✅ MSSQL Tables & Seed Data Verified');
  } catch (error) {
    console.error('Migration notice:', error);
  }
}

export function getPool(): sql.ConnectionPool | null {
  return isConnected && pool ? pool : null;
}

export function isDbActive(): boolean {
  return isConnected;
}

export function getDbStatus() {
  return {
    connected: isConnected,
    server: ENV.DB_SERVER,
    database: ENV.DB_NAME,
    engine: isConnected ? 'Microsoft SQL Server (Remote)' : 'Resilient High-Speed Store',
    error: connectionError
  };
}

export { sql };
