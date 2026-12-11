// ============================================================================
// SHARED TYPES & INTERFACES FOR EXPENSE TRACKER & DEBT MANAGER
// ============================================================================

export interface User {
  id: number;
  name?: string;
  email: string;
  monthlyIncome: number;
  createdAt: string;
  salaryDay?: number; // Day of month salary is credited (1-31), default 1
  dailyBudgetMode?: 'dynamic' | 'custom'; // 'dynamic' auto-calculates, 'custom' uses fixed daily cap
  customDailyTarget?: number;
  targetSavings?: number;
}

export type CategoryType = 'Expense' | 'Debt' | 'Transfer';

export interface ExpenseCategory {
  id: number;
  name: string;
  icon: string;
  type: CategoryType;
  isDebtRepayment?: boolean;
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
  bankAccountId?: number;
  bankName?: string;
  balanceAfter?: number;
  expenseDate: string; // YYYY-MM-DD
  description?: string;
  createdAt: string;
  isActive: boolean;
  categoryName?: string;
  categoryIcon?: string;
  categoryType?: CategoryType;
  isDebtRepayment?: boolean;
  paymentMethodName?: string;
}

export type LoanType = string;
export type LoanDirection = 'BORROWED' | 'LENT';

export interface LoanCategory {
  id: number;
  userId?: number;
  name: string;
  icon: string;
  direction?: 'BORROWED' | 'LENT' | 'BOTH';
  isActive?: boolean;
}

export interface Loan {
  id: number;
  userId: number;
  loanName: string;
  loanType: LoanType;
  direction?: LoanDirection; // 'BORROWED' (I owe money) | 'LENT' (I gave loan to someone)
  originalPrincipal: number;
  interestRateAnnual: number;
  tenureMonths?: number;
  currentOutstanding: number;
  monthlyEMI: number;
  startDate?: string;
  maturityDate?: string;
  dueDate?: string; // Due date for recovery (for lent loans) or next EMI date
  emiDayOfMonth?: number; // Day of the month EMI is debited (1-31)
  isEmiActive?: boolean; // Whether active in monthly fixed budget commitments
  borrowerName?: string; // For lent loans: name of person who borrowed
  isActive: boolean;
  
  // Computed fields
  totalPaidSoFar?: number;
  progressPercent?: number;
  isOverdue?: boolean;
  daysUntilDue?: number;
  lastRepaymentDate?: string;
  paidThisCycleAmount?: number;
  isPaidForCurrentCycle?: boolean;
  daysUntilNextEmi?: number;
}

export interface ErpCategoryForecastItem {
  categoryName: string;
  categoryIcon: string;
  currentStageSpend: number;
  lastCycleStageSpend: number;
  lastCycleFullSpend: number;
  last3CyclesAvg?: number;
  cycleSeries?: number[];
  cycleTrend?: 'UP' | 'DOWN' | 'FLAT';
  seasonMultiplier: number;
  seasonalForecast: number;
  budgetTarget: number;
  suggestedCapPerDay: number;
  pctVsLastStage: number;
  status: 'OVER_PACE' | 'WATCH' | 'ON_TRACK';
}

export interface PlannedEvent {
  id: number;
  userId: number;
  title: string;
  eventDate: string; // 'YYYY-MM-DD'
  estimatedAmount: number;
  categoryName: string;
  notes?: string;
  isCompleted: boolean;
  createdAt?: string;
}

export interface CreatePlannedEventDTO {
  title: string;
  eventDate: string;
  estimatedAmount: number;
  categoryName?: string;
  notes?: string;
}

export interface ErpStageBucketSummary {
  stageNumber: 1 | 2 | 3 | 4;
  label: string;
  rangeLabel: string;
  currentSpend: number;
  lastCycleSpend: number;
  isCurrent: boolean;
}

export interface ErpStageSnapshot {
  stageNumber: 1 | 2 | 3 | 4;
  stageLabel: string;
  cycleStartStr: string;
  cycleEndStr: string;
  dayInCycle: number;
  totalCycleDays: number;
  remainingDays: number;
  currentCycleSalaryReceived: number;
  currentCycleLoansPaid: number;
  currentCycleOtherSpend: number;
  lastCycleSameStageSpend: number;
  lastCycleFullOtherSpend: number;
  paceDiffAmount: number;
  paceDiffPct: number;
  projectedCycleEndOther: number;
  projectedCycleSaved: number;
  plannedEventsInCycleTotal?: number;
  plannedEventsUpcomingTotal?: number;
  plannedEventsCount?: number;
  recommendedCycleCapAdjust?: number;
  seasonalContext: {
    seasonKey: string;
    title: string;
    advisory: string;
    expectedBumpPct: number;
  };
  topDriver: ErpCategoryForecastItem | null;
  categoryForecasts: ErpCategoryForecastItem[];
  stagesSummary: ErpStageBucketSummary[];
}

