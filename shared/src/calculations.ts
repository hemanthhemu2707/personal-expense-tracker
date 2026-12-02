// ============================================================================
// FINANCIAL CALCULATION ENGINE & AMORTIZATION UTILITIES
// Strict Financial Precision & Reducing-Balance Calculations
// ============================================================================

import {
  Loan,
  LoanRepayment,
  Expense,
  TargetMetrics,
  SalaryCycleInfo,
  VibeMessage,
  VibeLevel,
  AmortizationScheduleEntry,
  AmortizationCalculationResult,
  DailySpendingPoint,
  CategoryDistribution,
  WeeklyCycleBucket,
  FutureMonthForecast
} from './types';
import { formatINR } from './currency';

/**
 * Determines whether an expense (or category) belongs to a Loan / Debt Repayment classification.
 * Debt repayments deduct from bank accounts and appear in Debt/Summary graphs,
 * but are strictly excluded from Daily Spend Split & Variable Burn velocity.
 */
export function isDebtRepaymentExpense(item: {
  isDebtRepayment?: boolean | number | null;
  categoryType?: string | null;
  type?: string | null;
  categoryName?: string | null;
  name?: string | null;
}): boolean {
  if (item.isDebtRepayment !== undefined && item.isDebtRepayment !== null) {
    return Boolean(item.isDebtRepayment);
  }
  const cType = (item.categoryType || item.type || '').toLowerCase();
  if (cType === 'debt') return true;
  const cName = (item.categoryName || item.name || '').toLowerCase();
  return (
    cName.includes('credit card repayment') ||
    cName.includes('loan emi') ||
    cName.includes('gold loan interest') ||
    cName.includes('personal debt repayment')
  );
}

/**
 * Calculates Current Salary Cycle & Remaining Days to Next Salary
 */
export function getSalaryCycle(currentDate: Date = new Date(), salaryDay: number = 1): SalaryCycleInfo {
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth();
  const currentDay = currentDate.getDate();

  const safeSalaryDay = Math.min(Math.max(1, salaryDay || 1), 28);

  let cycleStart: Date;
  let cycleEnd: Date;
  let nextSalaryDate: Date;

  if (currentDay >= safeSalaryDay) {
    cycleStart = new Date(currentYear, currentMonth, safeSalaryDay);
    nextSalaryDate = new Date(currentYear, currentMonth + 1, safeSalaryDay);
    cycleEnd = new Date(currentYear, currentMonth + 1, safeSalaryDay - 1);
  } else {
    cycleStart = new Date(currentYear, currentMonth - 1, safeSalaryDay);
    nextSalaryDate = new Date(currentYear, currentMonth, safeSalaryDay);
    cycleEnd = new Date(currentYear, currentMonth, safeSalaryDay - 1);
  }

  const msPerDay = 1000 * 60 * 60 * 24;
  const todayMidnight = new Date(currentYear, currentMonth, currentDay);
  const remainingDaysToSalary = Math.max(1, Math.round((nextSalaryDate.getTime() - todayMidnight.getTime()) / msPerDay));
  const totalDaysInCycle = Math.max(1, Math.round((nextSalaryDate.getTime() - cycleStart.getTime()) / msPerDay));

  const formatYMD = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  return {
    cycleStartStr: formatYMD(cycleStart),
    cycleEndStr: formatYMD(cycleEnd),
    nextSalaryDateStr: formatYMD(nextSalaryDate),
    remainingDaysToSalary,
    totalDaysInCycle
  };
}

/**
 * Calculates Reducing-Balance Amortization Schedule
 * Formulas:
 *   Monthly Rate r = AnnualRate / (12 * 100)
 *   EMI = [P * r * (1 + r)^n] / [(1 + r)^n - 1]
 *   Interest Per Month = CurrentBalance * r
 *   Principal Component = MonthlyEMI - Interest Per Month
 */
