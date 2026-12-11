import React, { useEffect, useMemo, useState } from 'react';
import {
  TargetMetrics,
  Loan,
  BankAccount,
  BankTransaction,
  LoanRepayment,
  PlannedEvent,
  ErpStageSnapshot,
  DailySpendingPoint,
  CategoryDistribution,
  Expense,
  User,
  formatINR,
  formatDateIndian,
  WeeklyCycleBucket,
  FutureMonthForecast
} from '@expense-tracker/shared';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';
import {
  BarChart2,
  PieChart,
  Landmark,
  TrendingDown,
  ShieldCheck,
  CheckCircle2,
  DollarSign,
  Percent,
  Calendar,
  Sparkles,
  ArrowRight,
  Wallet,
  Building2,
  CreditCard,
  Coins,
  Users,
  Award,
  Zap,
  Clock,
  Compass,
  ArrowUpRight,
  TrendingUp,
  BarChart3,
  FileText
} from 'lucide-react';
import { SpendingCharts } from '../Dashboard/SpendingCharts';
import { MonthOverMonthVarianceCard } from './MonthOverMonthVarianceCard';
import { CashflowTraceErpPanel } from './CashflowTraceErpPanel';
import { exportMonthlyFinancialDigestPDF } from '../../services/exportService';
import { haptics } from '../../utils/haptics';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

interface Props {
  metrics: TargetMetrics;
  loans: Loan[];
  bankAccounts?: BankAccount[];
  bankTransactions?: BankTransaction[];
  loanRepayments?: LoanRepayment[];
  plannedEvents?: PlannedEvent[];
  erpForecast?: ErpStageSnapshot;
  dailySpendingHistory: DailySpendingPoint[];
  categoryDistribution: CategoryDistribution[];
  debtRepaymentDistribution?: CategoryDistribution[];
  allExpenses?: Expense[];
  user?: User;
  initialSection?: 'trace' | 'charts';
  onRefresh?: () => void | Promise<void>;
  onDeleteExpense?: (id: number) => void;
  onOpenSavingsGoals?: () => void;
  onOpenDebtSimulator?: () => void;
}