export interface CashflowTraceDayRow {
  date: string;
  salaryInflow: number;
  salaryNote: string;
  loansPaid: number;
  loanNote: string;
  otherExpenses: number;
  topCategory: string;
  topCategoryIcon: string;
  topItemDesc: string;
  topItemAmount: number;
  dayNetSaved: number;
  cumulativeSaved: number;
  itemsCount: number;
}

export interface CashflowCategoryRank {
  categoryName: string;
  categoryIcon: string;
  totalAmount: number;
  sharePct: number;
  count: number;
  topItemDesc: string;
  topItemAmount: number;
}

export interface CashflowTraceReport {
  fromDate: string;
  toDate: string;
  totalSalaryInflow: number;
  loggedBankCreditInflow: number;
  expectedSalaryFallback: number;
  usedSalaryFallback: boolean;
  totalLoansPaid: number;
  totalOtherExpenses: number;
  totalSpentAll: number;
  netSaved: number;
  savingsRatePct: number;
  otherCategoryBreakdown: CashflowCategoryRank[];
  dailyRows: CashflowTraceDayRow[];
}

export type RepaymentType = 'Monthly EMI' | 'Prepayment' | 'Lump Sum' | 'Interest Only' | 'Payment Received';

export interface LoanRepayment {
  id: number;
  loanId: number;
  loanName?: string;
  loanType?: string;
  direction?: 'BORROWED' | 'LENT';
  paymentDate: string;
  totalPaid: number;
  principalComponent: number;
  interestComponent: number;
  repaymentType: RepaymentType;
  isAcknowledged?: boolean;
  acknowledgedAt?: string;
  receiptNumber?: string;
  notes?: string;
  depositedBankAccountId?: number;
  bankName?: string;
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

export interface BankAccount {
  id: number;
  userId: number;
  bankName: string;
  accountType: string;
  currentBalance: number;
  isPrimarySalary: boolean;
  accountNumberMasked?: string;
  lastUpdated?: string;
}

export interface BankTransaction {
  id: number;
  userId: number;
  bankAccountId?: number;
  transactionType: 'CREDIT' | 'DEBIT';
  amount: number;
  sourceOrRecipient: string;
  category: string;
  transactionDate: string;
  notes?: string;
  balanceAfter?: number;
  createdAt?: string;
}

export interface CreditBankDTO {
  bankAccountId: number;
  amount: number;
  sourceOrRecipient: string;
  category: string;
  transactionDate?: string;
  notes?: string;
}

export interface TransferBankDTO {
  fromAccountId: number;
  toAccountId: number;
  amount: number;
  transferDate?: string;
  notes?: string;
}

export interface ReconcileBankDTO {
  bankAccountId: number;
  targetBalance: number;
  reason?: string;
  reconcileDate?: string;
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

export interface SalaryCycleInfo {
  cycleStartStr: string;
  cycleEndStr: string;
  nextSalaryDateStr: string;
  remainingDaysToSalary: number;
  totalDaysInCycle: number;
}

export interface WeeklyCycleBucket {
  weekNumber: number;
  label: string;
  startDateStr: string;
  endDateStr: string;
  daysCount: number;
  targetAmount: number;
  spentAmount: number;
  remainingAmount: number;
  maxCanSpend: number;
  status: 'UNDER' | 'OVER' | 'UPCOMING' | 'CURRENT';
}

export interface FutureMonthForecast {
  monthIndex: number;
  monthKey: string;
  monthLabel: string;
  projectedInflow: number;
  fixedCommitments: number;
  variableBudget: number;
  targetSavings: number;
  projectedSurplus: number;
  projectedCumulativeSurplus: number;
  projectedClosingLiquidCash: number;
}

export interface TargetMetrics {
  monthlyIncome: number;
  totalDebtOutstanding: number;
  totalLentOutstanding: number; // Money given/lent to others
  fixedMonthlyCommitments: number; // Sum of active EMIs
  targetSavings: number;
  safeVariablePool: number; // Income - EMIs - Savings
  monthlyTarget: number;
  weeklyTarget: number; // 7 * dailyTarget (e.g. 700 * 7 = 4,900)
  dailyTarget: number; // Remaining Monthly / Remaining Days to Salary, or customDailyTarget
  dailyBudgetMode: 'dynamic' | 'custom';
  customDailyTarget: number;
  salaryDay: number;
  salaryCycle: SalaryCycleInfo;
  
  spentToday: number;
  spentThisWeek: number;
  spentThisMonth: number; // In current salary cycle (variable expenses only)
  debtRepaymentToday?: number;
  debtRepaymentThisMonth?: number; // Logged under Loan/Debt Repayment categories in current salary cycle
  totalLiquidCash?: number; // Sum of current liquid bank balances
  
  remainingToday: number;
  remainingThisWeek: number;
  remainingThisMonth: number;

