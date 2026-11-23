import React, { useState } from 'react';
import { TargetMetrics, BankAccount, formatINR, formatDateIndian, WeeklyCycleBucket } from '@expense-tracker/shared';
import {
  Wallet,
  Landmark,
  CreditCard,
  PiggyBank,
  Calendar,
  Compass,
  ArrowUpRight,
  TrendingDown,
  Edit2,
  Check,
  X,
  Sliders,
  Shield,
  Clock,
  Building2,
  Sparkles,
  ArrowDownLeft,
  ArrowLeftRight,
  Plus,
  ChevronDown,
  ChevronUp,
  BarChart3
} from 'lucide-react';

interface Props {
  metrics: TargetMetrics;
  bankAccounts?: BankAccount[];
  onUpdateIncome: (newIncome: number) => Promise<void>;
  onOpenBudgetConfig?: () => void;
  onOpenCreditMoney?: (bankId?: number) => void;
  onOpenBankAction?: (tab?: 'transfer' | 'credit' | 'reconcile' | 'history' | 'add', bankId?: number) => void;
  onOpenPaydayAllocation?: () => void;
}

export const getOrdinalSuffix = (day: number) => {
  if (day >= 11 && day <= 13) return `${day}th`;
  switch (day % 10) {
    case 1: return `${day}st`;
    case 2: return `${day}nd`;
    case 3: return `${day}rd`;
    default: return `${day}th`;
  }
};