export function calculateAmortizationSchedule(
  principal: number,
  interestRateAnnual: number,
  tenureMonths: number,
  existingEMI?: number,
  startDateStr?: string
): AmortizationCalculationResult {
  const p = Math.max(0, principal);
  const n = Math.max(1, tenureMonths || 12);
  const annualRate = Math.max(0, interestRateAnnual);
  const r = annualRate / (12 * 100);

  let calculatedEMI = existingEMI && existingEMI > 0 ? existingEMI : 0;

  if (calculatedEMI <= 0) {
    if (annualRate === 0 || r === 0) {
      calculatedEMI = Math.round((p / n) * 100) / 100;
    } else {
      const pow = Math.pow(1 + r, n);
      calculatedEMI = Math.round(((p * r * pow) / (pow - 1)) * 100) / 100;
    }
  }

  let balance = p;
  let totalInterest = 0;
  let totalPayment = 0;
  const schedule: AmortizationScheduleEntry[] = [];

  const startDate = startDateStr ? new Date(startDateStr) : new Date();

  for (let i = 1; i <= n && balance > 0.01; i++) {
    const interest = r > 0 ? Math.round(balance * r * 100) / 100 : 0;
    let principalPaid = Math.round((calculatedEMI - interest) * 100) / 100;

    if (principalPaid > balance || i === n) {
      principalPaid = balance;
    }
    if (principalPaid < 0) {
      principalPaid = 0;
    }

    const emiThisMonth = Math.round((principalPaid + interest) * 100) / 100;
    const ending = Math.max(0, Math.round((balance - principalPaid) * 100) / 100);

    const paymentDate = new Date(startDate);
    paymentDate.setMonth(paymentDate.getMonth() + i);

    schedule.push({
      installmentNumber: i,
      paymentDate: paymentDate.toISOString().split('T')[0],
      beginningBalance: balance,
      emi: emiThisMonth,
      principalComponent: principalPaid,
      interestComponent: interest,
      endingBalance: ending
    });

    totalInterest += interest;
    totalPayment += emiThisMonth;
    balance = ending;
  }

  const maturityDate = schedule.length > 0 ? schedule[schedule.length - 1].paymentDate : '';

  return {
    monthlyEMI: calculatedEMI,
    totalInterest: Math.round(totalInterest * 100) / 100,
    totalPayment: Math.round(totalPayment * 100) / 100,
    estimatedMaturityDate: maturityDate,
    monthsRemaining: schedule.length,
    schedule
  };
}

/**
 * Generate Structured Weekly Buckets for Salary Cycle
 */
