import React, { useState } from 'react';
import { TargetMetrics, formatINR, formatDateIndian } from '@expense-tracker/shared';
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
  Clock
} from 'lucide-react';

interface Props {
  metrics: TargetMetrics;
  onUpdateIncome: (newIncome: number) => Promise<void>;
  onOpenBudgetConfig?: () => void;
}

export const MetricsGrid: React.FC<Props> = ({ metrics, onUpdateIncome, onOpenBudgetConfig }) => {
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
                Salary Day: {metrics.salaryDay || 1}th of Month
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
