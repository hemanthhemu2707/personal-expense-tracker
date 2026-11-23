export interface User {
  id: number;
  name?: string;
  email: string;
  monthlyIncome: number;
  salaryDay?: number;
  dailyBudgetMode?: 'dynamic' | 'custom';
  customDailyTarget?: number;
  targetSavings?: number;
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
  name: string;
}

export interface BankAccount {
  id: number;
  userId: number;
  bankName: string;
  accountType: 'Savings' | 'Current' | 'Salary' | 'Wallet' | 'Credit Card';
  currentBalance: number;
  accountNumberMasked?: string;
  isPrimary: boolean;
  colorHex?: string;
  iconName?: string;
}

export interface Expense {
  id: number;
  userId: number;
  amount: number;
  categoryId: number;
  paymentMethodId: number;
  bankAccountId?: number;
  bankName?: string;
  balanceAfter?: number;
  expenseDate: string; // YYYY-MM-DD
  description?: string;
  createdAt: string;
  isActive: boolean;
  categoryName?: string;
  categoryIcon?: string;
  paymentMethodName?: string;
}

export interface Loan {
  id: number;
  userId: number;
  loanName: string;
  loanType: string;
  direction?: 'BORROWED' | 'LENT';
  originalPrincipal: number;
  interestRateAnnual: number;
  tenureMonths?: number;
  currentOutstanding: number;
  monthlyEMI: number;
  dueDate?: string;
  emiDayOfMonth?: number;
  isEmiActive?: boolean;
  borrowerName?: string;
  isActive: boolean;
  totalPaidSoFar?: number;
  progressPercent?: number;
}

export interface LoanRepayment {
  id: number;
  loanId: number;
  loanName?: string;
  paymentDate: string;
  totalPaid: number;
  principalComponent: number;
  interestComponent: number;
  repaymentType: string;
}

export interface CategoryBreakdown {
  categoryId: number;
  categoryName: string;
  categoryIcon: string;
  totalSpent: number;
  transactionCount: number;
  percentage: number;
}

export interface DashboardMetrics {
  currentMonthlyIncome: number;
  totalFixedCommitments: number;
  effectiveMonthlyBudget: number;
  spentSoFarThisMonth: number;
  remainingMonthlyBudget: number;
  dailySpendingTarget: number;
  spentToday: number;
  todayBudgetStatus: 'UNDER' | 'OVER' | 'EQUAL';
  todayVariance: number;
  daysRemainingInMonth: number;
  dayOfMonth: number;
  daysInCurrentMonth: number;
  projectedEndMonthSurplus: number;
  emotionalState: 'CELEBRATORY' | 'CONTENT' | 'WARNING' | 'REGRETFUL';
  totalOutstandingDebt: number;
  totalLentReceivable?: number;
  totalMonthlyEMI: number;
  currentTotalBankBalance: number;
  netWorth: number;
  safeDailySpendRemaining: number;
  budgetRunwayDays: number;
  monthProgressPercent: number;
  budgetSpentPercent: number;
  burnRateMultiplier: number;
  healthScore?: number;
  categoryBreakdown: CategoryBreakdown[];
}

export interface DashboardPayload {
  user: User;
  metrics: DashboardMetrics;
  recentExpenses: Expense[];
  activeLoans: Loan[];
  categories: ExpenseCategory[];
  paymentMethods: PaymentMethod[];
  bankAccounts: BankAccount[];
  recentRepayments?: LoanRepayment[];
}

export interface CreateExpenseDTO {
  amount: number;
  categoryId: number;
  paymentMethodId: number;
  bankAccountId?: number;
  expenseDate: string;
  description?: string;
}

export interface RecurringSubscription {
  id: string;
  name: string;
  amount: number;
  renewalDay: number;
  category: string;
  icon?: string;
  bankAccountId?: number;
  lastPaidMonthYear?: string;
}