  dailySalaryRunway: number; // e.g. 3635 / 9 = 403.89
  liquidDailyRunway: number; // e.g. liquidCash / 9
  weeklyTargetFixed: number; // 7 * dailyTarget (e.g. 4,900)
  maxCanSpendThisWeek: number; // Math.max(0, weeklyTarget - spentThisWeek)
  weeklyCycleBuckets: WeeklyCycleBucket[];
  futureMonthForecast: FutureMonthForecast[];
  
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
  allExpenses?: Expense[];
  categories: ExpenseCategory[];
  paymentMethods: PaymentMethod[];
  loans: Loan[];
  loanCategories?: LoanCategory[];
  bankAccounts?: BankAccount[];
  bankTransactions?: BankTransaction[];
  loanRepayments?: LoanRepayment[];
  plannedEvents?: PlannedEvent[];
  erpForecast?: ErpStageSnapshot;
  dailySpendingHistory: DailySpendingPoint[];
  categoryDistribution: CategoryDistribution[];
  debtRepaymentDistribution?: CategoryDistribution[];
}

export interface CreateExpenseDTO {
  amount: number;
  categoryId: number;
  paymentMethodId: number;
  bankAccountId?: number;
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
  bankAccountId?: number;
  isAcknowledged?: boolean;
  acknowledgedAt?: string;
  receiptNumber?: string;
  notes?: string;
}

export interface CreateLoanDTO {
  loanName: string;
  loanType?: LoanType;
  direction?: 'BORROWED' | 'LENT';
  originalPrincipal: number;
  interestRateAnnual?: number;
  tenureMonths?: number;
  currentOutstanding?: number;
  monthlyEMI?: number;
  startDate?: string;
  maturityDate?: string;
  dueDate?: string;
  emiDayOfMonth?: number;
  isEmiActive?: boolean;
  borrowerName?: string;
  bankAccountId?: number;
  deductFromAccount?: boolean;
}

export interface AdjustLoanBalanceDTO {
  currentOutstanding: number;
  monthlyEMI?: number;
  interestRateAnnual?: number;
}

export interface UpdateBudgetConfigDTO {
  monthlyIncome?: number;
  salaryDay?: number;
  dailyBudgetMode?: 'dynamic' | 'custom';
  customDailyTarget?: number;
  targetSavings?: number;
}

export interface UpdateEmiCommitmentDTO {
  loanId: number;
  monthlyEMI: number;
  emiDayOfMonth?: number;
  isEmiActive?: boolean;
}

export interface AcknowledgeReceivedPaymentDTO {
  loanId: number;
  amount: number;
  paymentDate?: string;
  receiptNumber?: string;
  notes?: string;
}

export type EmailTriggerType =
  | 'DAILY_DIGEST'
  | 'BUDGET_BREACH'
  | 'EMI_REMINDER'
  | 'LENT_REPAYMENT_DUE'
  | 'PAYMENT_ACKNOWLEDGEMENT';

export interface EmailNotificationConfig {
  enabled: boolean;
  recipientEmail: string;
  dailyDigestEnabled: boolean;
  dailyDigestTime: string; // e.g. "21:00"
  budgetBreachAlert: boolean;
  emiReminders: boolean;
  emiDaysBefore: number;
  lentDueReminders: boolean;
  paymentAcknowledgements: boolean;
  
  // Custom SMTP (optional)
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  smtpPassword?: string;
  senderName?: string;
}

export interface EmailLogEntry {
  id: string;
  userId: number;
  triggerType: EmailTriggerType;
  recipient: string;
  subject: string;
  sentAt: string;
  status: 'SENT' | 'SIMULATED' | 'FAILED';
  previewHtml?: string;
  errorMessage?: string;
}

export interface SendTestEmailDTO {
  triggerType: EmailTriggerType;
  targetEmail?: string;
}

// ============================================================================
// MY DOCUMENTS & SECURE FILE VAULT TYPES
// ============================================================================

export interface UserDocument {
  id: number;
  userId: number;
  title: string;
  originalFileName: string;
  fileType: string; // e.g. 'application/pdf', 'image/png', 'image/jpeg', 'image/webp'
  fileSize: number; // in bytes
  fileData?: string; // Base64 Data URL (omitted in compact list queries for high speed)
  blobUrl?: string; // Private Vercel Blob URL when stored in object storage
  storageProvider?: 'vercel-blob' | 'database';
  folderName: string; // e.g. 'General', 'Bills & Invoices', 'Salary & Tax', 'ID Proofs', 'Bank & Loans'
  category: string; // e.g. 'Invoice', 'Receipt', 'Salary Slip', 'Tax Document', 'ID Card', 'Bank Statement', 'Other'
  notes?: string;
  tags?: string[];
  createdAt: string;
  updatedAt?: string;
}

export interface CreateDocumentDTO {
  title: string;
  originalFileName: string;
  fileType: string;
  fileSize: number;
  fileData: string; // Base64 Data URL
  folderName?: string;
  category?: string;
  notes?: string;
  tags?: string[];
}

export interface UpdateDocumentDTO {
  title?: string;
  folderName?: string;
  category?: string;
  notes?: string;
  tags?: string[];
  fileData?: string;
  originalFileName?: string;
  fileType?: string;
  fileSize?: number;
}

export interface DocumentFolderSummary {
  folderName: string;
  documentCount: number;
  totalSizeBytes: number;
}
