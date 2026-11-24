import React, { useState, useEffect, useRef } from 'react';
import { User, TargetMetrics, formatINR } from '@expense-tracker/shared';
import { X, Calendar, Sliders, Shield, Zap, Check, AlertCircle } from 'lucide-react';
import confetti from 'canvas-confetti';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  user: User;
  metrics: TargetMetrics;
  onSave: (config: {
    monthlyIncome?: number;
    salaryDay?: number;
    dailyBudgetMode?: 'dynamic' | 'custom';
    customDailyTarget?: number;
    targetSavings?: number;
  }) => Promise<boolean>;
}

const getOrdinalSuffix = (day: number) => {
  if (day >= 11 && day <= 13) return `${day}th`;
  switch (day % 10) {
    case 1: return `${day}st`;
    case 2: return `${day}nd`;
    case 3: return `${day}rd`;
    default: return `${day}th`;
  }
};

export const BudgetConfigModal: React.FC<Props> = ({
  isOpen,
  onClose,
  user,
  metrics,
  onSave
}) => {
  const [salaryDay, setSalaryDay] = useState<number>(() => user.salaryDay || metrics.salaryDay || 1);
  const [dailyBudgetMode, setDailyBudgetMode] = useState<'dynamic' | 'custom'>(() => user.dailyBudgetMode || metrics.dailyBudgetMode || 'dynamic');
  const [customDailyTarget, setCustomDailyTarget] = useState<string>(() => (user.customDailyTarget || metrics.customDailyTarget || 0).toString());
  const [targetSavings, setTargetSavings] = useState<string>(() => (user.targetSavings || metrics.targetSavings || 0).toString());
  const [monthlyIncome, setMonthlyIncome] = useState<string>(() => (user.monthlyIncome || metrics.monthlyIncome || 0).toString());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState(false);

  const wasOpenRef = useRef(false);

  useEffect(() => {
    const isOpening = isOpen && !wasOpenRef.current;
    if (isOpening) {
      setSalaryDay(user.salaryDay || metrics.salaryDay || 1);
      setDailyBudgetMode(user.dailyBudgetMode || metrics.dailyBudgetMode || 'dynamic');
      setCustomDailyTarget((user.customDailyTarget || metrics.customDailyTarget || 0).toString());
      setTargetSavings((user.targetSavings || metrics.targetSavings || 0).toString());
      setMonthlyIncome((user.monthlyIncome || metrics.monthlyIncome || 0).toString());
      setSuccessMsg(false);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const success = await onSave({
      monthlyIncome: parseFloat(monthlyIncome) || 0,
      salaryDay: Math.min(Math.max(1, salaryDay), 28),
      dailyBudgetMode,
      customDailyTarget: parseFloat(customDailyTarget) || 0,
      targetSavings: parseFloat(targetSavings) || 0
    });

    setIsSubmitting(false);
    if (success) {
      setSuccessMsg(true);
      try {
        confetti({ particleCount: 30, spread: 60, origin: { y: 0.6 } });
      } catch (e) {}
      setTimeout(() => {
        onClose();
      }, 1200);
    }
  };

  // Preview calculations
  const parsedIncome = parseFloat(monthlyIncome) || 0;
  const parsedSavings = parseFloat(targetSavings) || 0;
  const fixedCommitments = metrics.fixedMonthlyCommitments || 0;
  const safePoolPreview = Math.max(0, parsedIncome - fixedCommitments - parsedSavings);

  return (
    <div className="ios-modal-backdrop" onClick={onClose}>
      <div
        className="ios-modal-sheet d-flex flex-column"
        style={{ maxWidth: '560px', maxHeight: 'min(90vh, 740px)', height: 'auto', display: 'flex', flexDirection: 'column' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="ios-grab-handle flex-shrink-0" />

        {/* Header (44px min touch target compliant) */}
        <div className="d-flex justify-content-between align-items-center mb-3 flex-shrink-0">
          <div className="d-flex align-items-center gap-3">
            <div
              className="d-flex align-items-center justify-content-center text-white fw-bold shadow-sm flex-shrink-0"
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)'
              }}
            >
              <Sliders size={20} />
            </div>
            <div>
              <h5 className="text-white fw-bold mb-0" style={{ fontSize: '18px', lineHeight: '24px' }}>
                Budget &amp; Salary Config
              </h5>
              <span className="text-dim" style={{ fontSize: '14px', lineHeight: '20px' }}>
                Configure salary cycle &amp; daily budget targets
              </span>
            </div>
          </div>
          <button
            type="button"
            className="d-flex align-items-center justify-content-center rounded-full border-0 cursor-pointer text-dim"
            style={{ width: '44px', height: '44px', backgroundColor: 'var(--ios-surface-subtle, #1E293B)' }}
            onClick={onClose}
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {successMsg && (
          <div className="p-2.5 mb-2.5 rounded-4 bg-success bg-opacity-20 border border-success border-opacity-30 d-flex align-items-center gap-2 text-success flex-shrink-0">
            <Check size={18} />
            <span className="fw-bold fs-7">Budget configuration updated successfully!</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="d-flex flex-column flex-grow-1 overflow-hidden" style={{ minHeight: 0 }}>
          {/* Scrollable Form Body */}
          <div className="overflow-y-auto pe-1 flex-grow-1" style={{ minHeight: 0, paddingBottom: '16px' }}>
            {/* 1. SALARY CREDIT DAY CONFIGURATION */}
            <div className="glass-card p-3 mb-3">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <label className="text-dim fs-8 fw-bold text-uppercase d-flex align-items-center gap-1 mb-0">
                  <Calendar size={14} className="text-emerald" />
                  <span>Salary Credit Day (Day of Month)</span>
                </label>
                <span className="badge-soft badge-soft-success fw-bold fs-8">
                  {getOrdinalSuffix(salaryDay)} of month
                </span>
              </div>

              {/* Quick 1-Tap Salary Day Selectors */}
              <div className="d-flex gap-2 flex-wrap mb-3">
                {[1, 2, 5, 7, 10, 25, 28].map(day => (
                  <button
                    key={day}
                    type="button"
                    className={`ios-chip ${salaryDay === day ? 'active' : ''}`}
                    onClick={() => setSalaryDay(day)}
                  >
                    {getOrdinalSuffix(day)}
                  </button>
                ))}
              </div>

              {/* Range Slider for granular control */}
              <input
                type="range"
                className="form-range"
                min="1"
                max="28"
                value={salaryDay}
                onChange={e => setSalaryDay(parseInt(e.target.value, 10))}
              />

              <span className="text-dim fs-8 mt-1 d-block">
                Your spending budget will automatically renew on the {getOrdinalSuffix(salaryDay)} of every month.
              </span>
            </div>

            {/* 2. DAILY BUDGET MODE (AUTO DYNAMIC vs CUSTOM CAP) */}
            <div className="glass-card p-3 mb-3">
              <label className="text-dim fs-8 fw-bold text-uppercase mb-2 d-block">
                Daily Budget Calculation Mode
              </label>

              {/* Segmented Control */}
              <div className="ios-segmented-control mb-3">
                <button
                  type="button"
                  className={`ios-segment-btn text-nowrap ${dailyBudgetMode === 'dynamic' ? 'active' : ''}`}
                  onClick={() => setDailyBudgetMode('dynamic')}
                >
                  ⚡ Auto Dynamic
                </button>
                <button
                  type="button"
                  className={`ios-segment-btn text-nowrap ${dailyBudgetMode === 'custom' ? 'active' : ''}`}
                  onClick={() => setDailyBudgetMode('custom')}
                >
                  🎯 Fixed Daily Cap
                </button>
              </div>

              {dailyBudgetMode === 'dynamic' ? (
                <div
                  className="p-3 rounded-4 mb-2"
                  style={{
                    background: 'var(--ios-surface-subtle, #1E293B)',
                    border: '1px solid var(--ios-border-hairline, #1F2937)'
                  }}
                >
                  <div className="d-flex align-items-center gap-2 mb-1">
                    <span className="badge-soft badge-soft-success py-0 px-2" style={{ fontSize: '10px' }}>
                      ⚡ RECOMMENDED
                    </span>
                    <span className="fs-8 fw-bold" style={{ color: 'var(--ios-text-primary, #F8FAFC)' }}>
                      Dynamic Safe Target
                    </span>
                  </div>
                  <span className="fs-8 text-dim d-block mb-1" style={{ lineHeight: '1.45' }}>
                    Divides your remaining monthly safe-to-spend pool by the exact number of days remaining until your salary on the {getOrdinalSuffix(salaryDay)}.
                  </span>
                  <span className="fs-8 text-emerald fw-semibold d-block">
                    ✓ Automatically cushions your budget if you spend more or less on any day.
                  </span>
                </div>
              ) : (
                <div>
                  <label className="text-dim fs-8 fw-bold text-uppercase mb-1 d-block">
                    Custom Daily Cap (₹)
                  </label>
                  <div className="ios-input-group d-flex align-items-center gap-2">
                    <span className="mono-font fw-bold text-emerald">₹</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      pattern="[0-9]*\.?[0-9]*"
                      className="ios-input mono-font fs-5 fw-bold"
                      placeholder="800"
                      value={customDailyTarget}
                      onChange={e => {
                        const val = e.target.value;
                        if (val === '' || /^\d*\.?\d*$/.test(val)) setCustomDailyTarget(val);
                      }}
                      required={dailyBudgetMode === 'custom'}
                    />
                  </div>
                  <span className="text-dim fs-8 mt-1 d-block">
                    A strict daily cap regardless of remaining days.
                  </span>
                </div>
              )}
            </div>

            {/* 3. TARGET MONTHLY SAVINGS */}
            <div className="glass-card p-3 mb-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <label className="text-dim fs-8 fw-bold text-uppercase mb-0 d-flex align-items-center gap-1">
                  <Shield size={14} className="text-info" />
                  <span>Target Monthly Savings (₹)</span>
                </label>
                <span className="text-dim fs-8">Deducted before daily budget</span>
              </div>
              <div className="ios-input-group d-flex align-items-center gap-2 mt-2">
                <span className="mono-font fw-bold text-info">₹</span>
                <input
                  type="text"
                  inputMode="decimal"
                  pattern="[0-9]*\.?[0-9]*"
                  className="ios-input mono-font fs-6 fw-bold"
                  placeholder="10000"
                  value={targetSavings}
                  onChange={e => {
                    const val = e.target.value;
                    if (val === '' || /^\d*\.?\d*$/.test(val)) setTargetSavings(val);
                  }}
                />
              </div>
            </div>

            {/* 4. LIVE SALARY CYCLE SUMMARY PREVIEW */}
            <div className="glass-card p-3 mb-2 border-emerald border-opacity-30">
              <span className="fs-8 fw-bold text-uppercase text-emerald d-block mb-2">
                Preview With Your Settings
              </span>
              <div className="row g-2">
                <div className="col-6">
                  <div className="text-dim fs-8">Monthly Inflow:</div>
                  <div className="mono-font fw-bold fs-7" style={{ color: 'var(--ios-text-primary, #F8FAFC)' }}>{formatINR(parsedIncome)}</div>
                </div>
                <div className="col-6">
                  <div className="text-dim fs-8">Fixed EMIs:</div>
                  <div className="mono-font fw-bold text-warning fs-7">{formatINR(fixedCommitments)}</div>
                </div>
                <div className="col-6">
                  <div className="text-dim fs-8">Target Savings:</div>
                  <div className="mono-font fw-bold text-info fs-7">{formatINR(parsedSavings)}</div>
                </div>
                <div className="col-6">
                  <div className="text-dim fs-8">Safe Variable Pool:</div>
                  <div className="mono-font fw-bold text-emerald fs-7">{formatINR(safePoolPreview)}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Sticky Bottom Action Button (Rule 4: Standard button height 50px, full-width, 16px bold text) */}
          <div className="pt-3 border-top border-white border-opacity-10 flex-shrink-0 mt-auto pb-safe">
            <button
              type="submit"
              className="w-100 fw-bold d-flex align-items-center justify-content-center gap-2 text-white border-0 cursor-pointer transition active:scale-95 shadow-lg"
              style={{
                height: '50px',
                borderRadius: '12px',
                fontSize: '16px',
                background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                boxShadow: '0 4px 16px rgba(14, 165, 233, 0.4)'
              }}
              disabled={isSubmitting}
            >
              <Check size={20} />
              <span>{isSubmitting ? 'Saving Configuration...' : 'Save Budget Configuration'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
