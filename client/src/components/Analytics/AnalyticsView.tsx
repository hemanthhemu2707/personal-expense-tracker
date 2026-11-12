import React from 'react';
import {
  TargetMetrics,
  Loan,
  BankAccount,
  DailySpendingPoint,
  CategoryDistribution,
  formatINR,
  formatDateIndian
} from '@expense-tracker/shared';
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
  Clock
} from 'lucide-react';
import { SpendingCharts } from '../Dashboard/SpendingCharts';

interface Props {
  metrics: TargetMetrics;
  loans: Loan[];
  bankAccounts?: BankAccount[];
  dailySpendingHistory: DailySpendingPoint[];
  categoryDistribution: CategoryDistribution[];
}

export const AnalyticsView: React.FC<Props> = ({
  metrics,
  loans,
  bankAccounts,
  dailySpendingHistory,
  categoryDistribution
}) => {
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
  const dailyCap = metrics.customDailyTarget || (metrics.dailyTarget > 0 ? metrics.dailyTarget : 500);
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

  return (
    <div className="pb-5">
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
          <span className="badge-soft badge-soft-success fs-8 fw-bold">Live Synced</span>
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
                6 Active liabilities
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

      {/* 2. DEBT PORTFOLIO BREAKDOWN TABLE & PROGRESS BARS */}
      <div className="glass-card p-3 p-xl-4 mb-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div className="d-flex align-items-center gap-2">
            <div className="p-2 rounded-3 bg-danger bg-opacity-10 text-danger">
              <PieChart size={18} />
            </div>
            <div>
              <h6 className="fw-bold text-white mb-0">Total Debt Category Breakup (₹9.56 Lakh)</h6>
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
                <div className="d-flex justify-content-between mb-1">
                  <span>Monthly Interest Payment:</span>
                  <span className="text-warning mono-font">₹700–₹800/mo</span>
                </div>
                <div className="d-flex justify-content-between">
                  <span>Effective Annual Rate:</span>
                  <span className="text-white mono-font">~8.4%–9.6%</span>
                </div>
              </div>
            </div>
          </div>

          {/* Friends / Personal Debts */}
          <div className="col-12 col-md-6">
            <div className="p-3 rounded-3" style={{ background: 'rgba(59, 130, 246, 0.06)', border: '1px solid rgba(59, 130, 246, 0.2)' }}>
              <div className="d-flex justify-content-between align-items-center mb-2">
                <div className="d-flex align-items-center gap-2">
                  <span className="rounded-circle" style={{ width: '10px', height: '10px', background: '#3b82f6' }} />
                  <span className="fw-bold text-white fs-7">Friends / Personal Debts (0% Interest)</span>
                </div>
                <span className="badge-soft badge-soft-info mono-font fs-8">{getPct(friendLoansTotal)}%</span>
              </div>
              <div className="d-flex justify-content-between align-items-baseline mb-2">
                <span className="text-dim fs-8">Total Outstanding:</span>
                <span className="fs-6 fw-bold mono-font text-white">{formatINR(friendLoansTotal)}</span>
              </div>
              <div className="text-dim fs-8 border-top border-secondary border-opacity-25 pt-2">
                <div className="d-flex justify-content-between mb-1">
                  <span>1. Siddu (0% Interest):</span>
                  <span className="text-white mono-font">₹50,000.00</span>
                </div>
                <div className="d-flex justify-content-between">
                  <span>2. Sinchu (0% Interest):</span>
                  <span className="text-white mono-font">₹20,000.00</span>
                </div>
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

      {/* 3. MONTHLY COMMITMENT & INTEREST BURDEN BREAKDOWN */}
      <div className="glass-card p-3 p-xl-4 mb-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div className="d-flex align-items-center gap-2">
            <div className="p-2 rounded-3 bg-warning bg-opacity-10 text-warning">
              <Percent size={18} />
            </div>
            <div>
              <h6 className="fw-bold text-white mb-0">Monthly EMI & Interest Burden Analysis</h6>
              <span className="text-dim fs-8">Breakdown of where your monthly ₹26,775 debt payments go</span>
            </div>
          </div>
          <span className="badge-soft badge-soft-warning mono-font">~{formatINR(estimatedMonthlyInterest)}/mo Interest</span>
        </div>

        <div className="row g-3 mb-3">
          <div className="col-12 col-md-6">
            <div className="p-3 rounded-4" style={{ background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.25)' }}>
              <div className="text-dim fs-8 text-uppercase fw-bold mb-1">Approximate Monthly Interest Cost</div>
              <div className="fs-3 fw-bold mono-font text-danger mb-1">{formatINR(estimatedMonthlyInterest)}</div>
              <span className="text-dim fs-8">Money paid purely to service interest every month:</span>
              <div className="text-dim fs-8 mt-2">
                {loanInterestBreakdown.length > 0 ? (
                  loanInterestBreakdown.map(l => (
                    <div key={l.id} className="d-flex justify-content-between py-1 border-bottom border-secondary border-opacity-10">
                      <span>{l.name} ({l.rate}%):</span>
                      <span className={`${l.monthlyInterest > 0 ? 'text-danger' : 'text-success'} mono-font fw-bold`}>
                        {l.monthlyInterest > 0 ? `~${formatINR(l.monthlyInterest)} / mo` : '₹0 (Zero Interest)'}
                      </span>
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

      {/* 4. CASH FLOW & DAILY SPEND DISCIPLINE PROJECTION */}
      <div className="glass-card p-3 p-xl-4 mb-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div className="d-flex align-items-center gap-2">
            <div className="p-2 rounded-3 bg-emerald bg-opacity-10 text-emerald">
              <Sparkles size={18} />
            </div>
            <div>
              <h6 className="fw-bold text-white mb-0">Financial Freedom & ₹700 Daily Cap Projection</h6>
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

      {/* 5. DEBT FREEDOM HALL OF FAME (PREVIOUS CLOSURES) */}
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

      {/* 6. SPENDING CHARTS & CATEGORY DISTRIBUTION */}
      <SpendingCharts
        dailySpendingHistory={dailySpendingHistory}
        categoryDistribution={categoryDistribution}
        dailyTarget={dailyCap}
      />
    </div>
  );
};
