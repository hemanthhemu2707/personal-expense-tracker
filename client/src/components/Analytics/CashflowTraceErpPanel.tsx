import React, { useMemo, useState } from 'react';
import {
  BankTransaction,
  CashflowTraceReport,
  ErpCategoryForecastItem,
  ErpStageSnapshot,
  Expense,
  Loan,
  LoanRepayment,
  PlannedEvent,
  buildCashflowTraceReport,
  buildErpSpendForecast,
  formatDateIndian,
  formatINR,
  isDebtRepaymentExpense,
  isExternalCreditInflow
} from '@expense-tracker/shared';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronRight,
  Compass,
  Download,
  FileText,
  Filter,
  Landmark,
  Layers,
  PiggyBank,
  RotateCcw,
  ShoppingBag,
  Sliders,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X
} from 'lucide-react';
import { haptics } from '../../utils/haptics';
import { api } from '../../services/api';
import { exportTraceStatementPDF, exportTraceToCSV } from '../../services/exportService';
import { MobileBottomSheet } from '../Layout/MobileBottomSheet';

interface Props {
  expenses: Expense[];
  bankTransactions: BankTransaction[];
  loanRepayments: LoanRepayment[];
  loans: Loan[];
  plannedEvents?: PlannedEvent[];
  erpForecast?: ErpStageSnapshot;
  monthlyIncome: number;
  salaryDay: number;
  targetSavings: number;
  onRefresh?: () => void | Promise<void>;
  onDeleteExpense?: (id: number) => void;
  onOpenSavingsGoals?: () => void;
  onOpenDebtSimulator?: () => void;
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

const MiniSparkline: React.FC<{ series?: number[]; trend?: 'UP' | 'DOWN' | 'FLAT' }> = ({
  series = [],
  trend = 'FLAT'
}) => {
  const pts = series.length >= 2 ? series : [0, 0];
  const maxVal = Math.max(...pts, 1);
  const w = 54;
  const h = 18;
  const stepX = w / Math.max(1, pts.length - 1);
  const coords = pts.map((v, idx) => {
    const x = Math.round(idx * stepX);
    const y = Math.round(h - 3 - ((v / maxVal) * (h - 6)));
    return `${x},${y}`;
  });
  const strokeColor = trend === 'UP' ? '#f87171' : trend === 'DOWN' ? '#34d399' : '#38bdf8';

  return (
    <div className="d-inline-flex align-items-center gap-1" title={`Recent cycles: ${pts.map(v => formatINR(v)).join(' -> ')}`}>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={coords.join(' ')}
        />
      </svg>
      {trend === 'UP' ? (
        <TrendingUp size={11} className="text-danger" />
      ) : trend === 'DOWN' ? (
        <TrendingDown size={11} className="text-emerald" />
      ) : null}
    </div>
  );
};

export const CashflowTraceErpPanel: React.FC<Props> = ({
  expenses,
  bankTransactions,
  loanRepayments,
  loans,
  plannedEvents = [],
  erpForecast,
  monthlyIncome,
  salaryDay,
  targetSavings,
  onRefresh,
  onDeleteExpense,
  onOpenSavingsGoals,
  onOpenDebtSimulator
}) => {
  const erp = useMemo<ErpStageSnapshot>(
    () =>
      erpForecast ||
      buildErpSpendForecast({
        expenses,
        bankTransactions,
        loanRepayments,
        loans,
        plannedEvents,
        monthlyIncome,
        salaryDay,
        targetSavings
      }),
    [
      erpForecast,
      expenses,
      bankTransactions,
      loanRepayments,
      loans,
      plannedEvents,
      monthlyIncome,
      salaryDay,
      targetSavings
    ]
  );

  const [preset, setPreset] = useState<TracePreset>('cycle');
  const [fromDate, setFromDate] = useState<string>(erp.cycleStartStr);
  const [toDate, setToDate] = useState<string>(erp.cycleEndStr);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  // What-If Cap Adherence Simulator (0 - 100%)
  const [capAdherencePct, setCapAdherencePct] = useState<number>(80);

  // Sync MRP Category Budgets confirmation
  const [budgetsSyncedToast, setBudgetsSyncedToast] = useState<boolean>(false);

  // Selected Day Drill-Down Sheet
  const [selectedDayDate, setSelectedDayDate] = useState<string | null>(null);

  // Planned Event Creation Sheet
  const [isAddEventOpen, setIsAddEventOpen] = useState(false);
  const [eventTitle, setEventTitle] = useState('');
  const [eventDate, setEventDate] = useState(() => formatLocalYmd(new Date()));
  const [eventAmount, setEventAmount] = useState('');
  const [eventCategory, setEventCategory] = useState('Planned Event');
  const [eventNotes, setEventNotes] = useState('');
  const [isSavingEvent, setIsSavingEvent] = useState(false);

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

  // What-If potential savings unlocked when adhering to MRP category caps
  const maxRecoverableSpend = useMemo(() => {
    const rawDiff = erp.categoryForecasts.reduce((sum, cat) => {
      const targetEnd = Math.max(cat.currentStageSpend, Math.min(cat.seasonalForecast, cat.budgetTarget));
      return sum + Math.max(0, cat.seasonalForecast - targetEnd);
    }, 0);
    if (rawDiff > 0) return Math.round(rawDiff);
    if (erp.remainingDays > 0 && erp.currentCycleOtherSpend > 0) {
      return Math.round(erp.projectedCycleEndOther * 0.12);
    }
    return 0;
  }, [erp]);

  const simulatedExtraSaved = Math.round((maxRecoverableSpend * capAdherencePct) / 100);
  const simulatedCycleSaved = erp.projectedCycleSaved + simulatedExtraSaved;

  // Sync ERP Category Targets directly to localStorage Monthly Category Caps
  const handleSyncMrpBudgets = () => {
    haptics.success();
    try {
      const saved = localStorage.getItem('finTracker_category_caps_v1');
      const existing: Record<string, number> = saved ? JSON.parse(saved) : {};
      const nextCaps = { ...existing };
      for (const cat of erp.categoryForecasts) {
        if (cat.budgetTarget > 0) {
          nextCaps[cat.categoryName] = Math.round(cat.budgetTarget);
        }
      }
      localStorage.setItem('finTracker_category_caps_v1', JSON.stringify(nextCaps));
      window.dispatchEvent(new Event('finTracker:categoryCapsUpdated'));
      setBudgetsSyncedToast(true);
      setTimeout(() => setBudgetsSyncedToast(false), 3000);
    } catch {}
  };

  const handleCreatePlannedEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(eventAmount);
    if (!eventTitle.trim() || !eventDate || amt <= 0) return;
    setIsSavingEvent(true);
    try {
      await api.createPlannedEvent({
        title: eventTitle.trim(),
        eventDate,
        estimatedAmount: amt,
        categoryName: eventCategory.trim() || 'Planned Event',
        notes: eventNotes.trim() || undefined
      });
      haptics.success();
      setIsAddEventOpen(false);
      setEventTitle('');
      setEventAmount('');
      setEventNotes('');
      await onRefresh?.();
    } catch (err) {
      console.error('Failed to add planned event:', err);
    } finally {
      setIsSavingEvent(false);
    }
  };