export function generateWeeklyCycleBuckets(
  salaryCycle: SalaryCycleInfo,
  dailyTarget: number,
  variableExpenses: Expense[],
  currentDate: Date
): WeeklyCycleBucket[] {
  const buckets: WeeklyCycleBucket[] = [];
  const start = new Date(salaryCycle.cycleStartStr);
  const end = new Date(salaryCycle.cycleEndStr);
  const curYMD = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(currentDate.getDate()).padStart(2, '0')}`;

  let currentStart = new Date(start);
  let weekNum = 1;

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const formatShort = (d: Date) => `${d.getDate()} ${monthNames[d.getMonth()]}`;
  const formatYMD = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  while (currentStart <= end) {
    const bucketStart = new Date(currentStart);
    const bucketEnd = new Date(currentStart);
    bucketEnd.setDate(bucketEnd.getDate() + 6);
    if (bucketEnd > end) {
      bucketEnd.setTime(end.getTime());
    }

    const startStr = formatYMD(bucketStart);
    const endStr = formatYMD(bucketEnd);
    const daysCount = Math.max(1, Math.round((bucketEnd.getTime() - bucketStart.getTime()) / 86400000) + 1);

    const targetAmount = Math.round(daysCount * dailyTarget * 100) / 100;
    const spentAmount = variableExpenses
      .filter(e => e.expenseDate >= startStr && e.expenseDate <= endStr)
      .reduce((sum, e) => sum + Number(e.amount), 0);
    const roundedSpent = Math.round(spentAmount * 100) / 100;
    const remainingAmount = Math.round((targetAmount - roundedSpent) * 100) / 100;
    const maxCanSpend = Math.max(0, remainingAmount);

    let status: 'UNDER' | 'OVER' | 'UPCOMING' | 'CURRENT';
    if (curYMD < startStr) {
      status = 'UPCOMING';
    } else if (curYMD >= startStr && curYMD <= endStr) {
      status = 'CURRENT';
    } else {
      status = roundedSpent <= targetAmount ? 'UNDER' : 'OVER';
    }

    buckets.push({
      weekNumber: weekNum,
      label: `Week ${weekNum} (${formatShort(bucketStart)} - ${formatShort(bucketEnd)})`,
      startDateStr: startStr,
      endDateStr: endStr,
      daysCount,
      targetAmount,
      spentAmount: roundedSpent,
      remainingAmount,
      maxCanSpend,
      status
    });

    currentStart.setDate(currentStart.getDate() + 7);
    weekNum++;
  }

  return buckets;
}

/**
 * Generate Multi-Month Rolling Financial Forecast
 */
export function generateFutureMonthForecast(
  monthlyIncome: number,
  loans: Loan[],
  dailyTarget: number,
  targetSavings: number,
  totalLiquidCash: number,
  currentDate: Date,
  monthsCount: number = 6
): FutureMonthForecast[] {
  const forecasts: FutureMonthForecast[] = [];
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  let cumulativeSurplus = 0;

  for (let i = 1; i <= monthsCount; i++) {
    const d = new Date(currentDate.getFullYear(), currentDate.getMonth() + i, 1);
    const y = d.getFullYear();
    const m = d.getMonth();
    const monthKey = `${y}-${String(m + 1).padStart(2, '0')}`;
    const monthLabel = `${monthNames[m]} ${y}`;
    const daysInMonth = new Date(y, m + 1, 0).getDate();

    const fixedCommitments = loans
      .filter(l => l.isActive && l.direction !== 'LENT' && l.isEmiActive !== false && Number(l.currentOutstanding || 0) > 0)
      .reduce((sum, l) => sum + Number(l.monthlyEMI || 0), 0);

    const variableBudget = Math.round((dailyTarget > 0 ? dailyTarget : 700) * daysInMonth * 100) / 100;
    const projectedSurplus = Math.round((monthlyIncome - fixedCommitments - variableBudget - targetSavings) * 100) / 100;
    cumulativeSurplus = Math.round((cumulativeSurplus + projectedSurplus) * 100) / 100;
    const projectedClosingLiquidCash = Math.round((totalLiquidCash + cumulativeSurplus) * 100) / 100;

    forecasts.push({
      monthIndex: i,
      monthKey,
      monthLabel,
      projectedInflow: monthlyIncome,
      fixedCommitments,
      variableBudget,
      targetSavings,
      projectedSurplus,
      projectedCumulativeSurplus: cumulativeSurplus,
      projectedClosingLiquidCash
    });
  }

  return forecasts;
}

/**
 * Dynamic Budget Target Engine with Motivational & Regret Emotional Feedback
 * Supports configurable Salary Day cycle & Custom Daily Cap
 */
export function calculateTargetEngine(
  monthlyIncome: number,
  loans: Loan[],
  expenses: Expense[],
  targetSavings: number = 0,
  currentDate: Date = new Date(),
  salaryDay: number = 1,
  dailyBudgetMode: 'dynamic' | 'custom' = 'dynamic',
  customDailyTarget: number = 0,
  totalLiquidCash: number = 0
): TargetMetrics {
  // Compute salary cycle
  const salaryCycle = getSalaryCycle(currentDate, salaryDay);

  // 1. Fixed Monthly Commitments: Sum of active loan EMIs (excluding LENT, closed loans, and paused EMIs)
  const fixedMonthlyCommitments = loans
    .filter(l => l.isActive && l.direction !== 'LENT' && l.isEmiActive !== false && Number(l.currentOutstanding || 0) > 0)
    .reduce((sum, loan) => sum + Number(loan.monthlyEMI || 0), 0);

  // Total Debt Outstanding (I owe)
  const totalDebtOutstanding = loans
    .filter(l => l.isActive && l.direction !== 'LENT')
    .reduce((sum, loan) => sum + Number(loan.currentOutstanding || 0), 0);

  // Total Lent Outstanding (Money given to others)
  const totalLentOutstanding = loans
    .filter(l => l.isActive && l.direction === 'LENT')
    .reduce((sum, loan) => sum + Number(loan.currentOutstanding || 0), 0);

  // 2. Safe Variable Pool = Income - Fixed Commitments - Target Savings
  const safeVariablePool = Math.max(0, monthlyIncome - fixedMonthlyCommitments - targetSavings);

  // 3. Targets
  const monthlyTarget = safeVariablePool;

  // Days in Month calculations
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const currentDay = currentDate.getDate();
  const remainingDaysInMonth = Math.max(1, daysInMonth - currentDay + 1);

  // Current Month String: YYYY-MM
  const currentMonthStr = `${year}-${String(month + 1).padStart(2, '0')}`;
  const currentDayStr = `${currentMonthStr}-${String(currentDay).padStart(2, '0')}`;

  // Current Week Bounds (Monday - Sunday)
  const dayOfWeek = (currentDate.getDay() + 6) % 7; // 0 = Mon, 6 = Sun
  const weekStart = new Date(currentDate);
  weekStart.setDate(currentDate.getDate() - dayOfWeek);
  const weekStartStr = weekStart.toISOString().split('T')[0];

  // Exclude Loan / Debt Repayments & Credit Card Repayments from variable daily expenses & daily split!
  const variableExpenses = expenses.filter(e => e.isActive && !isDebtRepaymentExpense(e));
  const debtRepaymentExpenses = expenses.filter(e => e.isActive && isDebtRepaymentExpense(e));

  const debtRepaymentThisMonth = debtRepaymentExpenses
    .filter(e => e.expenseDate >= salaryCycle.cycleStartStr && e.expenseDate <= salaryCycle.cycleEndStr)
    .reduce((sum, e) => sum + Number(e.amount), 0);

  const debtRepaymentToday = debtRepaymentExpenses
    .filter(e => e.expenseDate === currentDayStr)
    .reduce((sum, e) => sum + Number(e.amount), 0);

  // Calculate Spends in current salary cycle!
  const spentThisMonth = variableExpenses
    .filter(e => e.expenseDate >= salaryCycle.cycleStartStr && e.expenseDate <= salaryCycle.cycleEndStr)
    .reduce((sum, e) => sum + Number(e.amount), 0);

  const spentToday = variableExpenses
    .filter(e => e.expenseDate === currentDayStr)
    .reduce((sum, e) => sum + Number(e.amount), 0);

  const spentThisWeek = variableExpenses
    .filter(e => e.expenseDate >= weekStartStr && e.expenseDate <= salaryCycle.cycleEndStr)
    .reduce((sum, e) => sum + Number(e.amount), 0);

  // Remaining Targets
  const remainingThisMonth = Math.round((monthlyTarget - spentThisMonth) * 100) / 100;

  // Daily Target: either custom cap or dynamic remaining / days to next salary
  let dailyTarget = 0;
  if (dailyBudgetMode === 'custom' && customDailyTarget > 0) {
    dailyTarget = customDailyTarget;
  } else {
    dailyTarget = remainingThisMonth > 0 
      ? Math.max(0, Math.round((remainingThisMonth / salaryCycle.remainingDaysToSalary) * 100) / 100)
      : 0;
  }

  const effectiveDaily = dailyTarget > 0 ? dailyTarget : (customDailyTarget > 0 ? customDailyTarget : 700);
  // User Requirement: "targeted was 700*7 so how much i spent"
  const weeklyTarget = Math.round(effectiveDaily * 7 * 100) / 100;
  const weeklyTargetFixed = weeklyTarget;
  const remainingThisWeek = Math.round((weeklyTarget - spentThisWeek) * 100) / 100;
  const maxCanSpendThisWeek = Math.max(0, remainingThisWeek);

  // User Requirement: Runway must be divided based on net balance remaining across liquid bank accounts,
  // NOT theoretical safe pool budget (e.g. Net Balance ₹2,527 / 3 days = ₹842/day, NOT ₹22,014 / 3 = ₹7,338/day)
  const remainingDaysToSalary = Math.max(1, salaryCycle.remainingDaysToSalary);
  const liquidDailyRunway = Math.max(0, Math.round(((totalLiquidCash || 0) / remainingDaysToSalary) * 100) / 100);
  const dailySalaryRunway = (totalLiquidCash !== undefined && totalLiquidCash !== null && totalLiquidCash > 0)
    ? liquidDailyRunway
    : Math.max(0, Math.round((remainingThisMonth / remainingDaysToSalary) * 100) / 100);

  const remainingToday = Math.round((dailyTarget - spentToday) * 100) / 100;
  const dailyBurnRatio = dailyTarget > 0 ? spentToday / dailyTarget : (spentToday > 0 ? 2.0 : 0);

  const weeklyCycleBuckets = generateWeeklyCycleBuckets(salaryCycle, effectiveDaily, variableExpenses, currentDate);
  const futureMonthForecast = generateFutureMonthForecast(monthlyIncome, loans, effectiveDaily, targetSavings, totalLiquidCash || 0, currentDate, 6);

  // 4. Emotional Vibe Feedback Logic
  const vibe = computeVibeFeedback(
    spentToday,
    dailyTarget,
    dailyBurnRatio,
    remainingToday,
    salaryCycle.remainingDaysToSalary,
    remainingThisMonth,
    totalDebtOutstanding
  );

  return {
    monthlyIncome,
    totalDebtOutstanding,
    totalLentOutstanding,
    fixedMonthlyCommitments,
    targetSavings,
    safeVariablePool,
    monthlyTarget,
    weeklyTarget,
    dailyTarget,
    dailyBudgetMode,
    customDailyTarget,
    salaryDay,
    salaryCycle,
    spentToday,
    spentThisWeek,
    spentThisMonth,
    debtRepaymentToday: Math.round(debtRepaymentToday * 100) / 100,
    debtRepaymentThisMonth: Math.round(debtRepaymentThisMonth * 100) / 100,
    remainingToday,
    remainingThisWeek,
    remainingThisMonth,
    dailySalaryRunway,
    liquidDailyRunway,
    weeklyTargetFixed,
    maxCanSpendThisWeek,
    weeklyCycleBuckets,
    futureMonthForecast,
    dailyBurnRatio,
    daysInMonth,
    remainingDaysInMonth,
    vibe
  };
}

/**
 * Generate Gamified Emotional Feedback State
 */
function computeVibeFeedback(
  spentToday: number,
  dailyTarget: number,
  burnRatio: number,
  remainingToday: number,
  remainingDaysInMonth: number,
  remainingThisMonth: number,
  totalDebtOutstanding: number
): VibeMessage {
  // Scenario 1: Breached / Over Budget
  if (spentToday > dailyTarget || remainingToday < 0) {
    const overAmount = Math.abs(remainingToday);
    const squeezedTomorrow = Math.max(0, Math.round(((remainingThisMonth) / Math.max(1, remainingDaysInMonth - 1)) * 100) / 100);

    let subtitle = `🛑 Target Blown! You exceeded today's cap by ${formatINR(overAmount)}. What was that expense for?`;
    if (totalDebtOutstanding > 400000) {
      subtitle += ` Remember your ${formatINR(totalDebtOutstanding)} loan balance—reign it in before month-end!`;
    } else {
      subtitle += ` Tomorrow's daily limit has been squeezed down to ${formatINR(squeezedTomorrow)} to compensate.`;
    }

    return {
      level: 'BREACHED',
      title: '🛑 Over Budget Alert: Cap Blown!',
      subtitle,
      icon: '🚨',
      badgeClass: 'bg-danger text-white',
      bgGradient: 'linear-gradient(135deg, rgba(239, 68, 68, 0.15) 0%, rgba(185, 28, 28, 0.25) 100%)',
      borderClass: 'border-danger'
    };
  }

  // Scenario 2: Near Limit (80% - 99%)
  if (burnRatio >= 0.8 && burnRatio <= 1.0) {
    const percent = Math.round(burnRatio * 100);
    return {
      level: 'NEAR_LIMIT',
      title: '⚠️ Danger Zone: Near Daily Limit',
      subtitle: `⚠️ You've consumed ${percent}% of your daily allowance (${formatINR(spentToday)} of ${formatINR(dailyTarget)}). Hands off the ordering apps!`,
      icon: '⚠️',
      badgeClass: 'bg-warning text-dark',
      bgGradient: 'linear-gradient(135deg, rgba(245, 158, 11, 0.15) 0%, rgba(217, 119, 6, 0.25) 100%)',
      borderClass: 'border-warning'
    };
  }

  // Scenario 3: Under Target (Disciplined / Celebratory)
  const savedAmount = Math.max(0, remainingToday);
  const potentialExtraSavings = Math.max(0, remainingThisMonth);

  return {
    level: 'UNDER_TARGET',
    title: '🎯 Disciplined & Crushing It!',
    subtitle: `🎯 You're ${formatINR(savedAmount)} under today's target! Keep this pace and you'll bank ${formatINR(potentialExtraSavings)} extra savings this month.`,
    icon: '🎉',
    badgeClass: 'bg-success text-white',
    bgGradient: 'linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(5, 150, 105, 0.25) 100%)',
    borderClass: 'border-success'
  };
}

