import React, { useState } from 'react';
import { TargetMetrics, BankAccount, formatINR, formatDateIndian } from '@expense-tracker/shared';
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
  Plus
} from 'lucide-react';

interface Props {
  metrics: TargetMetrics;
  bankAccounts?: BankAccount[];
  onUpdateIncome: (newIncome: number) => Promise<void>;
  onOpenBudgetConfig?: () => void;
  onOpenCreditMoney?: (bankId?: number) => void;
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
  onOpenCreditMoney
}) => {
  const [isEditingIncome, setIsEditingIncome] = useState(false);
  const [tempIncome, setTempIncome] = useState(metrics.monthlyIncome.toString());
  const [isSaving, setIsSaving] = useState(false);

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

  const accounts = bankAccounts && bankAccounts.length > 0 ? bankAccounts : [
    {
      id: 1,
      userId: 1,
      bankName: 'Canara Bank',
      accountType: 'Savings Account',
      currentBalance: 3884.50,
      isPrimarySalary: false,
      accountNumberMasked: '•••450'
    },
    {
      id: 2,
      userId: 1,
      bankName: 'HDFC Bank',
      accountType: 'Salary Account',
      currentBalance: 26345.86,
      isPrimarySalary: true,
      accountNumberMasked: '•••855'
    }
  ];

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
              className="btn btn-sm btn-outline-light rounded-4 px-3 py-1 fs-8 d-flex align-items-center gap-1"
              onClick={onOpenBudgetConfig}
            >
              <Sliders size={13} />
              <span>Config Budget & Salary</span>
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
                width: '34px',
                height: '34px',
                background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)'
              }}
            >
              <Building2 size={18} />
            </div>
            <div>
              <span className="text-white fw-bold fs-7 d-block">Liquid Bank Accounts</span>
              <span className="text-dim fs-8">Available for daily spends & EMIs</span>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2.5 ms-auto">
            {onOpenCreditMoney && (
              <button
                type="button"
                className="btn btn-sm fw-bold d-flex align-items-center gap-1 px-2.5 py-1 rounded-4 text-white"
                style={{
                  background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                  border: 'none',
                  boxShadow: '0 4px 12px rgba(14, 165, 233, 0.35)',
                  fontSize: '11.5px'
                }}
                onClick={() => onOpenCreditMoney()}
                title="Credit money / Inflow to account"
              >
                <ArrowDownLeft size={13} />
                <span>+ Credit Money</span>
              </button>
            )}
            <div className="text-end">
              <span className="text-dim fs-8 d-block">Total Liquid</span>
              <span className="text-emerald fw-bold mono-font fs-6">{formatINR(totalLiquid)}</span>
            </div>
          </div>
        </div>

        <div className="row g-2.5">
          {accounts.map(acc => (
            <div key={acc.id} className="col-12 col-md-6">
              <div
                className="p-3 rounded-4 position-relative overflow-hidden"
                style={{
                  background: acc.isPrimarySalary
                    ? 'linear-gradient(135deg, rgba(2, 132, 199, 0.16) 0%, rgba(15, 23, 42, 0.8) 100%)'
                    : 'linear-gradient(135deg, rgba(234, 179, 8, 0.14) 0%, rgba(15, 23, 42, 0.8) 100%)',
                  border: acc.isPrimarySalary
                    ? '1px solid rgba(14, 165, 233, 0.35)'
                    : '1px solid rgba(234, 179, 8, 0.3)',
                  backdropFilter: 'blur(16px)'
                }}
              >
                {/* Card Top Row: Bank Icon, Name, Badge, Balance */}
                <div className="d-flex align-items-start justify-content-between mb-2">
                  <div className="d-flex align-items-center gap-2.5">
                    <div
                      className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold shadow-sm"
                      style={{
                        width: '36px',
                        height: '36px',
                        background: acc.isPrimarySalary
                          ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)'
                          : 'linear-gradient(135deg, #eab308 0%, #ca8a04 100%)',
                        fontSize: '12px'
                      }}
                    >
                      {acc.bankName.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="d-flex align-items-center gap-1.5">
                        <span className="text-white fw-bold fs-7">{acc.bankName}</span>
                        {acc.isPrimarySalary && (
                          <span
                            className="badge-soft badge-soft-success py-0 px-1.5 fw-semibold"
                            style={{ fontSize: '9.5px' }}
                          >
                            Salary A/c
                          </span>
                        )}
                      </div>
                      <span className="text-dim fs-8">{acc.accountType}</span>
                    </div>
                  </div>

                  <div className="text-end">
                    <span className="text-emerald fw-bold mono-font fs-6 d-block">
                      {formatINR(acc.currentBalance)}
                    </span>
                    {onOpenCreditMoney && (
                      <button
                        type="button"
                        className="btn btn-sm btn-link text-dim p-0 text-decoration-none fs-8"
                        onClick={() => onOpenCreditMoney(acc.id)}
                      >
                        + Credit
                      </button>
                    )}
                  </div>
                </div>

                {/* Card Bottom Row: Masked A/C & Nov Credited Tag */}
                <div className="d-flex align-items-center justify-content-between pt-2 border-top border-white border-opacity-10 fs-8">
                  <span className="mono-font text-dim">
                    {acc.accountNumberMasked || '••••'}
                  </span>
                  {acc.isPrimarySalary ? (
                    <div className="d-flex align-items-center gap-1 flex-wrap justify-content-end">
                      <span className="text-emerald fw-semibold d-flex align-items-center gap-1">
                        <Sparkles size={11} /> Nov 2nd Credited: ₹92,400
                      </span>
                      <span className="badge-soft badge-soft-success py-0 px-1.5" style={{ fontSize: '9px' }}>
                        +₹387 Anbu (Movie)
                      </span>
                    </div>
                  ) : (
                    <span className="text-dim">Savings Reserve</span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Primary 4 Metric Highlights */}
      <div className="row g-3 mb-3">
        {/* 1. Monthly Inflow */}
        <div className="col-12 col-sm-6 col-xl-3">
          <div className="glass-card p-3 p-xl-4 h-100">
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
        <div className="col-12 col-sm-6 col-xl-3">
          <div className="glass-card p-3 p-xl-4 h-100">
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
        <div className="col-12 col-sm-6 col-xl-3">
          <div className="glass-card p-3 p-xl-4 h-100">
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
        <div className="col-12 col-sm-6 col-xl-3">
          <div className="glass-card p-3 p-xl-4 h-100">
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
          </div>
        </div>

        {/* This Week's Limit */}
        <div className="col-12 col-md-4">
          <div className="glass-card p-3 border-opacity-25 border-primary h-100">
            <div className="d-flex justify-content-between align-items-center mb-1">
              <span className="text-primary fw-bold fs-7 d-flex align-items-center gap-1">
                <Compass size={14} /> This Week's Limit
              </span>
              <span className="badge-soft badge-soft-primary mono-font">7-day target</span>
            </div>
            <div className="fs-4 fw-bold mono-font text-white mb-1">
              {formatINR(metrics.weeklyTarget)}
            </div>
            <div className="d-flex justify-content-between align-items-center text-dim fs-8">
              <span>Week spend:</span>
              <span className="mono-font fw-bold text-light">
                {formatINR(metrics.spentThisWeek)}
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
          </div>
        </div>
      </div>
    </div>
  );
};