  const handleTogglePlannedEvent = async (ev: PlannedEvent) => {
    haptics.light();
    try {
      await api.togglePlannedEvent(ev.id, !ev.isCompleted);
      await onRefresh?.();
    } catch {}
  };

  const handleDeletePlannedEvent = async (id: number) => {
    haptics.light();
    try {
      await api.deletePlannedEvent(id);
      await onRefresh?.();
    } catch {}
  };

  // Detailed Drill-Down Items for Selected Date
  const dayDrilldown = useMemo(() => {
    if (!selectedDayDate) return null;
    const dayExpenses = expenses.filter(e => e.isActive && (e.expenseDate || '').slice(0, 10) === selectedDayDate);
    const dayDebtExpenses = dayExpenses.filter(isDebtRepaymentExpense);
    const dayOtherExpenses = dayExpenses.filter(
      e => !isDebtRepaymentExpense(e) && (categoryFilter === 'all' || e.categoryName === categoryFilter)
    );
    const dayCredits = bankTransactions.filter(
      t => (t.transactionDate || t.createdAt || '').slice(0, 10) === selectedDayDate && isExternalCreditInflow(t)
    );
    const dayRepayments = loanRepayments.filter(
      r => r.direction !== 'LENT' && (r.paymentDate || '').slice(0, 10) === selectedDayDate
    );
    const summaryRow = trace.dailyRows.find(r => r.date === selectedDayDate);

    return {
      date: selectedDayDate,
      summaryRow,
      dayOtherExpenses,
      dayDebtExpenses,
      dayCredits,
      dayRepayments
    };
  }, [selectedDayDate, expenses, bankTransactions, loanRepayments, categoryFilter, trace.dailyRows]);