/**
 * Generate 14-day spending trajectory with benchmark target
 */
export function generateDailySpendingPoints(
  expenses: Expense[],
  dailyTarget: number,
  daysCount: number = 14,
  referenceDate: Date = new Date()
): DailySpendingPoint[] {
  const points: DailySpendingPoint[] = [];

  for (let i = daysCount - 1; i >= 0; i--) {
    const d = new Date(referenceDate);
    d.setDate(referenceDate.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    const displayDate = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });

    const totalForDay = expenses
      .filter(e => e.isActive && e.expenseDate === dateStr && !isDebtRepaymentExpense(e))
      .reduce((sum, e) => sum + Number(e.amount), 0);

    points.push({
      date: dateStr,
      displayDate,
      amount: totalForDay,
      targetBenchmark: dailyTarget,
      isOverLimit: totalForDay > dailyTarget && dailyTarget > 0
    });
  }

  return points;
}

/**
 * Category-wise Distribution with vibrant colors
 */
export function calculateCategoryDistribution(expenses: Expense[]): CategoryDistribution[] {
  const catMap = new Map<number, { name: string; icon: string; total: number }>();
  let grandTotal = 0;

  for (const exp of expenses) {
    if (!exp.isActive) continue;
    if (isDebtRepaymentExpense(exp)) continue;
    const catName = exp.categoryName || 'Other';

    const current = catMap.get(exp.categoryId) || {
      name: catName,
      icon: exp.categoryIcon || '📦',
      total: 0
    };
    current.total += Number(exp.amount);
    grandTotal += Number(exp.amount);
    catMap.set(exp.categoryId, current);
  }

  const vibrantColors = [
    '#10b981', '#6366f1', '#f59e0b', '#ec4899', '#3b82f6',
    '#8b5cf6', '#14b8a6', '#f97316', '#ef4444', '#84cc16'
  ];

  let colorIdx = 0;
  const result: CategoryDistribution[] = [];

  for (const [id, val] of catMap.entries()) {
    result.push({
      categoryId: id,
      categoryName: val.name,
      categoryIcon: val.icon,
      totalAmount: Math.round(val.total * 100) / 100,
      percentage: grandTotal > 0 ? Math.round((val.total / grandTotal) * 1000) / 10 : 0,
      color: vibrantColors[colorIdx % vibrantColors.length]
    });
    colorIdx++;
  }

  return result.sort((a, b) => b.totalAmount - a.totalAmount);
}

