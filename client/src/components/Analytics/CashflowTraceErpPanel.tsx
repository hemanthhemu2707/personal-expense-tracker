import React, { useMemo, useState } from 'react';
import {
  BankTransaction,
  CashflowTraceReport,
  ErpCategoryForecastItem,
  ErpStageSnapshot,
  Expense,
  Loan,
  LoanRepayment,
  buildCashflowTraceReport,
  buildErpSpendForecast,
  formatDateIndian,
  formatINR,
  isDebtRepaymentExpense
} from '@expense-tracker/shared';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Compass,
  Filter,
  Landmark,
  Layers,
  PiggyBank,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Wallet
} from 'lucide-react';
import { haptics } from '../../utils/haptics';

interface Props {
  expenses: Expense[];
  bankTransactions: BankTransaction[];
  loanRepayments: LoanRepayment[];
  loans: Loan[];
  erpForecast?: ErpStageSnapshot;
  monthlyIncome: number;
  salaryDay: number;
  targetSavings: number;
}

type TracePreset = 'cycle' | 'month' | '30d' | '90d' | 'custom';

function formatLocalYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysYmd(base: Date, deltaDays: number): string {
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate() + deltaDays);
  return formatLocalYmd(next);
}

function getErpStatusMeta(status: ErpCategoryForecastItem['status']) {
  if (status === 'OVER_PACE') {
    return { label: 'Over Pace', badgeClass: 'badge-soft badge-soft-danger' };
  }
  if (status === 'WATCH') {
    return { label: 'Watch', badgeClass: 'badge-soft badge-soft-warning' };
  }
  return { label: 'On Track', badgeClass: 'badge-soft badge-soft-success' };
}