  const toggleCategoryDrilldown = (categoryName: string) => {
    haptics.light();
    setCategoryFilter(prev => (prev === categoryName ? 'all' : categoryName));
  };

  const maxCategoryAmount = trace.otherCategoryBreakdown[0]?.totalAmount || 1;
  const paceUp = erp.paceDiffAmount > 0;
  const paceDown = erp.paceDiffAmount < 0;

  return (
    <div className="d-flex flex-column gap-3">
      {/* 1. DATE-WISE TRACE FILTER & EXPORT FORM */}
      <div className="glass-card p-3 p-md-4">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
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

          <div className="d-flex flex-wrap align-items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                haptics.light();
                exportTraceToCSV(trace, categoryFilter);
              }}
              className="btn btn-sm btn-outline-success rounded-pill px-2.5 py-1 fs-8 fw-semibold d-flex align-items-center gap-1"
              title="Download filtered cashflow trace CSV"
            >
              <Download size={12} />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.light();
                exportTraceStatementPDF(trace, erp, categoryFilter);
              }}
              className="btn btn-sm btn-outline-info rounded-pill px-2.5 py-1 fs-8 fw-semibold d-flex align-items-center gap-1"
              title="Download date-range PDF statement"
            >
              <FileText size={12} />
              <span>PDF</span>
            </button>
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
              {trace.usedSalaryFallback ? 'Salary Baseline' : 'Bank Credits Live'}
            </span>
          </div>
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

      {/* 4. ERP / MRP CYCLE-STAGE, MULTI-CYCLE SPARKLINES, WHAT-IF & BUDGET SYNC */}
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

          <div className="d-flex flex-wrap align-items-center gap-1.5">
            {erp.categoryForecasts.length > 0 && (
              <button
                type="button"
                onClick={handleSyncMrpBudgets}
                className={`btn btn-sm rounded-pill px-2.5 py-1 fs-8 fw-semibold d-flex align-items-center gap-1 ${
                  budgetsSyncedToast ? 'btn-success text-white' : 'btn-outline-info'
                }`}
                title="Apply ERP category targets to monthly budget alerts"
              >
                {budgetsSyncedToast ? <CheckCircle2 size={12} /> : <Sliders size={12} />}
                <span>{budgetsSyncedToast ? 'Budgets Synced!' : 'Sync MRP Budgets'}</span>
              </button>
            )}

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
              <div className="text-dim fs-8">
                Projected Saved {(erp.plannedEventsInCycleTotal || 0) > 0 ? '(After Planned)' : ''}
              </div>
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

        {/* Interactive What-If Cap Simulator + Action Shortcuts */}
        <div
          className="p-3 rounded-4 mb-3"
          style={{
            background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.11) 0%, rgba(56, 189, 248, 0.05) 100%)',
            border: '1px solid rgba(16, 185, 129, 0.3)'
          }}
        >
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
            <div>
              <div className="fw-bold text-white fs-7 d-flex align-items-center gap-1.5">
                <PiggyBank size={15} className="text-emerald" />
                <span>What-If MRP Cap Simulator</span>
              </div>
              <span className="text-dim fs-8">
                Follow suggested daily caps ({capAdherencePct}%) for remaining {erp.remainingDays} days
              </span>
            </div>
            <div className="text-end">
              <div className="mono-font fw-bold text-emerald fs-6">
                +{formatINR(simulatedExtraSaved)} unlocked
              </div>
              <div className="text-dim mono-font" style={{ fontSize: '11px' }}>
                Cycle Saved: {formatINR(simulatedCycleSaved)}
              </div>
            </div>
          </div>

          <input
            type="range"
            min={0}
            max={100}
            step={10}
            value={capAdherencePct}
            onChange={e => setCapAdherencePct(Number(e.target.value))}
            className="form-range mb-2"
            aria-label="MRP cap adherence percentage"
          />

          <div className="d-flex flex-wrap gap-2 justify-content-between align-items-center">
            <span className="text-dim" style={{ fontSize: '11px' }}>
              Put extra surplus to work immediately:
            </span>
            <div className="d-flex flex-wrap gap-1.5">
              {onOpenSavingsGoals && (
                <button
                  type="button"
                  onClick={() => {
                    haptics.light();
                    onOpenSavingsGoals();
                  }}
                  className="btn btn-sm btn-outline-success rounded-pill px-2.5 py-1 fs-8 fw-semibold"
                >
                  Move to Savings Goal →
                </button>
              )}
              {onOpenDebtSimulator && (
                <button
                  type="button"
                  onClick={() => {
                    haptics.light();
                    onOpenDebtSimulator();
                  }}
                  className="btn btn-sm btn-outline-info rounded-pill px-2.5 py-1 fs-8 fw-semibold"
                >
                  Simulate Debt Prepay →
                </button>
              )}
            </div>
          </div>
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

        {/* MRP Category Forecast List (with 3-Cycle Sparklines) */}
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
                    <div className="d-flex justify-content-between align-items-center mb-1.5 gap-2">
                      <span className="fw-bold text-white fs-7 text-truncate">
                        {cat.categoryIcon || '📦'} {cat.categoryName}
                      </span>
                      <div className="d-flex align-items-center gap-2 flex-shrink-0">
                        <MiniSparkline series={cat.cycleSeries} trend={cat.cycleTrend} />
                        <span className={statusMeta.badgeClass} style={{ fontSize: '10px' }}>
                          {statusMeta.label}
                        </span>
                      </div>
                    </div>
                    <div className="row g-1 text-center mono-font" style={{ fontSize: '11px' }}>
                      <div className="col-3">
                        <div className="text-dim">Now</div>
                        <div className="fw-bold text-white">{formatINR(cat.currentStageSpend)}</div>
                      </div>
                      <div className="col-3">
                        <div className="text-dim">3-Cyc Avg</div>
                        <div className="text-light">{formatINR(cat.last3CyclesAvg || cat.lastCycleFullSpend)}</div>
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
                    <th>3-Cycle Trend</th>
                    <th className="text-end">This Stage</th>
                    <th className="text-end">Last @ Stage</th>
                    <th className="text-end">3-Cyc Avg</th>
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
                        <td>
                          <MiniSparkline series={cat.cycleSeries} trend={cat.cycleTrend} />
                        </td>
                        <td className="text-end mono-font fw-bold text-white">
                          {formatINR(cat.currentStageSpend)}
                        </td>
                        <td className="text-end mono-font text-dim">
                          {formatINR(cat.lastCycleStageSpend)}
                        </td>
                        <td className="text-end mono-font text-light">
                          {formatINR(cat.last3CyclesAvg || cat.lastCycleFullSpend)}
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

      {/* 5. PERSONAL PLANNED EVENTS CALENDAR (CUSTOM ERP SPIKES) */}
      <div className="glass-card p-3 p-md-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div className="d-flex align-items-center gap-2">
            <div className="p-2 rounded-3 bg-purple bg-opacity-10 text-purple">
              <CalendarPlus size={17} />
            </div>
            <div>
              <h6 className="fw-bold text-white mb-0">Planned Events &amp; Custom ERP Reserves</h6>
              <span className="text-dim fs-8">
                Log upcoming spikes (insurance, gifts, trips) so ERP reserves cash before they hit
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              haptics.light();
              setIsAddEventOpen(true);
            }}
            className="btn btn-sm btn-primary rounded-pill px-3 py-1 fs-8 fw-semibold d-flex align-items-center gap-1"
          >
            <CalendarPlus size={13} />
            <span>Plan Event</span>
          </button>
        </div>

        {(erp.plannedEventsInCycleTotal || 0) > 0 && (
          <div
            className="p-2.5 rounded-4 mb-2.5 d-flex justify-content-between align-items-center flex-wrap gap-2 fs-8"
            style={{
              background: 'rgba(168, 85, 247, 0.1)',
              border: '1px solid rgba(168, 85, 247, 0.28)'
            }}
          >
            <span className="text-light">
              Reserved for upcoming events in this cycle:{' '}
              <strong className="text-purple mono-font">{formatINR(erp.plannedEventsInCycleTotal || 0)}</strong>
            </span>
            <span className="badge-soft badge-soft-info mono-font">
              Adjusted Safe Spend: {formatINR(erp.recommendedCycleCapAdjust || 0)}/day
            </span>
          </div>
        )}

        {plannedEvents.length === 0 ? (
          <div className="p-3 rounded-4 bg-dark bg-opacity-30 text-center text-dim fs-8">
            No upcoming planned expenses added yet. Tap <strong>Plan Event</strong> to reserve future renewals or events.
          </div>
        ) : (
          <div className="d-flex flex-column gap-2">
            {plannedEvents.map(ev => (
              <div
                key={ev.id}
                className="p-2.5 rounded-4 border border-secondary border-opacity-20 bg-dark bg-opacity-30 d-flex justify-content-between align-items-center gap-2"
                style={{ opacity: ev.isCompleted ? 0.6 : 1 }}
              >
                <div className="d-flex align-items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => handleTogglePlannedEvent(ev)}
                    className={`btn btn-sm rounded-circle p-1 d-flex align-items-center justify-content-center ${
                      ev.isCompleted ? 'btn-success text-white' : 'btn-outline-secondary text-dim'
                    }`}
                    style={{ width: '26px', height: '26px' }}
                    title={ev.isCompleted ? 'Mark upcoming' : 'Mark completed'}
                  >
                    <Check size={13} />
                  </button>
                  <div className="min-w-0">
                    <div
                      className={`fw-bold text-white fs-7 text-truncate ${
                        ev.isCompleted ? 'text-decoration-line-through' : ''
                      }`}
                    >
                      {ev.title}
                    </div>
                    <div className="text-dim" style={{ fontSize: '11px' }}>
                      {formatDateIndian(ev.eventDate)} · {ev.categoryName}
                      {ev.notes ? ` · ${ev.notes}` : ''}
                    </div>
                  </div>
                </div>
                <div className="d-flex align-items-center gap-2 flex-shrink-0">
                  <span className="mono-font fw-bold text-purple fs-7">{formatINR(ev.estimatedAmount)}</span>
                  <button
                    type="button"
                    onClick={() => handleDeletePlannedEvent(ev.id)}
                    className="btn btn-sm btn-link text-danger p-1"
                    title="Delete planned event"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 6. COMPLETE DATE-WISE TRACE LEDGER (TAP ANY DAY TO DRILL DOWN) */}
      <div className="glass-card p-3 p-md-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div>
            <h6 className="fw-bold text-white mb-0">Date-Wise Cashflow Ledger</h6>
            <span className="text-dim fs-8">
              Showing {trace.dailyRows.length} active day{trace.dailyRows.length === 1 ? '' : 's'}
              {categoryFilter !== 'all' ? ` · Filtered: ${categoryFilter}` : ''} · Tap any day for full breakdown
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
                <button
                  key={row.date}
                  type="button"
                  onClick={() => {
                    haptics.light();
                    setSelectedDayDate(row.date);
                  }}
                  className="text-start p-3 rounded-4 border border-secondary border-opacity-20 bg-dark bg-opacity-35 w-100"
                >
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <div className="d-flex align-items-center gap-1.5">
                      <span className="fw-bold text-white fs-7">{formatDateIndian(row.date)}</span>
                      <span className="text-dim" style={{ fontSize: '11px' }}>
                        ({row.itemsCount} item{row.itemsCount === 1 ? '' : 's'})
                      </span>
                      <ChevronRight size={14} className="text-dim" />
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
                </button>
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
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {trace.dailyRows.map(row => (
                    <tr
                      key={row.date}
                      onClick={() => {
                        haptics.light();
                        setSelectedDayDate(row.date);
                      }}
                      style={{ cursor: 'pointer' }}
                    >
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
                      <td className="text-end text-dim">
                        <ChevronRight size={14} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* MOBILE BOTTOM SHEET: FULL DAY DRILL-DOWN */}
      <MobileBottomSheet
        isOpen={Boolean(dayDrilldown)}
        onClose={() => setSelectedDayDate(null)}
        desktopMaxWidth="620px"
      >
        {dayDrilldown && (
          <div className="px-3 pb-4 d-flex flex-column gap-3 overflow-y-auto" style={{ maxHeight: '78vh' }}>
            <div className="d-flex justify-content-between align-items-center border-bottom border-secondary border-opacity-25 pb-2">
              <div>
                <h6 className="fw-bold text-white mb-0">
                  Cashflow Breakdown · {formatDateIndian(dayDrilldown.date)}
                </h6>
                <span className="text-dim fs-8">
                  Day Net:{' '}
                  <strong className={(dayDrilldown.summaryRow?.dayNetSaved || 0) >= 0 ? 'text-emerald' : 'text-danger'}>
                    {formatINR(dayDrilldown.summaryRow?.dayNetSaved || 0)}
                  </strong>
                </span>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-link text-dim p-1"
                onClick={() => setSelectedDayDate(null)}
                aria-label="Close day details"
              >
                <X size={18} />
              </button>
            </div>

            {dayDrilldown.dayCredits.length > 0 && (
              <div>
                <div className="text-emerald fs-8 fw-bold text-uppercase mb-1.5">Salary &amp; Bank Inflows</div>
                <div className="d-flex flex-column gap-1.5">
                  {dayDrilldown.dayCredits.map(tx => (
                    <div
                      key={tx.id}
                      className="p-2.5 rounded-3 bg-dark bg-opacity-40 border border-success border-opacity-25 d-flex justify-content-between align-items-center"
                    >
                      <div>
                        <div className="fw-semibold text-white fs-8">{tx.sourceOrRecipient}</div>
                        <div className="text-dim" style={{ fontSize: '11px' }}>
                          {tx.category} {tx.notes ? `· ${tx.notes}` : ''}
                        </div>
                      </div>
                      <span className="mono-font fw-bold text-emerald fs-7">+{formatINR(tx.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(dayDrilldown.dayRepayments.length > 0 || dayDrilldown.dayDebtExpenses.length > 0) && (
              <div>
                <div className="text-purple fs-8 fw-bold text-uppercase mb-1.5">Loans &amp; Debt Payments</div>
                <div className="d-flex flex-column gap-1.5">
                  {dayDrilldown.dayRepayments.map(rep => (
                    <div
                      key={`rep-${rep.id}`}
                      className="p-2.5 rounded-3 bg-dark bg-opacity-40 border border-secondary border-opacity-25 d-flex justify-content-between align-items-center"
                    >
                      <div>
                        <div className="fw-semibold text-white fs-8">{rep.loanName || 'Loan Repayment'}</div>
                        <div className="text-dim" style={{ fontSize: '11px' }}>
                          {rep.repaymentType} {rep.notes ? `· ${rep.notes}` : ''}
                        </div>
                      </div>
                      <span className="mono-font fw-bold text-purple fs-7">-{formatINR(rep.totalPaid)}</span>
                    </div>
                  ))}
                  {dayDrilldown.dayDebtExpenses.map(exp => (
                    <div
                      key={`dexp-${exp.id}`}
                      className="p-2.5 rounded-3 bg-dark bg-opacity-40 border border-secondary border-opacity-25 d-flex justify-content-between align-items-center gap-2"
                    >
                      <div className="min-w-0">
                        <div className="fw-semibold text-white fs-8 text-truncate">
                          {exp.categoryIcon || '🏦'} {exp.description || exp.categoryName}
                        </div>
                        <div className="text-dim" style={{ fontSize: '11px' }}>
                          {exp.categoryName} · {exp.paymentMethodName || 'UPI'}
                        </div>
                      </div>
                      <div className="d-flex align-items-center gap-2 flex-shrink-0">
                        <span className="mono-font fw-bold text-purple fs-7">-{formatINR(exp.amount)}</span>
                        {onDeleteExpense && (
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteExpense(exp.id);
                              setSelectedDayDate(null);
                            }}
                            className="btn btn-sm btn-link text-danger p-0"
                            title="Delete transaction"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="text-warning fs-8 fw-bold text-uppercase mb-1.5">
                Other Expenses ({dayDrilldown.dayOtherExpenses.length})
              </div>
              {dayDrilldown.dayOtherExpenses.length === 0 ? (
                <div className="p-3 rounded-3 bg-dark bg-opacity-30 text-center text-dim fs-8">
                  No variable expenses recorded on this date.
                </div>
              ) : (
                <div className="d-flex flex-column gap-1.5">
                  {dayDrilldown.dayOtherExpenses.map(exp => (
                    <div
                      key={exp.id}
                      className="p-2.5 rounded-3 bg-dark bg-opacity-40 border border-secondary border-opacity-25 d-flex justify-content-between align-items-center gap-2"
                    >
                      <div className="min-w-0">
                        <div className="fw-semibold text-white fs-8 text-truncate">
                          {exp.categoryIcon || '📦'} {exp.description || exp.categoryName}
                        </div>
                        <div className="text-dim" style={{ fontSize: '11px' }}>
                          {exp.categoryName} · {exp.paymentMethodName || 'UPI'}
                          {exp.bankName ? ` · ${exp.bankName}` : ''}
                        </div>
                      </div>
                      <div className="d-flex align-items-center gap-2 flex-shrink-0">
                        <span className="mono-font fw-bold text-warning fs-7">-{formatINR(exp.amount)}</span>
                        {onDeleteExpense && (
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteExpense(exp.id);
                              setSelectedDayDate(null);
                            }}
                            className="btn btn-sm btn-link text-danger p-0"
                            title="Delete transaction"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </MobileBottomSheet>

      {/* MOBILE BOTTOM SHEET: ADD PLANNED EVENT */}
      <MobileBottomSheet
        isOpen={isAddEventOpen}
        onClose={() => setIsAddEventOpen(false)}
        desktopMaxWidth="480px"
      >
        <form onSubmit={handleCreatePlannedEvent} className="px-3 pb-4 d-flex flex-column gap-3">
          <div className="d-flex justify-content-between align-items-center border-bottom border-secondary border-opacity-25 pb-2">
            <h6 className="fw-bold text-white mb-0">Add Planned Expense / Spike</h6>
            <button
              type="button"
              className="btn btn-sm btn-link text-dim p-1"
              onClick={() => setIsAddEventOpen(false)}
            >
              <X size={18} />
            </button>
          </div>

          <div>
            <label className="form-label text-dim fs-8 fw-semibold mb-1">Event / Bill Title</label>
            <input
              type="text"
              className="form-control form-control-custom"
              placeholder="e.g., Car Insurance Renewal, Goa Trip, Gift"
              value={eventTitle}
              onChange={e => setEventTitle(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="row g-2">
            <div className="col-6">
              <label className="form-label text-dim fs-8 fw-semibold mb-1">Target Date</label>
              <input
                type="date"
                className="form-control form-control-custom ios-date-picker"
                value={eventDate}
                onChange={e => setEventDate(e.target.value)}
                required
              />
            </div>
            <div className="col-6">
              <label className="form-label text-dim fs-8 fw-semibold mb-1">Estimated Amount (₹)</label>
              <input
                type="number"
                min={1}
                step="any"
                inputMode="decimal"
                className="form-control form-control-custom mono-font"
                placeholder="5000"
                value={eventAmount}
                onChange={e => setEventAmount(e.target.value)}
                required
              />
            </div>
          </div>

          <div>
            <label className="form-label text-dim fs-8 fw-semibold mb-1">Category</label>
            <select
              className="form-select form-control-custom"
              value={eventCategory}
              onChange={e => setEventCategory(e.target.value)}
            >
              <option value="Planned Event">Planned Event</option>
              {otherCategories.map(c => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="form-label text-dim fs-8 fw-semibold mb-1">Notes (Optional)</label>
            <input
              type="text"
              className="form-control form-control-custom"
              placeholder="Any details or policy number"
              value={eventNotes}
              onChange={e => setEventNotes(e.target.value)}
            />
          </div>

          <button
            type="submit"
            disabled={isSavingEvent}
            className="btn btn-primary rounded-4 py-2.5 fw-bold w-100"
          >
            {isSavingEvent ? 'Saving Reserve...' : 'Save & Reserve in ERP'}
          </button>
        </form>
      </MobileBottomSheet>
    </div>
  );
};