/**
 * Loan / Debt Repayment Category-wise Distribution
 */
export function calculateDebtRepaymentDistribution(expenses: Expense[]): CategoryDistribution[] {
  const catMap = new Map<number, { name: string; icon: string; total: number }>();
  let grandTotal = 0;

  for (const exp of expenses) {
    if (!exp.isActive || !isDebtRepaymentExpense(exp)) continue;
    const catName = exp.categoryName || 'Debt Repayment';

    const current = catMap.get(exp.categoryId) || {
      name: catName,
      icon: exp.categoryIcon || '💳',
      total: 0
    };
    current.total += Number(exp.amount);
    grandTotal += Number(exp.amount);
    catMap.set(exp.categoryId, current);
  }

  const debtColors = [
    '#8b5cf6', '#f59e0b', '#ef4444', '#ec4899', '#0ea5e9',
    '#6366f1', '#f97316', '#14b8a6'
  ];

  let colorIdx = 0;
  const result: CategoryDistribution[] = [];

  for (const [id, val] of catMap.entries()) {
    result.push({
      categoryId: id,
      categoryName: val.name,
      categoryIcon: val.icon,
      totalAmount: Math.round(val.total * 100) / 100,
      percentage: grandTotal > 0 ? Math.round((val.total / grandTotal) * 1000) / 10 : 0,
      color: debtColors[colorIdx % debtColors.length]
    });
    colorIdx++;
  }

  return result.sort((a, b) => b.totalAmount - a.totalAmount);
}