export const CashflowTraceErpPanel: React.FC<Props> = ({
  expenses,
  bankTransactions,
  loanRepayments,
  loans,
  erpForecast,
  monthlyIncome,
  salaryDay,
  targetSavings
}) => {
  const erp = useMemo<ErpStageSnapshot>(
    () =>
      erpForecast ||
      buildErpSpendForecast({
        expenses,
        bankTransactions,
        loanRepayments,
        loans,
        monthlyIncome,
        salaryDay,
        targetSavings
      }),
    [erpForecast, expenses, bankTransactions, loanRepayments, loans, monthlyIncome, salaryDay, targetSavings]
  );

  const [preset, setPreset] = useState<TracePreset>('cycle');
  const [fromDate, setFromDate] = useState<string>(erp.cycleStartStr);
  const [toDate, setToDate] = useState<string>(erp.cycleEndStr);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const otherCategories = useMemo(() => {
    const names = new Set<string>();
    for (const exp of expenses) {
      if (!isDebtRepaymentExpense(exp) && exp.categoryName) {
        names.add(exp.categoryName);
      }
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [expenses]);

  const applyPreset = (nextPreset: Exclude<TracePreset, 'custom'>) => {
    haptics.light();
    const now = new Date();
    const todayStr = formatLocalYmd(now);
    setPreset(nextPreset);

    if (nextPreset === 'cycle') {
      setFromDate(erp.cycleStartStr);
      setToDate(erp.cycleEndStr);
    } else if (nextPreset === 'month') {
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      setFromDate(formatLocalYmd(monthStart));
      setToDate(todayStr);
    } else if (nextPreset === '30d') {
      setFromDate(addDaysYmd(now, -29));
      setToDate(todayStr);
    } else {
      setFromDate(addDaysYmd(now, -89));
      setToDate(todayStr);
    }
  };

  const resetFilters = () => {
    haptics.light();
    setPreset('cycle');
    setFromDate(erp.cycleStartStr);
    setToDate(erp.cycleEndStr);
    setCategoryFilter('all');
  };

  const trace = useMemo<CashflowTraceReport>(
    () =>
      buildCashflowTraceReport({
        fromDate,
        toDate,
        expenses,
        bankTransactions,
        loanRepayments,
        categoryFilter,
        monthlyIncome,
        salaryDay
      }),
    [fromDate, toDate, expenses, bankTransactions, loanRepayments, categoryFilter, monthlyIncome, salaryDay]
  );

  const toggleCategoryDrilldown = (categoryName: string) => {
    haptics.light();
    setCategoryFilter(prev => (prev === categoryName ? 'all' : categoryName));
  };

  const maxCategoryAmount = trace.otherCategoryBreakdown[0]?.totalAmount || 1;
  const paceUp = erp.paceDiffAmount > 0;
  const paceDown = erp.paceDiffAmount < 0;

  return (
    <div className="d-flex flex-column gap-3">
      {/* 1. DATE-WISE TRACE FILTER FORM */}
      <div className="glass-card p-3 p-md-4">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
          <div>
            <div className="d-flex align-items-center gap-2">
              <div className="p-2 rounded-3 bg-emerald bg-opacity-10 text-emerald">
                <Calendar size={18} />
              </div>
              <div>
                <h5 className="fw-bold text-white mb-0">Date-Wise Cashflow Trace</h5>
                <span className="text-dim fs-8">
                  Salary inflows, loans paid, other spends &amp; retained surplus per day
                </span>
              </div>
            </div>
          </div>
          <span
            className={`badge-soft fs-8 fw-semibold ${
              trace.usedSalaryFallback ? 'badge-soft-warning' : 'badge-soft-success'
            }`}
            title={
              trace.usedSalaryFallback
                ? 'No credit bank transaction recorded in range; showing configured monthly salary baseline'
                : 'Showing actual recorded bank credit inflows'
            }
          >
            {trace.usedSalaryFallback ? 'Cycle Salary Baseline' : 'Bank Credits Live'}
          </span>
        </div>

        {/* Preset Pills */}
        <div className="d-flex flex-wrap gap-1.5 mb-3">
          {(
            [
              { id: 'cycle', label: 'This Cycle' },
              { id: 'month', label: 'This Month' },
              { id: '30d', label: 'Last 30D' },
              { id: '90d', label: '90D Quarter' }
            ] as const
          ).map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => applyPreset(item.id)}
              className={`btn btn-sm rounded-pill px-3 py-1 fs-8 fw-semibold border ${
                preset === item.id
                  ? 'btn-primary text-white border-primary'
                  : 'bg-dark bg-opacity-40 text-dim border-secondary border-opacity-25'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Filter Inputs */}
        <div className="row g-2 align-items-end">
          <div className="col-6 col-md-3">
            <label className="form-label text-dim fs-8 fw-semibold mb-1">From Date</label>
            <input
              type="date"
              className="form-control form-control-sm form-control-custom ios-date-picker"
              value={fromDate}
              onChange={e => {
                setPreset('custom');
                setFromDate(e.target.value);
              }}
            />
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label text-dim fs-8 fw-semibold mb-1">To Date</label>
            <input
              type="date"
              className="form-control form-control-sm form-control-custom ios-date-picker"
              value={toDate}
              onChange={e => {
                setPreset('custom');
                setToDate(e.target.value);
              }}
            />
          </div>
          <div className="col-8 col-md-4">
            <label className="form-label text-dim fs-8 fw-semibold mb-1 d-flex align-items-center gap-1">
              <Filter size={11} /> Other Expense Category
            </label>
            <select
              className="form-select form-select-sm form-control-custom"
              value={categoryFilter}
              onChange={e => {
                haptics.light();
                setCategoryFilter(e.target.value);
              }}
            >
              <option value="all">All Other Categories</option>
              {otherCategories.map(cat => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div className="col-4 col-md-2">
            <button
              type="button"
              onClick={resetFilters}
              className="btn btn-sm w-100 rounded-3 border border-secondary border-opacity-25 text-light d-flex align-items-center justify-content-center gap-1 py-1.5"
              style={{ background: 'rgba(255,255,255,0.05)' }}
            >
              <RotateCcw size={13} />
              <span className="fs-8 fw-semibold">Reset</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. 5-METRIC CASHFLOW WATERFALL SUMMARY */}
      <div className="row g-2">
        <div className="col-6 col-md">
          <div
            className="glass-card p-3 h-100"
            style={{
              background: 'linear-gradient(135deg, rgba(48, 209, 88, 0.12) 0%, rgba(48, 209, 88, 0.03) 100%)',
              borderColor: 'rgba(48, 209, 88, 0.25)'
            }}
          >
            <div className="d-flex justify-content-between align-items-center mb-1">
              <span className="text-emerald fs-8 fw-bold text-uppercase">Salary / Inflow</span>
              <ArrowDownLeft size={14} className="text-emerald" />
            </div>
            <div className="fs-5 fw-bold mono-font text-white">{formatINR(trace.totalSalaryInflow)}</div>
            <div className="text-dim" style={{ fontSize: '11px' }}>
              {trace.loggedBankCreditInflow > 0
                ? `${formatINR(trace.loggedBankCreditInflow)} bank credits`
                : 'Baseline inflow'}
            </div>
          </div>
        </div>

        <div className="col-6 col-md">
          <div
            className="glass-card p-3 h-100"
            style={{
              background: 'linear-gradient(135deg, rgba(168, 85, 247, 0.12) 0%, rgba(168, 85, 247, 0.03) 100%)',
              borderColor: 'rgba(168, 85, 247, 0.25)'
            }}
          >
            <div className="d-flex justify-content-between align-items-center mb-1">
              <span className="text-purple fs-8 fw-bold text-uppercase">Loans Paid</span>
              <Landmark size={14} className="text-purple" />
            </div>
            <div className="fs-5 fw-bold mono-font text-white">{formatINR(trace.totalLoansPaid)}</div>
            <div className="text-dim" style={{ fontSize: '11px' }}>EMIs &amp; repayments</div>
          </div>
        </div>

        <div className="col-6 col-md">
          <div
            className="glass-card p-3 h-100"
            style={{
              background: 'linear-gradient(135deg, rgba(255, 159, 10, 0.12) 0%, rgba(255, 159, 10, 0.03) 100%)',
              borderColor: 'rgba(255, 159, 10, 0.25)'
            }}
          >
            <div className="d-flex justify-content-between align-items-center mb-1">
              <span className="text-warning fs-8 fw-bold text-uppercase">Other Spent</span>
              <ShoppingBag size={14} className="text-warning" />
            </div>
            <div className="fs-5 fw-bold mono-font text-white">{formatINR(trace.totalOtherExpenses)}</div>
            <div className="text-dim" style={{ fontSize: '11px' }}>
              {trace.otherCategoryBreakdown.length} active categor{trace.otherCategoryBreakdown.length === 1 ? 'y' : 'ies'}
            </div>
          </div>
        </div>

        <div className="col-6 col-md">
          <div
            className="glass-card p-3 h-100"
            style={{
              background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.12) 0%, rgba(56, 189, 248, 0.03) 100%)',
              borderColor: 'rgba(56, 189, 248, 0.25)'
            }}
          >
            <div className="d-flex justify-content-between align-items-center mb-1">
              <span className="text-info fs-8 fw-bold text-uppercase">Total Outflow</span>
              <Wallet size={14} className="text-info" />
            </div>
            <div className="fs-5 fw-bold mono-font text-white">{formatINR(trace.totalSpentAll)}</div>
            <div className="text-dim" style={{ fontSize: '11px' }}>Loans + Other</div>
          </div>
        </div>

        <div className="col-12 col-md">
          <div
            className="glass-card p-3 h-100"
            style={{
              background:
                trace.netSaved >= 0
                  ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(16, 185, 129, 0.04) 100%)'
                  : 'linear-gradient(135deg, rgba(255, 69, 58, 0.15) 0%, rgba(255, 69, 58, 0.04) 100%)',
              borderColor: trace.netSaved >= 0 ? 'rgba(16, 185, 129, 0.35)' : 'rgba(255, 69, 58, 0.35)'
            }}
          >
            <div className="d-flex justify-content-between align-items-center mb-1">
              <span
                className={`fs-8 fw-bold text-uppercase ${trace.netSaved >= 0 ? 'text-emerald' : 'text-danger'}`}
              >
                Net Saved
              </span>
              <PiggyBank size={14} className={trace.netSaved >= 0 ? 'text-emerald' : 'text-danger'} />
            </div>
            <div className={`fs-5 fw-bold mono-font ${trace.netSaved >= 0 ? 'text-emerald' : 'text-danger'}`}>
              {formatINR(trace.netSaved)}
            </div>
            <div className="text-dim" style={{ fontSize: '11px' }}>
              {trace.savingsRatePct.toFixed(1)}% retention rate
            </div>
          </div>
        </div>
      </div>

      {/* 3. INSIDE "OTHER EXPENSES" RANKED BREAKDOWN */}
      <div className="glass-card p-3 p-md-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div className="d-flex align-items-center gap-2">
            <div className="p-2 rounded-3 bg-warning bg-opacity-10 text-warning">
              <Layers size={17} />
            </div>
            <div>
              <h6 className="fw-bold text-white mb-0">Inside Other Expenses (Ranked Highest First)</h6>
              <span className="text-dim fs-8">Tap any category to filter the date-wise ledger below</span>
            </div>
          </div>
          {categoryFilter !== 'all' && (
            <button
              type="button"
              className="btn btn-sm btn-outline-warning rounded-pill px-2.5 py-0.5 fs-8"
              onClick={() => setCategoryFilter('all')}
            >
              Clear: {categoryFilter}
            </button>
          )}
        </div>

        {trace.otherCategoryBreakdown.length === 0 ? (
          <div className="p-3 rounded-4 bg-dark bg-opacity-30 text-center text-dim fs-8">
            No variable/other expenses logged between {formatDateIndian(trace.fromDate)} and{' '}
            {formatDateIndian(trace.toDate)}.
          </div>
        ) : (
          <div className="d-flex flex-column gap-2">
            {trace.otherCategoryBreakdown.map((item, idx) => {
              const isSelected = categoryFilter === item.categoryName;
              const barPct = Math.max(4, Math.round((item.totalAmount / maxCategoryAmount) * 100));
              return (
                <button
                  key={item.categoryName}
                  type="button"
                  onClick={() => toggleCategoryDrilldown(item.categoryName)}
                  className="text-start p-2.5 rounded-4 border w-100"
                  style={{
                    background: isSelected ? 'rgba(255, 159, 10, 0.12)' : 'rgba(255, 255, 255, 0.02)',
                    borderColor: isSelected ? 'rgba(255, 159, 10, 0.5)' : 'rgba(255, 255, 255, 0.08)'
                  }}
                >
                  <div className="d-flex justify-content-between align-items-center gap-2 mb-1">
                    <div className="d-flex align-items-center gap-2 min-w-0">
                      <span className="badge-soft badge-soft-info mono-font" style={{ fontSize: '10px' }}>
                        #{idx + 1}
                      </span>
                      <span style={{ fontSize: '1rem' }}>{item.categoryIcon || '📦'}</span>
                      <span className="fw-bold text-white fs-7 text-truncate">{item.categoryName}</span>
                    </div>
                    <div className="text-end flex-shrink-0">
                      <span className="fw-bold mono-font text-white fs-7">{formatINR(item.totalAmount)}</span>
                      <span className="text-dim fs-8 ms-1.5">({item.sharePct.toFixed(0)}%)</span>
                    </div>
                  </div>
                  <div className="progress rounded-pill mb-1.5" style={{ height: '6px', background: 'rgba(255,255,255,0.06)' }}>
                    <div
                      className="progress-bar rounded-pill"
                      style={{
                        width: `${barPct}%`,
                        background: idx === 0 ? '#f59e0b' : 'linear-gradient(90deg, #38bdf8, #818cf8)'
                      }}
                    />
                  </div>
                  <div className="d-flex justify-content-between align-items-center text-dim" style={{ fontSize: '11px' }}>
                    <span className="text-truncate me-2">
                      Top item: <strong className="text-light">{item.topItemDesc}</strong> (
                      {formatINR(item.topItemAmount)})
                    </span>
                    <span className="flex-shrink-0">{item.count} txn</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. ERP / MRP CYCLE-STAGE & SEASONAL FORECAST */}
      <div className="glass-card p-3 p-md-4">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
          <div className="d-flex align-items-center gap-2">
            <div className="p-2 rounded-3 bg-info bg-opacity-10 text-info">
              <Compass size={18} />
            </div>
            <div>
              <h6 className="fw-bold text-white mb-0">ERP Cycle-Stage &amp; MRP Spend Forecast</h6>
              <span className="text-dim fs-8">
                Stage {erp.stageNumber}/4 ({erp.stageLabel}) · Day {erp.dayInCycle} of {erp.totalCycleDays} ·{' '}
                {erp.remainingDays}d left
              </span>
            </div>
          </div>
          <span
            className={`badge-soft fs-8 fw-bold d-inline-flex align-items-center gap-1 ${
              paceUp ? 'badge-soft-danger' : paceDown ? 'badge-soft-success' : 'badge-soft-info'
            }`}
          >
            {paceUp ? <ArrowUpRight size={12} /> : <TrendingUp size={12} />}
            {erp.paceDiffAmount === 0
              ? 'On Last-Cycle Pace'
              : `${paceUp ? '+' : '-'}${formatINR(Math.abs(erp.paceDiffAmount))} (${Math.abs(
                  erp.paceDiffPct
                ).toFixed(0)}%) vs Last @ Day ${erp.dayInCycle}`}
          </span>
        </div>

        {/* This Cycle vs Last Cycle Comparison */}
        <div className="row g-2 mb-3">
          <div className="col-6 col-md-3">
            <div className="p-2.5 rounded-4 bg-dark bg-opacity-40 border border-secondary border-opacity-20 h-100">
              <div className="text-dim fs-8">This Cycle @ Day {erp.dayInCycle}</div>
              <div className="fs-6 fw-bold mono-font text-white">{formatINR(erp.currentCycleOtherSpend)}</div>
            </div>
          </div>
          <div className="col-6 col-md-3">
            <div className="p-2.5 rounded-4 bg-dark bg-opacity-40 border border-secondary border-opacity-20 h-100">
              <div className="text-dim fs-8">Last Cycle @ Day {erp.dayInCycle}</div>
              <div className="fs-6 fw-bold mono-font text-light">{formatINR(erp.lastCycleSameStageSpend)}</div>
            </div>
          </div>
          <div className="col-6 col-md-3">
            <div className="p-2.5 rounded-4 bg-dark bg-opacity-40 border border-secondary border-opacity-20 h-100">
              <div className="text-dim fs-8">Projected Cycle Other</div>
              <div className="fs-6 fw-bold mono-font text-warning">{formatINR(erp.projectedCycleEndOther)}</div>
            </div>
          </div>
          <div className="col-6 col-md-3">
            <div className="p-2.5 rounded-4 bg-dark bg-opacity-40 border border-secondary border-opacity-20 h-100">
              <div className="text-dim fs-8">Projected Cycle Saved</div>
              <div
                className={`fs-6 fw-bold mono-font ${
                  erp.projectedCycleSaved >= 0 ? 'text-emerald' : 'text-danger'
                }`}
              >
                {formatINR(erp.projectedCycleSaved)}
              </div>
            </div>
          </div>
        </div>

        {/* 4-Stage Horizontal Grid */}
        <div className="row g-2 mb-3">
          {erp.stagesSummary.map(st => (
            <div key={st.stageNumber} className="col-6 col-md-3">
              <div
                className="p-2.5 rounded-4 border h-100"
                style={{
                  background: st.isCurrent ? 'rgba(56, 189, 248, 0.1)' : 'rgba(255,255,255,0.02)',
                  borderColor: st.isCurrent ? 'rgba(56, 189, 248, 0.45)' : 'rgba(255,255,255,0.08)'
                }}
              >
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <span className="fw-bold text-white" style={{ fontSize: '11px' }}>
                    {st.label}
                  </span>
                  {st.isCurrent && (
                    <span className="badge-soft badge-soft-info py-0 px-1.5" style={{ fontSize: '9px' }}>
                      NOW
                    </span>
                  )}
                </div>
                <div className="text-dim mb-1" style={{ fontSize: '10px' }}>{st.rangeLabel}</div>
                <div className="d-flex justify-content-between mono-font fs-8">
                  <span className="text-dim">Now:</span>
                  <span className="fw-bold text-white">{formatINR(st.currentSpend)}</span>
                </div>
                <div className="d-flex justify-content-between mono-font fs-8">
                  <span className="text-dim">Last:</span>
                  <span className="text-light">{formatINR(st.lastCycleSpend)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Seasonal Advisory Banner */}
        <div
          className="p-3 rounded-4 mb-3"
          style={{
            background: 'linear-gradient(135deg, rgba(168, 85, 247, 0.12) 0%, rgba(56, 189, 248, 0.06) 100%)',
            border: '1px solid rgba(168, 85, 247, 0.28)'
          }}
        >
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
            <div className="d-flex align-items-center gap-1.5 fw-bold text-white fs-7">
              <Sparkles size={15} className="text-purple" />
              <span>{erp.seasonalContext.title}</span>
            </div>
            <span className="badge-soft badge-soft-info" style={{ fontSize: '10px' }}>
              Seasonal Variance: {erp.seasonalContext.expectedBumpPct >= 0 ? '+' : ''}
              {erp.seasonalContext.expectedBumpPct}%
            </span>
          </div>
          <p className="text-dim fs-8 mb-0">{erp.seasonalContext.advisory}</p>
        </div>

        {/* Top Driver Cap Alert */}
        {erp.topDriver && (
          <div
            className="p-2.5 rounded-4 mb-3 d-flex align-items-center justify-content-between gap-2 flex-wrap"
            style={{
              background: 'rgba(255, 159, 10, 0.1)',
              border: '1px solid rgba(255, 159, 10, 0.3)'
            }}
          >
            <div className="d-flex align-items-center gap-2 fs-8 text-light">
              <AlertTriangle size={15} className="text-warning flex-shrink-0" />
              <span>
                Top Driver: <strong>{erp.topDriver.categoryIcon} {erp.topDriver.categoryName}</strong> ·{' '}
                {formatINR(erp.topDriver.currentStageSpend)} spent vs{' '}
                {formatINR(erp.topDriver.lastCycleStageSpend)} last cycle @ Day {erp.dayInCycle}
              </span>
            </div>
            <span className="badge-soft badge-soft-warning mono-font fs-8 fw-bold">
              MRP Cap &le; {formatINR(erp.topDriver.suggestedCapPerDay)}/day
            </span>
          </div>
        )}

        {/* MRP Category Forecast List (Mobile Cards + Desktop Table) */}
        {erp.categoryForecasts.length > 0 && (
          <>
            <div className="d-md-none d-flex flex-column gap-2">
              {erp.categoryForecasts.slice(0, 8).map(cat => {
                const statusMeta = getErpStatusMeta(cat.status);
                return (
                  <div
                    key={cat.categoryName}
                    className="p-2.5 rounded-4 border border-secondary border-opacity-20 bg-dark bg-opacity-30"
                  >
                    <div className="d-flex justify-content-between align-items-center mb-1.5">
                      <span className="fw-bold text-white fs-7">
                        {cat.categoryIcon || '📦'} {cat.categoryName}
                      </span>
                      <span className={statusMeta.badgeClass} style={{ fontSize: '10px' }}>
                        {statusMeta.label}
                      </span>
                    </div>
                    <div className="row g-1 text-center mono-font" style={{ fontSize: '11px' }}>
                      <div className="col-3">
                        <div className="text-dim">Now</div>
                        <div className="fw-bold text-white">{formatINR(cat.currentStageSpend)}</div>
                      </div>
                      <div className="col-3">
                        <div className="text-dim">Last Stg</div>
                        <div className="text-light">{formatINR(cat.lastCycleStageSpend)}</div>
                      </div>
                      <div className="col-3">
                        <div className="text-dim">Season Est</div>
                        <div className="text-info">{formatINR(cat.seasonalForecast)}</div>
                      </div>
                      <div className="col-3">
                        <div className="text-dim">Cap/Day</div>
                        <div className="text-warning fw-bold">{formatINR(cat.suggestedCapPerDay)}</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="d-none d-md-block table-responsive">
              <table className="table table-dark table-hover align-middle mb-0 fs-8">
                <thead>
                  <tr className="text-dim">
                    <th>Category</th>
                    <th className="text-end">This Stage</th>
                    <th className="text-end">Last @ Stage</th>
                    <th className="text-end">Seasonal Est.</th>
                    <th className="text-end">MRP Cap/Day</th>
                    <th className="text-end">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {erp.categoryForecasts.slice(0, 8).map(cat => {
                    const statusMeta = getErpStatusMeta(cat.status);
                    return (
                      <tr key={cat.categoryName}>
                        <td className="fw-semibold text-white">
                          {cat.categoryIcon || '📦'} {cat.categoryName}
                        </td>
                        <td className="text-end mono-font fw-bold text-white">
                          {formatINR(cat.currentStageSpend)}
                        </td>
                        <td className="text-end mono-font text-dim">
                          {formatINR(cat.lastCycleStageSpend)}
                        </td>
                        <td className="text-end mono-font text-info">
                          {formatINR(cat.seasonalForecast)}
                        </td>
                        <td className="text-end mono-font text-warning fw-bold">
                          &le; {formatINR(cat.suggestedCapPerDay)}/d
                        </td>
                        <td className="text-end">
                          <span className={statusMeta.badgeClass} style={{ fontSize: '10px' }}>
                            {statusMeta.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* 5. COMPLETE DATE-WISE TRACE LEDGER */}
      <div className="glass-card p-3 p-md-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div>
            <h6 className="fw-bold text-white mb-0">Date-Wise Cashflow Ledger</h6>
            <span className="text-dim fs-8">
              Showing {trace.dailyRows.length} active day{trace.dailyRows.length === 1 ? '' : 's'}
              {categoryFilter !== 'all' ? ` · Filtered: ${categoryFilter}` : ''}
            </span>
          </div>
          <span className="badge-soft badge-soft-info mono-font fs-8">
            {formatDateIndian(trace.fromDate)} - {formatDateIndian(trace.toDate)}
          </span>
        </div>

        {trace.dailyRows.length === 0 ? (
          <div className="p-4 rounded-4 bg-dark bg-opacity-30 text-center text-dim fs-8">
            No cashflow activity recorded in this date range/filter.
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="d-md-none d-flex flex-column gap-2">
              {trace.dailyRows.map(row => (
                <div
                  key={row.date}
                  className="p-3 rounded-4 border border-secondary border-opacity-20 bg-dark bg-opacity-35"
                >
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <div>
                      <span className="fw-bold text-white fs-7">{formatDateIndian(row.date)}</span>
                      <span className="text-dim ms-1.5" style={{ fontSize: '11px' }}>
                        ({row.itemsCount} item{row.itemsCount === 1 ? '' : 's'})
                      </span>
                    </div>
                    <div className="text-end">
                      <span
                        className={`fw-bold mono-font fs-7 ${
                          row.dayNetSaved >= 0 ? 'text-emerald' : 'text-danger'
                        }`}
                      >
                        {row.dayNetSaved >= 0 ? '+' : ''}
                        {formatINR(row.dayNetSaved)}
                      </span>
                      <div className="text-dim mono-font" style={{ fontSize: '10px' }}>
                        Cum: {formatINR(row.cumulativeSaved)}
                      </div>
                    </div>
                  </div>

                  <div className="row g-1 text-center mono-font mb-2" style={{ fontSize: '11px' }}>
                    <div className="col-4 p-1.5 rounded-3 bg-dark bg-opacity-40">
                      <div className="text-dim">Salary In</div>
                      <div className="text-emerald fw-bold">{formatINR(row.salaryInflow)}</div>
                    </div>
                    <div className="col-4 p-1.5 rounded-3 bg-dark bg-opacity-40">
                      <div className="text-dim">Loans Paid</div>
                      <div className="text-purple fw-bold">{formatINR(row.loansPaid)}</div>
                    </div>
                    <div className="col-4 p-1.5 rounded-3 bg-dark bg-opacity-40">
                      <div className="text-dim">Other</div>
                      <div className="text-warning fw-bold">{formatINR(row.otherExpenses)}</div>
                    </div>
                  </div>

                  {(row.topCategory || row.loanNote || row.salaryNote) && (
                    <div className="text-dim d-flex flex-column gap-0.5" style={{ fontSize: '11px' }}>
                      {row.salaryNote && <div className="text-emerald">Credit: {row.salaryNote}</div>}
                      {row.loanNote && <div className="text-purple">Loan: {row.loanNote}</div>}
                      {row.topCategory && (
                        <div>
                          Top Other: <strong className="text-light">{row.topCategoryIcon} {row.topCategory}</strong>
                          {row.topItemDesc ? ` — ${row.topItemDesc} (${formatINR(row.topItemAmount)})` : ''}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="d-none d-md-block table-responsive">
              <table className="table table-dark table-hover align-middle mb-0 fs-8">
                <thead>
                  <tr className="text-dim">
                    <th>Date</th>
                    <th className="text-end">Salary In</th>
                    <th className="text-end">Loans Paid</th>
                    <th className="text-end">Other Spent</th>
                    <th>Top Category &amp; Note</th>
                    <th className="text-end">Day Net</th>
                    <th className="text-end">Cum. Saved</th>
                  </tr>
                </thead>
                <tbody>
                  {trace.dailyRows.map(row => (
                    <tr key={row.date}>
                      <td className="fw-semibold text-white text-nowrap">{formatDateIndian(row.date)}</td>
                      <td className="text-end mono-font text-emerald">
                        {row.salaryInflow > 0 ? formatINR(row.salaryInflow) : '—'}
                      </td>
                      <td className="text-end mono-font text-purple">
                        {row.loansPaid > 0 ? formatINR(row.loansPaid) : '—'}
                      </td>
                      <td className="text-end mono-font text-warning fw-semibold">
                        {row.otherExpenses > 0 ? formatINR(row.otherExpenses) : '—'}
                      </td>
                      <td>
                        {row.topCategory ? (
                          <div>
                            <span className="text-white fw-semibold">
                              {row.topCategoryIcon} {row.topCategory}
                            </span>
                            {row.topItemDesc && (
                              <span className="text-dim ms-1">
                                ({row.topItemDesc}: {formatINR(row.topItemAmount)})
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-dim">{row.loanNote || row.salaryNote || '—'}</span>
                        )}
                      </td>
                      <td
                        className={`text-end mono-font fw-bold ${
                          row.dayNetSaved >= 0 ? 'text-emerald' : 'text-danger'
                        }`}
                      >
                        {row.dayNetSaved >= 0 ? '+' : ''}
                        {formatINR(row.dayNetSaved)}
                      </td>
                      <td className="text-end mono-font text-light">{formatINR(row.cumulativeSaved)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