export const MetricsGrid: React.FC<Props> = ({
  metrics,
  bankAccounts,
  onUpdateIncome,
  onOpenBudgetConfig,
  onOpenCreditMoney,
  onOpenBankAction,
  onOpenPaydayAllocation
}) => {
  const [isEditingIncome, setIsEditingIncome] = useState(false);
  const [tempIncome, setTempIncome] = useState(metrics.monthlyIncome.toString());
  const [isSaving, setIsSaving] = useState(false);
  const [showWeeklySplit, setShowWeeklySplit] = useState(false);

  const handleSaveIncome = async () => {
    const val = parseFloat(tempIncome);
    if (!isNaN(val) && val > 0) {
      setIsSaving(true);
      await onUpdateIncome(val);
      setIsSaving(false);
      setIsEditingIncome(false);
    }
  };

  const safeBalance = Math.max(0, metrics.safeVariablePool - metrics.spentThisMonth);
  const remainingDaysToSalary = metrics.salaryCycle?.remainingDaysToSalary || metrics.remainingDaysInMonth;
  const nextSalaryDateStr = metrics.salaryCycle?.nextSalaryDateStr;

  // Strictly dynamic bank accounts from DB
  const accounts = bankAccounts || [];

  const totalLiquid = accounts.reduce((sum, a) => sum + Number(a.currentBalance || 0), 0);

  return (
    <div className="mb-4">
      {/* Salary Cycle & Budget Mode Quick Bar */}
      <div className="glass-card p-3 mb-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <div className="p-2 rounded-3 bg-emerald bg-opacity-10 text-emerald">
            <Clock size={16} />
          </div>
          <div>
            <div className="d-flex align-items-center gap-2">
              <span className="text-white fw-bold fs-7">
                Salary Day: {getOrdinalSuffix(metrics.salaryDay || 1)} of Month
              </span>
              <span className="badge-soft badge-soft-success fs-8 fw-bold">
                {remainingDaysToSalary} days to next salary
              </span>
            </div>
            <span className="text-dim fs-8">
              Cycle: {metrics.salaryCycle ? `${formatDateIndian(metrics.salaryCycle.cycleStartStr)} → ${formatDateIndian(metrics.salaryCycle.cycleEndStr)}` : 'Current Month'}
              {nextSalaryDateStr ? ` • Next Payday: ${formatDateIndian(nextSalaryDateStr)}` : ''}
            </span>
          </div>
        </div>

        <div className="d-flex align-items-center gap-2">
          <span className="badge-soft badge-soft-info fs-8 d-none d-sm-inline">
            Mode: {metrics.dailyBudgetMode === 'custom' ? `Fixed Cap (₹${metrics.customDailyTarget})` : 'Auto Dynamic'}
          </span>
          {onOpenBudgetConfig && (
            <button
              type="button"
              className="btn btn-sm btn-outline-light rounded-4 px-2.5 py-1 fs-8 d-flex align-items-center gap-1 text-nowrap flex-shrink-0"
              onClick={onOpenBudgetConfig}
            >
              <Sliders size={13} className="flex-shrink-0" />
              <span>Config</span>
              <span className="d-none d-sm-inline ms-1">Budget</span>
            </button>
          )}
          {onOpenPaydayAllocation && (
            <button
              type="button"
              className="btn btn-sm btn-outline-success rounded-4 px-2.5 py-1 fs-8 d-flex align-items-center gap-1 text-nowrap flex-shrink-0"
              onClick={onOpenPaydayAllocation}
              title="Open Payday Auto-Allocation Wizard"
            >
              <Sparkles size={13} className="text-emerald" />
              <span>Payday</span>
              <span className="d-none d-sm-inline ms-1">Split</span>
            </button>
          )}
        </div>
      </div>

      {/* Liquid Bank Accounts Card (Apple Wallet Style) */}
      <div className="glass-card p-3 mb-3">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div className="d-flex align-items-center gap-2">
            <div
              className="d-flex align-items-center justify-content-center text-white rounded-3 shadow-sm"
              style={{
                width: '36px',
                height: '36px',
                background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)'
              }}
            >
              <Building2 size={18} />
            </div>
            <div>
              <span className="text-white fw-bold fs-7 d-block">Liquid Accounts</span>
              <span className="text-dim fs-8">Bank & Cash reserves</span>
            </div>
          </div>

          <div className="text-end">
            <span className="text-dim fs-8 d-block">Total Liquid</span>
            <span className="text-emerald fw-bold mono-font fs-5">{formatINR(totalLiquid)}</span>
          </div>
        </div>

        {/* Dedicated Quick Action Bar (Mobile-Optimized Grid) */}
        {onOpenBankAction && (
          <div className="d-grid gap-2 mb-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))' }}>
            <button
              type="button"
              className="btn btn-sm btn-outline-info rounded-4 py-2 px-2.5 fs-8 fw-semibold d-flex align-items-center justify-content-center gap-1.5 w-100"
              onClick={() => onOpenBankAction('transfer')}
              title="Transfer money between accounts"
            >
              <ArrowLeftRight size={13} className="flex-shrink-0" />
              <span>Transfer</span>
            </button>
            <button
              type="button"
              className="btn btn-sm fw-bold d-flex align-items-center justify-content-center gap-1.5 py-2 px-2.5 rounded-4 text-white w-100"
              style={{
                background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                border: 'none',
                boxShadow: '0 4px 12px rgba(14, 165, 233, 0.35)',
                fontSize: '12px'
              }}
              onClick={() => onOpenBankAction('credit')}
              title="Credit money / Inflow to account"
            >
              <ArrowDownLeft size={13} className="flex-shrink-0" />
              <span>+ Inflow</span>
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-warning rounded-4 py-2 px-2.5 fs-8 fw-semibold d-flex align-items-center justify-content-center gap-1.5 w-100"
              onClick={() => onOpenBankAction('reconcile')}
              title="Reconcile bank balance variation against actual bank statement"
            >
              <Sliders size={13} className="flex-shrink-0" />
              <span>Reconcile</span>
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-success rounded-4 py-2 px-2.5 fs-8 fw-semibold d-flex align-items-center justify-content-center gap-1.5 w-100"
              onClick={() => onOpenBankAction('add')}
              title="Add a new bank account or cash wallet"
            >
              <Plus size={13} className="flex-shrink-0" />
              <span>+ Account</span>
            </button>
          </div>
        )}

        {accounts.length === 0 ? (
          <div
            className="p-3.5 rounded-4 text-center d-flex flex-column align-items-center justify-content-center"
            style={{
              background: 'rgba(255, 255, 255, 0.03)',
              border: '1px dashed rgba(255, 255, 255, 0.15)'
            }}
          >
            <div
              className="rounded-circle d-flex align-items-center justify-content-center mb-2"
              style={{ width: '42px', height: '42px', background: 'rgba(14, 165, 233, 0.15)', color: '#38bdf8' }}
            >
              <Building2 size={20} />
            </div>
            <h6 className="text-white fw-bold mb-1 fs-7">No Liquid Accounts Linked Yet</h6>
            <p className="text-dim fs-8 mb-3" style={{ maxWidth: '380px' }}>
              Add your bank accounts, savings, or cash wallet to track liquid balances and automatic loan deductions.
            </p>
            {onOpenBankAction && (
              <button
                type="button"
                className="btn btn-sm btn-primary rounded-4 px-3 py-2 fw-bold d-flex align-items-center gap-1.5 fs-8"
                style={{
                  background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                  border: 'none',
                  boxShadow: '0 4px 14px rgba(14, 165, 233, 0.4)'
                }}
                onClick={() => onOpenBankAction('add')}
              >
                <Plus size={14} />
                <span>+ Add Bank / Cash Account</span>
              </button>
            )}
          </div>
        ) : (
          <div className="row g-2.5">
          {accounts.map(acc => {
            const isCash = acc.accountType?.toLowerCase().includes('cash') || acc.bankName.toLowerCase().includes('cash');

            return (
              <div key={acc.id} className="col-12 col-md-4">
                <div
                  className="p-3 rounded-4 position-relative overflow-hidden h-100 d-flex flex-column justify-content-between"
                  style={{
                    background: acc.isPrimarySalary
                      ? 'linear-gradient(135deg, rgba(2, 132, 199, 0.16) 0%, rgba(15, 23, 42, 0.8) 100%)'
                      : isCash
                      ? 'linear-gradient(135deg, rgba(48, 209, 88, 0.14) 0%, rgba(15, 23, 42, 0.8) 100%)'
                      : 'linear-gradient(135deg, rgba(234, 179, 8, 0.14) 0%, rgba(15, 23, 42, 0.8) 100%)',
                    border: acc.isPrimarySalary
                      ? '1px solid rgba(14, 165, 233, 0.35)'
                      : isCash
                      ? '1px solid rgba(48, 209, 88, 0.3)'
                      : '1px solid rgba(234, 179, 8, 0.3)',
                    backdropFilter: 'blur(16px)'
                  }}
                >
                  {/* Top Row: Bank Icon & Name + Masked Account Number & Salary Badge */}
                  <div className="d-flex align-items-center justify-content-between mb-2 pb-2 border-bottom border-white border-opacity-10">
                    <div className="d-flex align-items-center gap-2 min-w-0">
                      <div
                        className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold shadow-sm flex-shrink-0"
                        style={{
                          width: '32px',
                          height: '32px',
                          background: acc.isPrimarySalary
                            ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)'
                            : isCash
                            ? 'linear-gradient(135deg, #30d158 0%, #249d42 100%)'
                            : 'linear-gradient(135deg, #eab308 0%, #ca8a04 100%)',
                          fontSize: isCash ? '14px' : '11px'
                        }}
                      >
                        {isCash ? '💵' : acc.bankName.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="d-flex align-items-center gap-1.5 flex-wrap">
                          <span className="text-white fw-bold fs-7 text-truncate">{acc.bankName}</span>
                          {acc.isPrimarySalary && (
                            <span
                              className="badge-soft badge-soft-success py-0 px-1.5 fw-semibold flex-shrink-0"
                              style={{ fontSize: '9px' }}
                            >
                              Salary
                            </span>
                          )}
                        </div>
                        <span className="text-dim fs-8 d-block text-truncate">{acc.accountType}</span>
                      </div>
                    </div>
                    <span className="mono-font text-dim fs-8 flex-shrink-0 ms-1">
                      {acc.accountNumberMasked || '••••'}
                    </span>
                  </div>

                  {/* Middle Row: Prominent Liquid Balance (Unobstructed & Clean) */}
                  <div className="my-2">
                    <span className="text-dim fs-9 fw-bold text-uppercase d-block mb-0.5">Available Balance</span>
                    <div className="text-emerald fw-bold mono-font fs-4">
                      {formatINR(acc.currentBalance)}
                    </div>
                  </div>

                  {/* Bottom Row: Micro Action Pills Contained Cleanly Inside Card */}
                  {onOpenBankAction && (
                    <div className="d-flex align-items-center gap-1 pt-2 border-top border-white border-opacity-10">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-info rounded-3 py-1 px-1.5 fs-9 fw-semibold flex-fill d-flex align-items-center justify-content-center gap-1 min-w-0 overflow-hidden"
                        onClick={() => onOpenBankAction('transfer', acc.id)}
                        title="Transfer from this account"
                      >
                        <ArrowLeftRight size={11} className="flex-shrink-0" />
                        <span className="text-truncate">Transfer</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-success rounded-3 py-1 px-1.5 fs-9 fw-semibold flex-fill d-flex align-items-center justify-content-center gap-1 min-w-0 overflow-hidden"
                        onClick={() => onOpenBankAction('credit', acc.id)}
                        title="Credit inflow to this account"
                      >
                        <ArrowDownLeft size={11} className="flex-shrink-0" />
                        <span className="text-truncate">+ Inflow</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-warning rounded-3 py-1 px-1.5 fs-9 fw-semibold flex-fill d-flex align-items-center justify-content-center gap-1 min-w-0 overflow-hidden"
                        onClick={() => onOpenBankAction('reconcile', acc.id)}
                        title="Reconcile balance against statement"
                      >
                        <Sliders size={11} className="flex-shrink-0" />
                        <span className="text-truncate">Adjust</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          </div>
      )}
      </div>

      {/* Primary 4 Metric Highlights with Dynamic Spring Entrance & Interaction */}
      <div className="row g-2.5 g-md-3 mb-3">
        {/* 1. Monthly Inflow */}
        <div className="col-12 col-sm-6 col-xl-3 animate-stagger-1">
          <div className="glass-card glass-card-interactive p-3 p-xl-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="text-dim fs-7 text-uppercase fw-bold">Monthly Inflow</span>
              <div className="p-2 rounded-3 bg-primary bg-opacity-10 text-primary">
                <Wallet size={18} />
              </div>
            </div>

            {isEditingIncome ? (
              <div className="d-flex align-items-center gap-1 mt-1">
                <input
                  type="text"
                  inputMode="decimal"
                  pattern="[0-9]*\.?[0-9]*"
                  className="form-control form-control-sm form-control-custom mono-font"
                  value={tempIncome}
                  onChange={e => {
                    const val = e.target.value;
                    if (val === '' || /^\d*\.?\d*$/.test(val)) {
                      setTempIncome(val);
                    }
                  }}
                  autoFocus
                />
                <button
                  className="btn btn-sm btn-success p-1 px-2"
                  onClick={handleSaveIncome}
                  disabled={isSaving}
                >
                  <Check size={16} />
                </button>
                <button
                  className="btn btn-sm btn-outline-secondary p-1 px-2"
                  onClick={() => setIsEditingIncome(false)}
                >
                  <X size={16} />
                </button>
              </div>
            ) : (
              <div className="d-flex align-items-baseline justify-content-between">
                <div className="fs-3 fw-bold mono-font text-white">
                  {formatINR(metrics.monthlyIncome)}
                </div>
                <button
                  className="btn btn-link btn-sm text-dim p-0 text-decoration-none"
                  onClick={() => {
                    setTempIncome(metrics.monthlyIncome.toString());
                    setIsEditingIncome(true);
                  }}
                  title="Adjust monthly inflow"
                >
                  <Edit2 size={14} />
                </button>
              </div>
            )}
            <div className="text-dim fs-8 mt-1">Monthly salary & earnings</div>
          </div>
        </div>

        {/* 2. Debt & EMI Commitments */}
        <div className="col-12 col-sm-6 col-xl-3 animate-stagger-2">
          <div className="glass-card glass-card-interactive p-3 p-xl-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="text-dim fs-7 text-uppercase fw-bold">EMI Commitments</span>
              <div className="p-2 rounded-3 bg-danger bg-opacity-10 text-danger">
                <Landmark size={18} />
              </div>
            </div>
            <div className="fs-3 fw-bold mono-font text-danger">
              {formatINR(metrics.fixedMonthlyCommitments)}
            </div>
            <div className="text-dim fs-8 mt-1 d-flex justify-content-between">
              <span>Total Active Debt:</span>
              <span className="text-white fw-medium mono-font">
                {formatINR(metrics.totalDebtOutstanding)}
              </span>
            </div>
          </div>
        </div>

        {/* 3. Variable Spend Till Date in Current Salary Cycle */}
        <div className="col-12 col-sm-6 col-xl-3 animate-stagger-3">
          <div className="glass-card glass-card-interactive p-3 p-xl-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="text-dim fs-7 text-uppercase fw-bold">Cycle Spend</span>
              <div className="p-2 rounded-3 bg-warning bg-opacity-10 text-warning">
                <CreditCard size={18} />
              </div>
            </div>
            <div className="fs-3 fw-bold mono-font text-warning">
              {formatINR(metrics.spentThisMonth)}
            </div>
            <div className="text-dim fs-8 mt-1">
              Spent in current salary cycle
            </div>
          </div>
        </div>

        {/* 4. Safe-to-Spend Balance */}
        <div className="col-12 col-sm-6 col-xl-3 animate-stagger-4">
          <div className="glass-card glass-card-interactive p-3 p-xl-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="text-dim fs-7 text-uppercase fw-bold">Safe-to-Spend</span>
              <div className="p-2 rounded-3 bg-success bg-opacity-10 text-success">
                <PiggyBank size={18} />
              </div>
            </div>
            <div
              className={`fs-3 fw-bold mono-font ${
                safeBalance > 0 ? 'text-success' : 'text-danger'
              }`}
            >
              {formatINR(safeBalance)}
            </div>
            <div className="text-dim fs-8 mt-1 d-flex justify-content-between">
              <span>Savings Target:</span>
              <span className="text-info mono-font">{formatINR(metrics.targetSavings || 0)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Dynamic Salary Runway Banner */}
      <div
        className="glass-card p-3 mb-3 rounded-4"
        style={{
          background: 'linear-gradient(135deg, rgba(14, 165, 233, 0.12) 0%, rgba(15, 23, 42, 0.75) 100%)',
          border: '1px solid rgba(14, 165, 233, 0.25)'
        }}
      >
        <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-2.5">
          <div className="d-flex align-items-center gap-2.5">
            <div
              className="rounded-3 d-flex align-items-center justify-content-center text-info flex-shrink-0"
              style={{ width: '36px', height: '36px', background: 'rgba(14, 165, 233, 0.18)' }}
            >
              <Compass size={18} />
            </div>
            <div>
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <span className="text-white fw-bold fs-7">Safe Daily Spend Runway:</span>
                <span className="mono-font fw-bold fs-6 text-emerald">
                  {formatINR(metrics.dailySalaryRunway || 0)} / day
                </span>
                <span className="badge-soft badge-soft-info fs-8 mono-font">
                  {formatINR(metrics.remainingThisMonth)} ÷ {remainingDaysToSalary} days left
                </span>
              </div>
              <div className="text-dim fs-8 mt-0.5">
                Maximum safe daily outflow until next salary day • Liquid cash runway:{' '}
                <span className="text-white mono-font fw-semibold">
                  {formatINR(metrics.liquidDailyRunway || 0)}/day
                </span>{' '}
                ({formatINR(totalLiquid)} in bank)
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-sm btn-outline-info rounded-4 px-3 py-1.5 fs-8 fw-semibold d-flex align-items-center gap-1.5 text-nowrap align-self-end align-self-md-center"
            onClick={() => setShowWeeklySplit(!showWeeklySplit)}
          >
            <BarChart3 size={13} />
            <span>Weekly Split</span>
            {showWeeklySplit ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>

        {/* Collapsible Weekly Cycle Breakdown */}
        {showWeeklySplit && metrics.weeklyCycleBuckets && metrics.weeklyCycleBuckets.length > 0 && (
          <div className="mt-3 pt-3 border-top border-white border-opacity-10">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="text-white fw-bold fs-8 text-uppercase letter-spacing-1">
                Salary Cycle Weekly Breakdown (Target: {formatINR(metrics.weeklyTargetFixed || metrics.weeklyTarget)} / week)
              </span>
              <span className="text-dim fs-9">700 × 7 = ₹4,900/wk base</span>
            </div>
            <div className="row g-2">
              {metrics.weeklyCycleBuckets.map(b => (
                <div key={b.weekNumber} className="col-12 col-md-6 col-xl">
                  <div
                    className="p-2.5 rounded-3 h-100"
                    style={{
                      background: b.status === 'CURRENT'
                        ? 'rgba(14, 165, 233, 0.15)'
                        : b.status === 'OVER'
                        ? 'rgba(239, 68, 68, 0.12)'
                        : 'rgba(255, 255, 255, 0.04)',
                      border: b.status === 'CURRENT'
                        ? '1px solid rgba(14, 165, 233, 0.4)'
                        : b.status === 'OVER'
                        ? '1px solid rgba(239, 68, 68, 0.3)'
                        : '1px solid rgba(255, 255, 255, 0.08)'
                    }}
                  >
                    <div className="d-flex align-items-center justify-content-between mb-1">
                      <span className="text-white fw-bold fs-8">{b.label}</span>
                      <span
                        className={`badge-soft ${
                          b.status === 'CURRENT'
                            ? 'badge-soft-info'
                            : b.status === 'OVER'
                            ? 'badge-soft-danger'
                            : b.status === 'UNDER'
                            ? 'badge-soft-success'
                            : 'badge-soft-light text-dim'
                        } fs-9 py-0 px-1.5`}
                      >
                        {b.status}
                      </span>
                    </div>
                    <div className="d-flex justify-content-between align-items-baseline fs-9 text-dim">
                      <span>Target: {formatINR(b.targetAmount)}</span>
                      <span>Spent: <span className="mono-font fw-bold text-white">{formatINR(b.spentAmount)}</span></span>
                    </div>
                    <div className="progress mt-1.5 mb-1" style={{ height: '4px', background: 'rgba(255,255,255,0.06)' }}>
                      <div
                        className={`progress-bar rounded-pill ${
                          b.spentAmount > b.targetAmount ? 'bg-danger' : 'bg-emerald'
                        }`}
                        style={{
                          width: `${Math.min(100, b.targetAmount > 0 ? (b.spentAmount / b.targetAmount) * 100 : 0)}%`
                        }}
                      />
                    </div>
                    <div className="d-flex justify-content-between fs-9 text-dim">
                      <span>Max Can Spend:</span>
                      <span className={`mono-font fw-bold ${b.maxCanSpend > 0 ? 'text-emerald' : 'text-danger'}`}>
                        {formatINR(b.maxCanSpend)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Live Target Cards */}
      <div className="row g-3">
        {/* Today's Limit */}
        <div className="col-12 col-md-4">
          <div className="glass-card p-3 border-opacity-25 border-info h-100">
            <div className="d-flex justify-content-between align-items-center mb-1">
              <span className="text-info fw-bold fs-7 d-flex align-items-center gap-1">
                <Calendar size={14} /> Today's Limit
              </span>
              <span className="badge-soft badge-soft-info mono-font">
                {remainingDaysToSalary} days to salary
              </span>
            </div>
            <div className="fs-4 fw-bold mono-font text-white mb-1">
              {formatINR(metrics.dailyTarget)}
            </div>
            <div className="d-flex justify-content-between align-items-center text-dim fs-8">
              <span>Today's spend:</span>
              <span
                className={`mono-font fw-bold ${
                  metrics.spentToday > metrics.dailyTarget ? 'text-danger' : 'text-success'
                }`}
              >
                {formatINR(metrics.spentToday)}
              </span>
            </div>
            <div className="d-flex justify-content-between align-items-center text-dim fs-9 mt-1 pt-1 border-top border-white border-opacity-10">
              <span>Safe daily runway:</span>
              <span className="text-emerald mono-font fw-semibold">
                {formatINR(metrics.dailySalaryRunway || 0)}/day
              </span>
            </div>
          </div>
        </div>

        {/* This Week's Limit */}
        <div className="col-12 col-md-4">
          <div className="glass-card p-3 border-opacity-25 border-primary h-100">
            <div className="d-flex justify-content-between align-items-center mb-1">
              <span className="text-primary fw-bold fs-7 d-flex align-items-center gap-1">
                <Compass size={14} /> This Week's Limit
              </span>
              <span className="badge-soft badge-soft-primary mono-font">
                ₹{metrics.dailyTarget} × 7
              </span>
            </div>
            <div className="fs-4 fw-bold mono-font text-white mb-1">
              {formatINR(metrics.weeklyTargetFixed || metrics.weeklyTarget)}
            </div>
            <div className="d-flex justify-content-between align-items-center text-dim fs-8">
              <span>Week spend:</span>
              <span className="mono-font fw-bold text-light">
                {formatINR(metrics.spentThisWeek)}
              </span>
            </div>
            <div className="d-flex justify-content-between align-items-center text-dim fs-9 mt-1 pt-1 border-top border-white border-opacity-10">
              <span>Max can spend this week:</span>
              <span className="text-emerald mono-font fw-semibold">
                {formatINR(metrics.maxCanSpendThisWeek ?? Math.max(0, (metrics.weeklyTargetFixed || metrics.weeklyTarget) - metrics.spentThisWeek))}
              </span>
            </div>
          </div>
        </div>

        {/* Remaining Monthly Pool */}
        <div className="col-12 col-md-4">
          <div className="glass-card p-3 border-opacity-25 border-success h-100">
            <div className="d-flex justify-content-between align-items-center mb-1">
              <span className="text-success fw-bold fs-7 d-flex align-items-center gap-1">
                <ArrowUpRight size={14} /> Cycle Variable Pool
              </span>
              <span className="badge-soft badge-soft-success mono-font">
                {formatINR(metrics.monthlyTarget)} total
              </span>
            </div>
            <div
              className={`fs-4 fw-bold mono-font mb-1 ${
                metrics.remainingThisMonth >= 0 ? 'text-success' : 'text-danger'
              }`}
            >
              {formatINR(metrics.remainingThisMonth)}
            </div>
            <div className="d-flex justify-content-between align-items-center text-dim fs-8">
              <span>Cycle spend:</span>
              <span className="mono-font fw-medium text-light">
                {formatINR(metrics.spentThisMonth)}
              </span>
            </div>
            <div className="d-flex justify-content-between align-items-center text-dim fs-9 mt-1 pt-1 border-top border-white border-opacity-10">
              <span>Bank cash runway:</span>
              <span className="text-info mono-font fw-semibold">
                {formatINR(metrics.liquidDailyRunway || 0)}/day
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