const LOAN_STOP_WORDS = new Set([
  'loan', 'bank', 'from', 'taken', 'amount', 'personal', 'card', 'credit', 'gold', 'interest', 'repayment', 'emi', 'account'
]);

function formatLocalDateYMD(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function makeClampedDueDate(year: number, monthIndex: number, emiDay: number): Date {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  return new Date(year, monthIndex, Math.min(Math.max(1, emiDay), daysInMonth));
}

function expenseMatchesLoan(exp: Expense, loan: Loan): boolean {
  const emi = Number(loan.monthlyEMI || 0);
  const amt = Number(exp.amount || 0);
  const desc = (exp.description || '').toLowerCase();
  const loanNameLower = (loan.loanName || '').toLowerCase().trim();

  if (loanNameLower && desc.includes(loanNameLower)) return true;

  const tokens = loanNameLower
    .split(/[^a-z0-9]+/)
    .filter(t => t.length >= 3 && !LOAN_STOP_WORDS.has(t));
  if (tokens.some(t => desc.includes(t))) return true;

  // Exact recurring EMI amount match logged via a Debt/EMI expense category
  if (emi > 0 && Math.abs(amt - emi) <= 2) return true;
  return false;
}

export interface LoanCycleStatus {
  lastRepaymentDate?: string;
  paidThisCycleAmount: number;
  isPaidForCurrentCycle: boolean;
  daysUntilNextEmi?: number;
}

/**
 * Computes whether an active EMI/Debt obligation has already been paid for the
 * upcoming/current monthly due cycle, and returns days left until the next unpaid EMI.
 */
export function computeLoanCycleStatus(
  loan: Loan,
  repayments: Array<Pick<LoanRepayment, 'loanId' | 'paymentDate' | 'totalPaid' | 'repaymentType'>> = [],
  debtExpenses: Expense[] = [],
  currentDate: Date = new Date()
): LoanCycleStatus {
  const emi = Number(loan.monthlyEMI || 0);
  const outstanding = Number(loan.currentOutstanding || 0);
  const isEligible = Boolean(
    loan.isActive &&
    loan.direction !== 'LENT' &&
    loan.isEmiActive !== false &&
    outstanding > 0 &&
    emi > 0
  );

  // Collect all repayments for this loan to surface lastRepaymentDate regardless
  const loanReps = repayments.filter(r => r.loanId === loan.id);
  let lastRepaymentDate = loan.lastRepaymentDate;
  for (const r of loanReps) {
    if (r.paymentDate && (!lastRepaymentDate || r.paymentDate > lastRepaymentDate)) {
      lastRepaymentDate = r.paymentDate;
    }
  }

  if (!isEligible) {
    return {
      lastRepaymentDate,
      paidThisCycleAmount: 0,
      isPaidForCurrentCycle: outstanding <= 0,
      daysUntilNextEmi: undefined
    };
  }

  const dueDay = Number(loan.emiDayOfMonth || 5);
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const todayMid = new Date(year, month, currentDate.getDate());

  const thisMonthDue = makeClampedDueDate(year, month, dueDay);
  const targetDue = todayMid.getTime() <= thisMonthDue.getTime()
    ? thisMonthDue
    : makeClampedDueDate(year, month + 1, dueDay);

  // Payments made within 15 days prior to target due date (or earlier in the same calendar month)
  const lookbackDate = new Date(targetDue.getTime());
  lookbackDate.setDate(lookbackDate.getDate() - 15);
  const monthStart = new Date(targetDue.getFullYear(), targetDue.getMonth(), 1);
  const windowStart = lookbackDate.getTime() < monthStart.getTime() ? lookbackDate : monthStart;
  const windowStartStr = formatLocalDateYMD(windowStart);

  let paidInWindow = 0;
  let hasScheduledType = false;

  for (const r of loanReps) {
    if (!r.paymentDate || r.paymentDate < windowStartStr) continue;
    const paid = Number(r.totalPaid || 0);
    if (paid <= 0) continue;
    paidInWindow += paid;
    if (r.repaymentType === 'Monthly EMI' || r.repaymentType === 'Interest Only') {
      hasScheduledType = true;
    }
  }

  for (const e of debtExpenses) {
    if (!e.isActive || !isDebtRepaymentExpense(e)) continue;
    if (!e.expenseDate || e.expenseDate < windowStartStr) continue;
    if (expenseMatchesLoan(e, loan)) {
      const amt = Number(e.amount || 0);
      paidInWindow += amt;
      if (lastRepaymentDate === undefined || e.expenseDate > lastRepaymentDate) {
        lastRepaymentDate = e.expenseDate;
      }
      if (amt >= emi * 0.75) {
        hasScheduledType = true;
      }
    }
  }

  // Fallback when caller only passed server-precomputed loan fields without full arrays
  if (
    loan.isPaidForCurrentCycle !== false &&
    repayments.length === 0 &&
    debtExpenses.length === 0 &&
    lastRepaymentDate &&
    lastRepaymentDate >= windowStartStr
  ) {
    hasScheduledType = true;
  }

  const isPaidForCurrentCycle = Boolean(
    loan.isPaidForCurrentCycle ||
    hasScheduledType ||
    paidInWindow >= emi * 0.75
  );

  const effectiveNextDue = isPaidForCurrentCycle
    ? makeClampedDueDate(targetDue.getFullYear(), targetDue.getMonth() + 1, dueDay)
    : targetDue;

  const daysUntilNextEmi = Math.max(
    0,
    Math.round((effectiveNextDue.getTime() - todayMid.getTime()) / 86400000)
  );

  return {
    lastRepaymentDate,
    paidThisCycleAmount: Math.round(paidInWindow * 100) / 100,
    isPaidForCurrentCycle,
    daysUntilNextEmi
  };
}