export const AnalyticsView: React.FC<Props> = ({
  metrics,
  loans,
  bankAccounts,
  bankTransactions = [],
  loanRepayments = [],
  plannedEvents = [],
  erpForecast,
  dailySpendingHistory,
  categoryDistribution,
  debtRepaymentDistribution = [],
  allExpenses,
  user,
  initialSection = 'trace',
  onRefresh,
  onDeleteExpense,
  onOpenSavingsGoals,
  onOpenDebtSimulator
}) => {
  const [activeSection, setActiveSection] = useState<'trace' | 'charts'>(initialSection);

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);
  // Strictly dynamic bank accounts from DB
  const accounts = bankAccounts || [];
  const totalLiquid = accounts.reduce((sum, a) => sum + Number(a.currentBalance || 0), 0);

  // Active borrowed loans
  const borrowedLoans = loans.filter(l => l.isActive && l.direction !== 'LENT');
  const totalDebt = borrowedLoans.reduce((sum, l) => sum + Number(l.currentOutstanding || 0), 0);

  // Debt Categories
  const bankLoans = borrowedLoans.filter(l => l.loanType === 'Bank Loan');
  const bankLoansTotal = bankLoans.reduce((sum, l) => sum + Number(l.currentOutstanding || 0), 0);

  const goldLoans = borrowedLoans.filter(l => l.loanType === 'Gold Loan');
  const goldLoansTotal = goldLoans.reduce((sum, l) => sum + Number(l.currentOutstanding || 0), 0);

  const cardLoans = borrowedLoans.filter(l => l.loanType === 'Credit Card');
  const cardLoansTotal = cardLoans.reduce((sum, l) => sum + Number(l.currentOutstanding || 0), 0);

  const friendLoans = borrowedLoans.filter(l => l.loanType === 'Informal Borrowing');
  const friendLoansTotal = friendLoans.reduce((sum, l) => sum + Number(l.currentOutstanding || 0), 0);

  // Percentages
  const getPct = (val: number) => (totalDebt > 0 ? Math.round((val / totalDebt) * 1000) / 10 : 0);

  // Monthly EMIs & Interest
  const totalEmiCommitment = borrowedLoans
    .filter(l => l.isEmiActive !== false)
    .reduce((sum, l) => sum + Number(l.monthlyEMI || 0), 0);

  // Dynamic Monthly Interest Calculations based strictly on user's actual loans
  const loanInterestBreakdown = borrowedLoans.map(l => {
    const rate = Number(l.interestRateAnnual || 0);
    const out = Number(l.currentOutstanding || 0);
    const monthlyInt = rate > 0 ? Math.round((out * (rate / 1200)) * 100) / 100 : 0;
    return {
      id: l.id,
      name: l.loanName,
      rate,
      outstanding: out,
      monthlyInterest: monthlyInt
    };
  });
  const estimatedMonthlyInterest = loanInterestBreakdown.reduce((sum, l) => sum + l.monthlyInterest, 0);
  const estimatedMonthlyPrincipal = Math.max(0, totalEmiCommitment - estimatedMonthlyInterest);

  // Financial Freedom Projections based on user's daily budget targets
  const dailyCap = metrics.customDailyTarget || (metrics.dailyTarget > 0 ? metrics.dailyTarget : 700);
  const monthlyVariableBudget = dailyCap * 30;
  const monthlyInflow = metrics.monthlyIncome || 0;
  const monthlyProjectedSurplus = Math.max(0, monthlyInflow - totalEmiCommitment - monthlyVariableBudget);

  // Closed Debts History strictly from user's fully repaid loans
  const closedDebts = loans
    .filter(l => Number(l.currentOutstanding) === 0 && Number(l.originalPrincipal) > 0)
    .map(l => ({
      name: l.loanName,
      amount: Number(l.originalPrincipal),
      date: 'Fully Paid & Cleared'
    }));
  const totalEliminated = closedDebts.reduce((sum, d) => sum + d.amount, 0);

  const remainingDaysToSalary = metrics.salaryCycle?.remainingDaysToSalary || metrics.remainingDaysInMonth || 9;

  // Day-of-Week spending aggregation from dailySpendingHistory
  const dayOfWeekStats = useMemo(() => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const totals = [0, 0, 0, 0, 0, 0, 0];
    const counts = [0, 0, 0, 0, 0, 0, 0];

    dailySpendingHistory.forEach(p => {
      const d = new Date(p.date);
      const dayIdx = (d.getDay() + 6) % 7; // 0 = Mon, 6 = Sun
      totals[dayIdx] += Number(p.amount || 0);
      counts[dayIdx] += 1;
    });

    return days.map((day, idx) => ({
      day,
      total: Math.round(totals[idx] * 100) / 100,
      avg: counts[idx] > 0 ? Math.round((totals[idx] / counts[idx]) * 100) / 100 : 0
    }));
  }, [dailySpendingHistory]);

  // Cumulative spending curve vs linear trajectory
  const cumulativeCurve = useMemo(() => {
    let running = 0;
    return dailySpendingHistory.map((p, idx) => {
      running += Number(p.amount || 0);
      return {
        label: p.displayDate || p.date,
        actual: Math.round(running * 100) / 100,
        benchmark: Math.round((idx + 1) * (dailyCap || 700) * 100) / 100
      };
    });
  }, [dailySpendingHistory, dailyCap]);

  // Chart data for Day of Week velocity
  const dowChartData = {
    labels: dayOfWeekStats.map(d => d.day),
    datasets: [
      {
        label: 'Total Outflow (₹)',
        data: dayOfWeekStats.map(d => d.total),
        backgroundColor: 'rgba(56, 189, 248, 0.75)',
        hoverBackgroundColor: '#38bdf8',
        borderRadius: 6
      }
    ]
  };

  const dowChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#111827',
        callbacks: {
          label: (ctx: any) => `Spent: ${formatINR(ctx.raw)}`
        }
      }
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: '#94a3b8' } },
      y: {
        grid: { color: 'rgba(255, 255, 255, 0.05)' },
        ticks: { color: '#94a3b8', callback: (v: any) => `₹${v}` }
      }
    }
  };

  // Chart data for Cumulative Spend Trajectory Curve
  const cumulativeChartData = {
    labels: cumulativeCurve.map(c => c.label),
    datasets: [
      {
        label: 'Actual Cumulative Outflow (₹)',
        data: cumulativeCurve.map(c => c.actual),
        borderColor: '#10b981',
        backgroundColor: 'rgba(16, 185, 129, 0.12)',
        fill: true,
        tension: 0.3,
        borderWidth: 2.5,
        pointRadius: 3,
        pointBackgroundColor: '#10b981'
      },
      {
        label: 'Ideal Budget Pace Benchmark (₹)',
        data: cumulativeCurve.map(c => c.benchmark),
        borderColor: '#f59e0b',
        borderDash: [5, 5],
        borderWidth: 2,
        pointRadius: 0,
        fill: false
      }
    ]
  };

  const cumulativeChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: { color: '#94a3b8', font: { size: 11 } }
      },
      tooltip: {
        backgroundColor: '#111827',
        callbacks: {
          label: (ctx: any) => `${ctx.dataset.label}: ${formatINR(ctx.raw)}`
        }
      }
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: '#94a3b8', font: { size: 10 } } },
      y: {
        grid: { color: 'rgba(255, 255, 255, 0.05)' },
        ticks: { color: '#94a3b8', callback: (v: any) => `₹${v}` }
      }
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        width: '100%',
        paddingBottom: '120px',
      }}
    >
      {/* Mobile-First Sub-View Switcher */}
      <div className="ios-segmented-control" role="tablist" aria-label="Analytics sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeSection === 'trace'}
          onClick={() => {
            haptics.light();
            setActiveSection('trace');
          }}
          className={`ios-segment-btn ${activeSection === 'trace' ? 'active' : ''}`}
        >
          <Compass size={14} />
          <span>Trace &amp; MRP Forecast</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeSection === 'charts'}
          onClick={() => {
            haptics.light();
            setActiveSection('charts');
          }}
          className={`ios-segment-btn ${activeSection === 'charts' ? 'active' : ''}`}
        >
          <BarChart2 size={14} />
          <span>Debt &amp; Charts</span>
        </button>
      </div>

      {activeSection === 'trace' ? (
        <CashflowTraceErpPanel
          expenses={allExpenses || []}
          bankTransactions={bankTransactions}
          loanRepayments={loanRepayments}
          loans={loans}
          plannedEvents={plannedEvents}
          erpForecast={erpForecast}
          monthlyIncome={metrics.monthlyIncome}
          salaryDay={metrics.salaryDay || 1}
          targetSavings={metrics.targetSavings}
          onRefresh={onRefresh}
          onDeleteExpense={onDeleteExpense}
          onOpenSavingsGoals={onOpenSavingsGoals}
          onOpenDebtSimulator={onOpenDebtSimulator}
        />
      ) : (
        <>
      {/* 1. NET POSITION & LIQUIDITY HERO */}
      <div className="glass-card p-3 p-xl-4 mb-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div className="d-flex align-items-center gap-2">
            <div className="p-2 rounded-3 bg-emerald bg-opacity-10 text-emerald">
              <BarChart2 size={20} />
            </div>
            <div>
              <h5 className="fw-bold text-white mb-0">Financial Analytics & Net Position</h5>
              <span className="text-dim fs-8">Complete liquid assets, liabilities, and debt interest breakdown</span>
            </div>
          </div>
          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              className="btn btn-sm btn-outline-info rounded-4 px-2.5 py-1 fs-8 fw-semibold d-flex align-items-center gap-1.5 shadow-sm"
              onClick={async () => {
                haptics.light();
                try {
                  await exportMonthlyFinancialDigestPDF({
                    user: user || ({ id: 1, name: 'Personal User', email: 'user@example.com', monthlyIncome: metrics.monthlyIncome || 0 } as any),
                    metrics,
                    bankAccounts: bankAccounts || [],
                    categoryDistribution,
                    expenses: allExpenses || [],
                    loans
                  });
                  haptics.success();
                } catch (e) {
                  alert('Failed to generate PDF statement');
                }
              }}
              title="Download executive monthly financial statement PDF"
            >
              <FileText size={13} className="text-info" />
              <span>PDF Statement</span>
            </button>
            <span className="badge-soft badge-soft-success fs-8 fw-bold">Live Synced</span>
          </div>
        </div>

        <div className="row g-3">
          {/* Total Liquid Cash */}
          <div className="col-12 col-md-4">
            <div
              className="p-3 rounded-4 h-100"
              style={{
                background: 'linear-gradient(135deg, rgba(48, 209, 88, 0.12) 0%, rgba(48, 209, 88, 0.04) 100%)',
                border: '1px solid rgba(48, 209, 88, 0.25)'
              }}
            >
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="text-emerald fw-bold fs-8 text-uppercase">Liquid Bank Balances</span>
                <Wallet size={16} className="text-emerald" />
              </div>
              <div className="fs-3 fw-bold mono-font text-white mb-2">
                {formatINR(totalLiquid)}
              </div>
              <div className="text-dim fs-8">
                Across {accounts.length} account{accounts.length !== 1 ? 's' : ''}:
                {accounts.map(acc => (
                  <div key={acc.id} className="text-light fw-medium mt-1 d-flex justify-content-between align-items-center">
                    <span>• {acc.bankName} ({acc.accountType})</span>
                    <span className="mono-font text-emerald fw-semibold">{formatINR(acc.currentBalance)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Total Debt Outstanding */}
          <div className="col-12 col-md-4">
            <div
              className="p-3 rounded-4 h-100"
              style={{
                background: 'linear-gradient(135deg, rgba(255, 69, 58, 0.12) 0%, rgba(255, 69, 58, 0.04) 100%)',
                border: '1px solid rgba(255, 69, 58, 0.25)'
              }}
            >
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="text-danger fw-bold fs-8 text-uppercase">Total Debt Outstanding</span>
                <Landmark size={16} className="text-danger" />
              </div>
              <div className="fs-3 fw-bold mono-font text-danger mb-2">
                {formatINR(totalDebt)}
              </div>
              <div className="text-dim fs-8">
                {borrowedLoans.length} Active liabilities
                <div className="text-light fw-medium mt-1">
                  • Bank Loans: {formatINR(bankLoansTotal)} ({getPct(bankLoansTotal)}%)
                </div>
                <div className="text-light fw-medium">
                  • Gold Loan: {formatINR(goldLoansTotal)} ({getPct(goldLoansTotal)}%)
                </div>
                <div className="text-light fw-medium">
                  • Friends & Cards: {formatINR(friendLoansTotal + cardLoansTotal)}
                </div>
              </div>
            </div>
          </div>

          {/* Net Financial Position */}
          <div className="col-12 col-md-4">
            <div
              className="p-3 rounded-4 h-100"
              style={{
                background: 'linear-gradient(135deg, rgba(14, 165, 233, 0.12) 0%, rgba(14, 165, 233, 0.04) 100%)',
                border: '1px solid rgba(14, 165, 233, 0.25)'
              }}
            >
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="text-info fw-bold fs-8 text-uppercase">Net Liquid Position</span>
                <ShieldCheck size={16} className="text-info" />
              </div>
              <div className="fs-3 fw-bold mono-font text-white mb-2">
                -{formatINR(Math.abs(totalDebt - totalLiquid))}
              </div>
              <div className="text-dim fs-8">
                Monthly commitment: {formatINR(totalEmiCommitment)}/mo
                <div className="text-success fw-medium mt-1">
                  • Daily Spend Cap: ₹{dailyCap}/day
                </div>
                <div className="text-info fw-medium">
                  • Free Cash Potential: ~{formatINR(monthlyProjectedSurplus)}/mo
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. DYNAMIC SALARY RUNWAY & WEEKLY SPEND BUDGET ENGINE */}
      <div
        className="glass-card p-3 p-xl-4 mb-4 rounded-4"
        style={{
          background: 'var(--ios-surface-card, #111827)',
          border: '1px solid var(--ios-border-hairline, #1F2937)'
        }}
      >
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div className="d-flex align-items-center gap-2">
            <div className="p-2 rounded-3 bg-info bg-opacity-15 text-info">
              <Compass size={20} />
            </div>
            <div>
              <h5 className="fw-bold text-white mb-0">Salary Runway & Dynamic Daily Spend Split</h5>
              <span className="text-dim fs-8">Exact daily spend allowance based on remaining days to salary day</span>
            </div>
          </div>
          <span className="badge-soft badge-soft-info mono-font fw-bold fs-8">
            {remainingDaysToSalary} Days Until Next Payday
          </span>
        </div>

        {/* 3 Metric Runway Strip */}
        <div className="row g-3 mb-3">
          {/* Tile 1: Dynamic Safe Daily Runway */}
          <div className="col-12 col-md-4">
            <div
              className="p-3 rounded-4 h-100"
              style={{
                background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(5, 150, 105, 0.05) 100%)',
                border: '1px solid rgba(16, 185, 129, 0.3)'
              }}
            >
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="text-emerald fw-bold fs-8 text-uppercase">Safe Daily Spend Runway</span>
                <Clock size={16} className="text-emerald" />
              </div>
              <div className="fs-3 fw-bold mono-font text-emerald mb-1">
                {formatINR(metrics.dailySalaryRunway || 0)} <span className="fs-8 fw-normal text-dim">/ day</span>
              </div>
              <div className="text-dim fs-8">
                Formula: <span className="text-white mono-font">{formatINR(metrics.remainingThisMonth)}</span> pool ÷{' '}
                <span className="text-info mono-font fw-bold">{remainingDaysToSalary} days</span>
              </div>
            </div>
          </div>

          {/* Tile 2: Weekly Target & Max Spend */}
          <div className="col-12 col-md-4">
            <div
              className="p-3 rounded-4 h-100"
              style={{
                background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.15) 0%, rgba(2, 132, 199, 0.05) 100%)',
                border: '1px solid rgba(56, 189, 248, 0.3)'
              }}
            >
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="text-info fw-bold fs-8 text-uppercase">Weekly Target (700 × 7)</span>
                <Calendar size={16} className="text-info" />
              </div>
              <div className="fs-3 fw-bold mono-font text-white mb-1">
                {formatINR(metrics.weeklyTargetFixed || metrics.weeklyTarget || 4900)}
              </div>
              <div className="d-flex justify-content-between fs-8 text-dim">
                <span>Spent: <span className="mono-font text-light fw-bold">{formatINR(metrics.spentThisWeek)}</span></span>
                <span>Max Can Spend:{' '}
                  <span className="mono-font text-emerald fw-bold">
                    {formatINR(metrics.maxCanSpendThisWeek ?? Math.max(0, (metrics.weeklyTargetFixed || 4900) - metrics.spentThisWeek))}
                  </span>
                </span>
              </div>
            </div>
          </div>

          {/* Tile 3: Bank Cash Liquid Runway */}
          <div className="col-12 col-md-4">
            <div
              className="p-3 rounded-4 h-100"
              style={{
                background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.15) 0%, rgba(217, 119, 6, 0.05) 100%)',
                border: '1px solid rgba(245, 158, 11, 0.3)'
              }}
            >
              <div className="d-flex justify-content-between align-items-center mb-1">
                <span className="text-warning fw-bold fs-8 text-uppercase">Liquid Bank Cash Runway</span>
                <Wallet size={16} className="text-warning" />
              </div>
              <div className="fs-3 fw-bold mono-font text-warning mb-1">
                {formatINR(metrics.liquidDailyRunway || 0)} <span className="fs-8 fw-normal text-dim">/ day</span>
              </div>
              <div className="text-dim fs-8">
                Based on <span className="text-white mono-font">{formatINR(totalLiquid)}</span> total liquid balance across accounts
              </div>
            </div>
          </div>
        </div>

        {/* Weekly Cycle Breakdown Table */}
        {metrics.weeklyCycleBuckets && metrics.weeklyCycleBuckets.length > 0 && (
          <div className="p-3 rounded-3" style={{ background: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.08)' }}>
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="text-white fw-bold fs-8 text-uppercase letter-spacing-1">
                <BarChart3 size={13} className="me-1 text-info" /> Current Salary Cycle Weekly Split
              </span>
              <span className="text-dim fs-9">Target: {formatINR(metrics.weeklyTargetFixed || 4900)} / week</span>
            </div>
            <div className="table-responsive">
              <table className="table table-dark table-sm align-middle mb-0" style={{ background: 'transparent' }}>
                <thead>
                  <tr className="text-dim fs-9 text-uppercase">
                    <th>Cycle Week</th>
                    <th>Date Range</th>
                    <th className="text-end">Weekly Target</th>
                    <th className="text-end">Actual Spent</th>
                    <th className="text-end">Max Can Spend</th>
                    <th className="text-center">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.weeklyCycleBuckets.map(b => (
                    <tr key={b.weekNumber} style={b.status === 'CURRENT' ? { background: 'rgba(14, 165, 233, 0.12)' } : {}}>
                      <td className="text-white fw-bold fs-8">Week {b.weekNumber}</td>
                      <td className="text-dim fs-8 mono-font">{b.startDateStr} → {b.endDateStr}</td>
                      <td className="text-end mono-font text-light fs-8">{formatINR(b.targetAmount)}</td>
                      <td className="text-end mono-font fw-bold fs-8 text-white">{formatINR(b.spentAmount)}</td>
                      <td className={`text-end mono-font fw-bold fs-8 ${b.maxCanSpend > 0 ? 'text-emerald' : 'text-danger'}`}>
                        {formatINR(b.maxCanSpend)}
                      </td>
                      <td className="text-center">
                        <span
                          className={`badge-soft ${
                            b.status === 'CURRENT'
                              ? 'badge-soft-info'
                              : b.status === 'OVER'
                              ? 'badge-soft-danger'
                              : b.status === 'UNDER'
                              ? 'badge-soft-success'
                              : 'badge-soft-light text-dim'
                          } fs-9 py-0 px-2`}
                        >
                          {b.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* 3. FUTURE MONTHS FINANCIAL FORECAST & REMAINING BALANCE PROJECTIONS */}
      {metrics.futureMonthForecast && metrics.futureMonthForecast.length > 0 && (
        <div className="glass-card p-3 p-xl-4 mb-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <div className="d-flex align-items-center gap-2">
              <div className="p-2 rounded-3 bg-emerald bg-opacity-10 text-emerald">
                <TrendingUp size={18} />
              </div>
              <div>
                <h6 className="fw-bold text-white mb-0">Future Months Financial Forecast & Remaining Balance Projections</h6>
                <span className="text-dim fs-8">6-Month rolling projection based on monthly inflow, EMIs, and ₹{dailyCap}/day target</span>
              </div>
            </div>
            <span className="badge-soft badge-soft-success">6-Month Outlook</span>
          </div>

          <div className="table-responsive">
            <table className="table table-dark table-sm align-middle mb-0" style={{ background: 'transparent' }}>
              <thead>
                <tr className="text-dim fs-9 text-uppercase">
                  <th>Month</th>
                  <th className="text-end">Projected Inflow</th>
                  <th className="text-end">Fixed EMIs</th>
                  <th className="text-end">Variable Budget (₹{dailyCap}/d)</th>
                  <th className="text-end">Projected Surplus</th>
                  <th className="text-end">Cumulative Surplus</th>
                  <th className="text-end">Est. Bank Balance</th>
                </tr>
              </thead>
              <tbody>
                {metrics.futureMonthForecast.map((f: FutureMonthForecast) => (
                  <tr key={f.monthIndex}>
                    <td className="text-white fw-bold fs-8">{f.monthLabel}</td>
                    <td className="text-end mono-font text-white fs-8">{formatINR(f.projectedInflow)}</td>
                    <td className="text-end mono-font text-warning fs-8">-{formatINR(f.fixedCommitments)}</td>
                    <td className="text-end mono-font text-info fs-8">-{formatINR(f.variableBudget)}</td>
                    <td className="text-end mono-font fw-bold text-emerald fs-8">+{formatINR(f.projectedSurplus)}</td>
                    <td className="text-end mono-font fw-bold text-light fs-8">{formatINR(f.projectedCumulativeSurplus)}</td>
                    <td className="text-end mono-font fw-bold text-emerald fs-8">{formatINR(f.projectedClosingLiquidCash)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. DEBT PORTFOLIO BREAKDOWN TABLE & PROGRESS BARS */}
      <div className="glass-card p-3 p-xl-4 mb-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div className="d-flex align-items-center gap-2">
            <div className="p-2 rounded-3 bg-danger bg-opacity-10 text-danger">
              <PieChart size={18} />
            </div>
            <div>
              <h6 className="fw-bold text-white mb-0">Total Debt Category Breakup</h6>
              <span className="text-dim fs-8">Distribution of ₹{formatINR(totalDebt)} across all sources</span>
            </div>
          </div>
          <span className="badge-soft badge-soft-danger mono-font">100% Accounted</span>
        </div>

        {/* Visual Progress Stack */}
        <div
          className="w-100 rounded-pill overflow-hidden mb-3 d-flex"
          style={{ height: '14px', background: 'rgba(255, 255, 255, 0.05)' }}
        >
          <div
            style={{ width: `${getPct(bankLoansTotal)}%`, background: '#ef4444' }}
            title={`Bank Loans: ${getPct(bankLoansTotal)}%`}
          />
          <div
            style={{ width: `${getPct(goldLoansTotal)}%`, background: '#f59e0b' }}
            title={`Gold Loan: ${getPct(goldLoansTotal)}%`}
          />
          <div
            style={{ width: `${getPct(friendLoansTotal)}%`, background: '#3b82f6' }}
            title={`Friends/Personal: ${getPct(friendLoansTotal)}%`}
          />
          <div
            style={{ width: `${getPct(cardLoansTotal)}%`, background: '#8b5cf6' }}
            title={`Credit Card: ${getPct(cardLoansTotal)}%`}
          />
        </div>

        {/* Category Details Grid */}
        <div className="row g-3">
          {/* Bank Loans */}
          <div className="col-12 col-md-6">
            <div className="p-3 rounded-3" style={{ background: 'rgba(239, 68, 68, 0.06)', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
              <div className="d-flex justify-content-between align-items-center mb-2">
                <div className="d-flex align-items-center gap-2">
                  <span className="rounded-circle" style={{ width: '10px', height: '10px', background: '#ef4444' }} />
                  <span className="fw-bold text-white fs-7">Bank Loans</span>
                </div>
                <span className="badge-soft badge-soft-danger mono-font fs-8">{getPct(bankLoansTotal)}%</span>
              </div>
              <div className="d-flex justify-content-between align-items-baseline mb-2">
                <span className="text-dim fs-8">Total Outstanding:</span>
                <span className="fs-6 fw-bold mono-font text-white">{formatINR(bankLoansTotal)}</span>
              </div>
              <div className="text-dim fs-8 border-top border-secondary border-opacity-25 pt-2">
                {bankLoans.length > 0 ? (
                  bankLoans.map((b, idx) => (
                    <div key={b.id} className="d-flex justify-content-between mb-1">
                      <span>{idx + 1}. {b.loanName} ({b.interestRateAnnual}%):</span>
                      <span className="text-white mono-font">{formatINR(b.currentOutstanding)}</span>
                    </div>
                  ))
                ) : (
                  <div className="text-dim fs-9">No active bank loans</div>
                )}
              </div>
            </div>
          </div>

          {/* Gold Loan */}
          <div className="col-12 col-md-6">
            <div className="p-3 rounded-3" style={{ background: 'rgba(245, 158, 11, 0.06)', border: '1px solid rgba(245, 158, 11, 0.2)' }}>
              <div className="d-flex justify-content-between align-items-center mb-2">
                <div className="d-flex align-items-center gap-2">
                  <span className="rounded-circle" style={{ width: '10px', height: '10px', background: '#f59e0b' }} />
                  <span className="fw-bold text-white fs-7">Gold Loan</span>
                </div>
                <span className="badge-soft badge-soft-warning mono-font fs-8">{getPct(goldLoansTotal)}%</span>
              </div>
              <div className="d-flex justify-content-between align-items-baseline mb-2">
                <span className="text-dim fs-8">Total Outstanding:</span>
                <span className="fs-6 fw-bold mono-font text-white">{formatINR(goldLoansTotal)}</span>
              </div>
              <div className="text-dim fs-8 border-top border-secondary border-opacity-25 pt-2">
                {goldLoans.length > 0 ? (
                  goldLoans.map((b, idx) => (
                    <div key={b.id} className="d-flex justify-content-between mb-1">
                      <span>{idx + 1}. {b.loanName} ({b.interestRateAnnual}%):</span>
                      <span className="text-white mono-font">{formatINR(b.currentOutstanding)}</span>
                    </div>
                  ))
                ) : (
                  <div className="text-dim fs-9">No active gold loans</div>
                )}
              </div>
            </div>
          </div>

          {/* Friends & Personal Borrowings */}
          <div className="col-12 col-md-6">
            <div className="p-3 rounded-3" style={{ background: 'rgba(59, 130, 246, 0.06)', border: '1px solid rgba(59, 130, 246, 0.2)' }}>
              <div className="d-flex justify-content-between align-items-center mb-2">
                <div className="d-flex align-items-center gap-2">
                  <span className="rounded-circle" style={{ width: '10px', height: '10px', background: '#3b82f6' }} />
                  <span className="fw-bold text-white fs-7">Personal Borrowings (Informal)</span>
                </div>
                <span className="badge-soft badge-soft-info mono-font fs-8">{getPct(friendLoansTotal)}%</span>
              </div>
              <div className="d-flex justify-content-between align-items-baseline mb-2">
                <span className="text-dim fs-8">Total Outstanding:</span>
                <span className="fs-6 fw-bold mono-font text-white">{formatINR(friendLoansTotal)}</span>
              </div>
              <div className="text-dim fs-8 border-top border-secondary border-opacity-25 pt-2">
                {friendLoans.map((b, idx) => (
                  <div key={b.id} className="d-flex justify-content-between mb-1">
                    <span>{idx + 1}. {b.borrowerName || b.loanName}:</span>
                    <span className="text-white mono-font">{formatINR(b.currentOutstanding)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Credit Card */}
          <div className="col-12 col-md-6">
            <div className="p-3 rounded-3" style={{ background: 'rgba(139, 92, 246, 0.06)', border: '1px solid rgba(139, 92, 246, 0.2)' }}>
              <div className="d-flex justify-content-between align-items-center mb-2">
                <div className="d-flex align-items-center gap-2">
                  <span className="rounded-circle" style={{ width: '10px', height: '10px', background: '#8b5cf6' }} />
                  <span className="fw-bold text-white fs-7">Credit Card Outstanding</span>
                </div>
                <span className="badge-soft badge-soft-primary mono-font fs-8">{getPct(cardLoansTotal)}%</span>
              </div>
              <div className="d-flex justify-content-between align-items-baseline mb-2">
                <span className="text-dim fs-8">Total Outstanding:</span>
                <span className="fs-6 fw-bold mono-font text-white">{formatINR(cardLoansTotal)}</span>
              </div>
              <div className="text-dim fs-8 border-top border-secondary border-opacity-25 pt-2">
                <div className="d-flex justify-content-between mb-1">
                  <span>Target Monthly Payment:</span>
                  <span className="text-white mono-font">~₹8,000/mo</span>
                </div>
                <div className="d-flex justify-content-between">
                  <span>Repayment Strategy:</span>
                  <span className="text-info">Clear in ~5–6 months</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 5. MONTHLY COMMITMENT & INTEREST BURDEN BREAKDOWN */}
      <div className="glass-card p-3 p-xl-4 mb-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div className="d-flex align-items-center gap-2">
            <div className="p-2 rounded-3 bg-warning bg-opacity-10 text-warning">
              <Percent size={18} />
            </div>
            <div>
              <h6 className="fw-bold text-white mb-0">Monthly EMI & Interest Burden Analysis</h6>
              <span className="text-dim fs-8">Breakdown of where your monthly debt commitments go</span>
            </div>
          </div>
          <span className="badge-soft badge-soft-warning mono-font fw-bold">
            {formatINR(totalEmiCommitment)} / month
          </span>
        </div>

        <div className="row g-3">
          <div className="col-12 col-md-6">
            <div className="p-3 rounded-4" style={{ background: 'rgba(255, 69, 58, 0.08)', border: '1px solid rgba(255, 69, 58, 0.25)' }}>
              <div className="text-dim fs-8 text-uppercase fw-bold mb-1">Monthly Interest Overhead</div>
              <div className="fs-3 fw-bold mono-font text-danger mb-1">{formatINR(estimatedMonthlyInterest)}</div>
              <span className="text-dim fs-8">Interest paid every month that doesn't reduce your principal:</span>
              <div className="text-dim fs-8 mt-2">
                {loanInterestBreakdown.filter(l => l.monthlyInterest > 0).length > 0 ? (
                  loanInterestBreakdown.filter(l => l.monthlyInterest > 0).map(l => (
                    <div key={l.id} className="d-flex justify-content-between py-1 border-bottom border-secondary border-opacity-10">
                      <span>• {l.name} ({l.rate}%):</span>
                      <span className="text-danger mono-font fw-bold">{formatINR(l.monthlyInterest)} / mo</span>
                    </div>
                  ))
                ) : (
                  <div className="text-dim fs-9">No active borrowing or interest liabilities</div>
                )}
              </div>
            </div>
          </div>

          <div className="col-12 col-md-6">
            <div className="p-3 rounded-4" style={{ background: 'rgba(48, 209, 88, 0.08)', border: '1px solid rgba(48, 209, 88, 0.25)' }}>
              <div className="text-dim fs-8 text-uppercase fw-bold mb-1">Monthly Principal Reduction</div>
              <div className="fs-3 fw-bold mono-font text-emerald mb-1">{formatINR(estimatedMonthlyPrincipal)}</div>
              <span className="text-dim fs-8">Direct reduction of your {formatINR(totalDebt)} debt balance every month:</span>
              <div className="text-dim fs-8 mt-2">
                <div className="d-flex justify-content-between py-1 border-bottom border-secondary border-opacity-10">
                  <span>Total Monthly Debt Outflow:</span>
                  <span className="text-white mono-font fw-bold">{formatINR(totalEmiCommitment)}</span>
                </div>
                <div className="d-flex justify-content-between py-1 border-bottom border-secondary border-opacity-10">
                  <span>Monthly Interest Burden:</span>
                  <span className="text-danger mono-font fw-bold">-{formatINR(estimatedMonthlyInterest)}</span>
                </div>
                <div className="d-flex justify-content-between py-1">
                  <span>Net Principal Debt Reduced:</span>
                  <span className="text-emerald mono-font fw-bold">{formatINR(estimatedMonthlyPrincipal)} / mo</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 6. ADVANCED SPEND ANALYTICS & TRAJECTORY SUITE */}
      <div className="row g-3 mb-4">
        {/* Chart A: Day-of-Week Velocity */}
        <div className="col-12 col-lg-6">
          <div
            className="glass-card p-3 p-xl-4 rounded-4 h-100"
            style={{
              background: 'var(--ios-surface-card, #111827)',
              border: '1px solid var(--ios-border-hairline, #1F2937)'
            }}
          >
            <div className="d-flex align-items-center justify-content-between mb-3">
              <div className="d-flex align-items-center gap-2">
                <div
                  className="rounded-3 d-flex align-items-center justify-content-center"
                  style={{ width: '32px', height: '32px', background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8' }}
                >
                  <BarChart3 size={16} />
                </div>
                <div>
                  <h6 className="text-white fw-bold mb-0">Day-of-Week Outflow Velocity</h6>
                  <span className="text-dim fs-9">Aggregate spending by weekday (Mon - Sun)</span>
                </div>
              </div>
              <span className="badge-soft badge-soft-info fs-9">7 Days Analysis</span>
            </div>
            <div style={{ height: '210px' }}>
              <Bar data={dowChartData as any} options={dowChartOptions as any} />
            </div>
          </div>
        </div>

        {/* Chart B: Cumulative Spend Curve vs Linear Benchmark */}
        <div className="col-12 col-lg-6">
          <div
            className="glass-card p-3 p-xl-4 rounded-4 h-100"
            style={{
              background: 'var(--ios-surface-card, #111827)',
              border: '1px solid var(--ios-border-hairline, #1F2937)'
            }}
          >
            <div className="d-flex align-items-center justify-content-between mb-3">
              <div className="d-flex align-items-center gap-2">
                <div
                  className="rounded-3 d-flex align-items-center justify-content-center"
                  style={{ width: '32px', height: '32px', background: 'rgba(16, 185, 129, 0.15)', color: '#10b981' }}
                >
                  <TrendingUp size={16} />
                </div>
                <div>
                  <h6 className="text-white fw-bold mb-0">Cumulative Spending Trajectory</h6>
                  <span className="text-dim fs-9">Actual cumulative spend vs linear budget benchmark</span>
                </div>
              </div>
              <span className="badge-soft badge-soft-success fs-9">Pacing Line</span>
            </div>
            <div style={{ height: '210px' }}>
              <Line data={cumulativeChartData as any} options={cumulativeChartOptions as any} />
            </div>
          </div>
        </div>
      </div>

      {/* 7. FINANCIAL FREEDOM & DAILY CAP PROJECTION */}
      <div className="glass-card p-3 p-xl-4 mb-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div className="d-flex align-items-center gap-2">
            <div className="p-2 rounded-3 bg-emerald bg-opacity-10 text-emerald">
              <Sparkles size={18} />
            </div>
            <div>
              <h6 className="fw-bold text-white mb-0">Financial Freedom & ₹{dailyCap} Daily Cap Projection</h6>
              <span className="text-dim fs-8">How sticking to ₹{dailyCap}/day creates huge monthly surplus</span>
            </div>
          </div>
          <span className="badge-soft badge-soft-success">Disciplined Path</span>
        </div>

        <div className="row g-3">
          <div className="col-12 col-md-3">
            <div className="p-3 rounded-3" style={{ background: 'rgba(255, 255, 255, 0.04)' }}>
              <span className="text-dim fs-8 d-block mb-1">Monthly Inflow</span>
              <span className="fs-5 fw-bold mono-font text-white">{formatINR(monthlyInflow)}</span>
              <span className="text-dim fs-8 d-block mt-1">Configured monthly income</span>
            </div>
          </div>

          <div className="col-12 col-md-3">
            <div className="p-3 rounded-3" style={{ background: 'rgba(255, 255, 255, 0.04)' }}>
              <span className="text-dim fs-8 d-block mb-1">Fixed Debt Commitments</span>
              <span className="fs-5 fw-bold mono-font text-warning">-{formatINR(totalEmiCommitment)}</span>
              <span className="text-dim fs-8 d-block mt-1">EMIs + Gold Interest</span>
            </div>
          </div>

          <div className="col-12 col-md-3">
            <div className="p-3 rounded-3" style={{ background: 'rgba(255, 255, 255, 0.04)' }}>
              <span className="text-dim fs-8 d-block mb-1">Daily Cap Spend (30 Days)</span>
              <span className="fs-5 fw-bold mono-font text-info">-{formatINR(monthlyVariableBudget)}</span>
              <span className="text-dim fs-8 d-block mt-1">₹{dailyCap} / day strictly</span>
            </div>
          </div>

          <div className="col-12 col-md-3">
            <div className="p-3 rounded-3" style={{ background: 'rgba(48, 209, 88, 0.1)', border: '1px solid rgba(48, 209, 88, 0.3)' }}>
              <span className="text-emerald fs-8 fw-bold d-block mb-1">Monthly Free Surplus</span>
              <span className="fs-5 fw-bold mono-font text-emerald">+{formatINR(monthlyProjectedSurplus)}</span>
              <span className="text-emerald fs-8 d-block mt-1">Use for rapid debt prepayment!</span>
            </div>
          </div>
        </div>
      </div>

      {/* 8. DEBT FREEDOM HALL OF FAME (PREVIOUS CLOSURES) */}
      <div className="glass-card p-3 p-xl-4 mb-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div className="d-flex align-items-center gap-2">
            <div className="p-2 rounded-3 bg-success bg-opacity-10 text-success">
              <Award size={18} />
            </div>
            <div>
              <h6 className="fw-bold text-white mb-0">Debt Freedom Hall of Fame (Closed Loans)</h6>
              <span className="text-dim fs-8">Confirmed closed & eliminated liabilities</span>
            </div>
          </div>
          <span className="badge-soft badge-soft-success mono-font fw-bold">
            ₹{formatINR(totalEliminated)} Eliminated
          </span>
        </div>

        {closedDebts.length === 0 ? (
          <div className="text-dim fs-8 p-3 text-center border border-white border-opacity-10 rounded-3" style={{ background: 'rgba(255, 255, 255, 0.02)' }}>
            No closed loans yet. As you pay off loans to zero balance, your milestones will be commemorated here!
          </div>
        ) : (
          <div className="row g-2">
            {closedDebts.map((item, idx) => (
            <div key={idx} className="col-12 col-md-6 col-lg-3">
              <div
                className="p-3 rounded-3 d-flex align-items-center justify-content-between"
                style={{
                  background: 'rgba(48, 209, 88, 0.06)',
                  border: '1px solid rgba(48, 209, 88, 0.2)'
                }}
              >
                <div>
                  <div className="d-flex align-items-center gap-1.5 mb-1">
                    <CheckCircle2 size={15} className="text-emerald" />
                    <span className="text-white fw-bold fs-7">{item.name}</span>
                  </div>
                  <span className="text-dim fs-8">{item.date}</span>
                </div>
                <div className="text-end">
                  <span className="text-emerald fw-bold mono-font fs-7">{formatINR(item.amount)}</span>
                  <span className="badge-soft badge-soft-success py-0 px-1 d-block mt-1" style={{ fontSize: '9px' }}>
                    CLEARED
                  </span>
                </div>
              </div>
            </div>
            ))}
          </div>
        )}
      </div>

      {/* 8.5. MONTH-OVER-MONTH CATEGORY TREND & VARIANCE */}
      <MonthOverMonthVarianceCard
        expenses={allExpenses || []}
        categoryDistribution={categoryDistribution}
      />

      {/* 9. SPENDING CHARTS & CATEGORY DISTRIBUTION */}
      <SpendingCharts
        dailySpendingHistory={dailySpendingHistory}
        categoryDistribution={categoryDistribution}
        debtRepaymentDistribution={debtRepaymentDistribution}
        dailyTarget={dailyCap}
      />
        </>
      )}
    </div>
  );
};
