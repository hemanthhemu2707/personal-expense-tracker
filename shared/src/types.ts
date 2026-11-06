// ============================================================================
// SHARED TYPES & INTERFACES FOR EXPENSE TRACKER & DEBT MANAGER
// ============================================================================

export interface User {
  id: number;
  email: string;
  monthlyIncome: number;
  createdAt: string;
}

export type CategoryType = 'Expense' | 'Debt' | 'Transfer';

export interface ExpenseCategory {
  id: number;
  name: string;
  icon: string;
  type: CategoryType;
  isActive: boolean;
}

export interface PaymentMethod {
  id: number;
  name: string; // 'UPI' | 'Cash' | 'Credit Card' | 'Debit Card' | 'Net Banking'
}

export interface Expense {
  id: number;
  userId: number;
  amount: number;
  categoryId: number;
  paymentMethodId: number;
  expenseDate: string; // YYYY-MM-DD
  description?: string;
  createdAt: string;
  isActive: boolean;
  categoryName?: string;
  categoryIcon?: string;
  paymentMethodName?: string;
}

export type LoanType = 'Bank Loan' | 'Credit Card' | 'Gold Loan' | 'Informal Borrowing';

export interface Loan {
  id: number;
  userId: number;
  loanName: string;
  loanType: LoanType;
  originalPrincipal: number;
  interestRateAnnual: number;
  tenureMonths?: number;
  currentOutstanding: number;
  monthlyEMI: number;
  startDate?: string;
  maturityDate?: string;
  isActive: boolean;
  // Computed fields
  totalPaidSoFar?: number;
  progressPercent?: number;
}

export type RepaymentType = 'Monthly EMI' | 'Prepayment' | 'Lump Sum' | 'Interest Only';

export interface LoanRepayment {
  id: number;
  loanId: number;
  paymentDate: string;
  totalPaid: number;
  principalComponent: number;
  interestComponent: number;
  repaymentType: RepaymentType;
}

export interface MonthlyBudget {
  id: number;
  userId: number;
  monthYear: string; // 'YYYY-MM'
  categoryId: number;
  allocatedLimit: number;
}

export interface SavingsAccount {
  id: number;
  userId: number;
  accountType: string;
  targetAmount: number;
  currentAmount: number;
}

export type VibeLevel = 'UNDER_TARGET' | 'NEAR_LIMIT' | 'BREACHED';

export interface VibeMessage {
  level: VibeLevel;
  title: string;
  subtitle: string;
  icon: string;
  badgeClass: string;
  bgGradient: string;
  borderClass: string;
}

export interface TargetMetrics {
  monthlyIncome: number;
  totalDebtOutstanding: number;
  fixedMonthlyCommitments: number; // Sum of active EMIs
  targetSavings: number;
  safeVariablePool: number; // Income - EMIs - Savings
  monthlyTarget: number;
  weeklyTarget: number; // Monthly / 4
  dailyTarget: number; // Remaining Monthly / Remaining Days
  
  spentToday: number;
  spentThisWeek: number;
  spentThisMonth: number;
  
  remainingToday: number;
  remainingThisWeek: number;
  remainingThisMonth: number;
  
  dailyBurnRatio: number; // spentToday / dailyTarget
  daysInMonth: number;
  remainingDaysInMonth: number;
  
  vibe: VibeMessage;
}

export interface AmortizationScheduleEntry {
  installmentNumber: number;
  paymentDate: string;
  beginningBalance: number;
  emi: number;
  principalComponent: number;
  interestComponent: number;
  endingBalance: number;
}

export interface AmortizationCalculationResult {
  monthlyEMI: number;
  totalInterest: number;
  totalPayment: number;
  estimatedMaturityDate: string;
  monthsRemaining: number;
  schedule: AmortizationScheduleEntry[];
}

export interface DailySpendingPoint {
  date: string; // 'YYYY-MM-DD'
  displayDate: string; // '06 Nov'
  amount: number;
  targetBenchmark: number;
  isOverLimit: boolean;
}

export interface CategoryDistribution {
  categoryId: number;
  categoryName: string;
  categoryIcon: string;
  totalAmount: number;
  percentage: number;
  color: string;
}

export interface DashboardPayload {
  user: User;
  metrics: TargetMetrics;
  recentExpenses: Expense[];
  categories: ExpenseCategory[];
  paymentMethods: PaymentMethod[];
  loans: Loan[];
  dailySpendingHistory: DailySpendingPoint[];
  categoryDistribution: CategoryDistribution[];
}

export interface CreateExpenseDTO {
  amount: number;
  categoryId: number;
  paymentMethodId: number;
  expenseDate: string;
  description?: string;
}

export interface LogLoanRepaymentDTO {
  loanId: number;
  paymentDate: string;
  totalPaid: number;
  principalComponent?: number;
  interestComponent?: number;
  repaymentType: RepaymentType;
}

export interface AdjustLoanBalanceDTO {
  currentOutstanding: number;
  monthlyEMI?: number;
  interestRateAnnual?: number;
}
