import React, { useState } from 'react';
import { TargetMetrics, formatINR } from '@expense-tracker/shared';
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
  X
} from 'lucide-react';

interface Props {
  metrics: TargetMetrics;
  onUpdateIncome: (newIncome: number) => Promise<void>;
}

export const MetricsGrid: React.FC<Props> = ({ metrics, onUpdateIncome }) => {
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

  return (
    <div className="mb-4">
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
            <div className="text-dim fs-8 mt-1">Primary monthly salary & earnings</div>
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

        {/* 3. Variable Spend Till Date */}
        <div className="col-12 col-sm-6 col-xl-3">
          <div className="glass-card p-3 p-xl-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="text-dim fs-7 text-uppercase fw-bold">Variable Spend</span>
              <div className="p-2 rounded-3 bg-warning bg-opacity-10 text-warning">
                <CreditCard size={18} />
              </div>
            </div>
            <div className="fs-3 fw-bold mono-font text-warning">
              {formatINR(metrics.spentThisMonth)}
            </div>
            <div className="text-dim fs-8 mt-1">
              Spent across {new Date().getDate()} days this month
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
            <div className="text-dim fs-8 mt-1">
              Pool after EMIs & commitments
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
                {metrics.remainingDaysInMonth} days left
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
                <ArrowUpRight size={14} /> Remaining Monthly Pool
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
              <span>Spent so far:</span>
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
