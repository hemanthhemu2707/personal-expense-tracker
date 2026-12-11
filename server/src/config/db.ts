// ============================================================================
// DATABASE CONNECTION & ORCHESTRATION LAYER
// Native PostgreSQL 18.7 (Zoophost Alpine) - MSSQL is strictly disabled
// ============================================================================

import sql from 'mssql';
import { ENV } from './env';
import { EmailNotificationConfig, EmailLogEntry, BankAccount, BankTransaction, UserDocument, PlannedEvent } from '@expense-tracker/shared';
import { createPostgresPool, PostgresPoolWrapper } from './postgresAdapter';

let pool: any = null;
let isConnected = false;
let isPostgres = false;
let connectionError: string | null = null;
let lastPostgresError: string | null = null;
let attemptedPgUrl: string | null = null;
let activePgHost: string = 'unknown';
let activePgDatabase: string = 'postgres';
let activePgEngine: string = 'PostgreSQL';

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
    isDebtRepayment?: boolean;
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
  plannedEvents: PlannedEvent[];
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
    { id: 12, name: 'Loan EMI', icon: '💳', type: 'Debt', isDebtRepayment: true, isActive: true },
    { id: 13, name: 'Credit Card Repayment', icon: '💳', type: 'Transfer', isDebtRepayment: true, isActive: true },
    { id: 14, name: 'Gold Loan Interest', icon: '💰', type: 'Debt', isDebtRepayment: true, isActive: true },
    { id: 15, name: 'Personal Debt Repayment', icon: '🤝', type: 'Debt', isDebtRepayment: true, isActive: true },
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
  documents: [],
  plannedEvents: []
};

// ============================================================================
// INITIALIZE DATABASE POOL (PostgreSQL Only - MSSQL is strictly disabled)
// ============================================================================
export async function initializeDatabase(): Promise<boolean> {
  const rawPgUrl = ENV.POSTGRES_URL;
  attemptedPgUrl = rawPgUrl ? rawPgUrl.replace(/:[^:@]+@/, ':***@') : null;
  try {
    const parsed = new URL(rawPgUrl);
    activePgHost = parsed.port ? `${parsed.hostname}:${parsed.port}` : parsed.hostname;
    activePgDatabase = parsed.pathname.replace(/^\//, '') || 'postgres';
  } catch {
    activePgHost = 'postgres-host';
    activePgDatabase = 'postgres';
  }
  console.log(`🔌 Connecting to PostgreSQL (${attemptedPgUrl})...`);
  try {
    const pgWrapper = await createPostgresPool(rawPgUrl);
    pool = pgWrapper;
    isConnected = true;
    isPostgres = true;
    connectionError = null;
    lastPostgresError = null;
    activePgEngine = pgWrapper.serverVersion || 'PostgreSQL';
    console.log(`✅ Connected successfully to PostgreSQL (${activePgHost}/${activePgDatabase})`);
    return true;
  } catch (pgErr: any) {
    isConnected = false;
    isPostgres = false;
    lastPostgresError = pgErr?.message || String(pgErr);
    connectionError = `PostgreSQL connection error: ${lastPostgresError}`;
    console.error(`❌ PostgreSQL connection failed: ${connectionError}. MSSQL connection is strictly disabled.`);
    return false;
  }
}

export function getPool(): any {
  return isConnected && pool ? pool : null;
}

// Auto-reconnect if pool is dead (handles Vercel cold start reconnection)
export async function getPoolSafe(): Promise<any> {
  if (isConnected && pool) return pool;
  console.warn('⚠️ Pool not connected, attempting auto-reconnect...');
  await initializeDatabase();
  return isConnected && pool ? pool : null;
}

export function isDbActive(): boolean {
  return isConnected;
}

export function isUsingPostgres(): boolean {
  return isConnected;
}

export function getDbStatus() {
  const provider = activePgHost.includes('neon.tech')
    ? 'Neon Serverless'
    : activePgHost.includes('supabase')
    ? 'Supabase'
    : 'PostgreSQL Host';
  return {
    connected: isConnected,
    server: activePgHost,
    database: activePgDatabase,
    engine: isConnected ? `${activePgEngine} (${provider})` : `PostgreSQL (Disconnected)`,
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
