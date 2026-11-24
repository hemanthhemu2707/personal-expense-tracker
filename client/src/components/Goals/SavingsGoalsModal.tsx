import React, { useState, useEffect } from 'react';
import {
  Target,
  Plus,
  Trash2,
  Edit2,
  X,
  Sparkles,
  TrendingUp,
  Coins,
  ArrowRight,
  CheckCircle2,
  Calendar,
  PiggyBank
} from 'lucide-react';
import { formatINR, Expense } from '@expense-tracker/shared';
import { SemanticTheme } from '../../theme/tokens';
import { haptics } from '../../utils/haptics';
import confetti from 'canvas-confetti';

export interface SavingsGoal {
  id: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  targetDate?: string;
  icon: string;
  color: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  expenses: Expense[];
  theme: SemanticTheme;
  isPrivacyMode?: boolean;
}

const DEFAULT_GOALS: SavingsGoal[] = [
  {
    id: 'g-1',
    title: 'Emergency Rainy Day Fund',
    targetAmount: 150000,
    currentAmount: 95000,
    targetDate: '2026-12-31',
    icon: '🛡️',
    color: '#10B981',
  },
  {
    id: 'g-2',
    title: 'MacBook Pro M4',
    targetAmount: 199000,
    currentAmount: 124000,
    targetDate: '2027-03-31',
    icon: '💻',
    color: '#6366F1',
  },
  {
    id: 'g-3',
    title: 'Goa Year-End Vacation',
    targetAmount: 45000,
    currentAmount: 32000,
    targetDate: '2026-12-25',
    icon: '🏖️',
    color: '#F59E0B',
  },
];

export const SavingsGoalsModal: React.FC<Props> = ({
  isOpen,
  onClose,
  expenses = [],
  theme,
  isPrivacyMode = false,
}) => {
  const [goals, setGoals] = useState<SavingsGoal[]>(() => {
    try {
      const saved = localStorage.getItem('fintracker_savings_goals_v1');
      return saved ? JSON.parse(saved) : DEFAULT_GOALS;
    } catch {
      return DEFAULT_GOALS;
    }
  });

  const [isCreating, setIsCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newTarget, setNewTarget] = useState('');
  const [newCurrent, setNewCurrent] = useState('0');
  const [newDate, setNewDate] = useState('');
  const [newIcon, setNewIcon] = useState('🎯');
  const [newColor, setNewColor] = useState('#10B981');

  // Deposit Modal State
  const [depositGoalId, setDepositGoalId] = useState<string | null>(null);
  const [depositAmount, setDepositAmount] = useState('');

  // Persist Goals
  const saveGoals = (updated: SavingsGoal[]) => {
    setGoals(updated);
    try {
      localStorage.setItem('fintracker_savings_goals_v1', JSON.stringify(updated));
    } catch {}
  };

  // Helper format
  const formatAmount = (val: number | string) => (isPrivacyMode ? '₹••••••' : formatINR(val));

  // Digital Gullak / Round-Up Calculation
  // Every expense rounds up to the next ₹10 (e.g. ₹342 -> ₹8 change, ₹99 -> ₹1 change)
  const roundUpDetails = React.useMemo(() => {
    let totalSpareChange = 0;
    for (const exp of expenses.slice(0, 50)) {
      const amt = Number(exp.amount || 0);
      if (amt > 0) {
        const next10 = Math.ceil(amt / 10) * 10;
        const change = next10 - amt;
        totalSpareChange += change;
      }
    }
    // Round to clean integer
    return Math.round(totalSpareChange);
  }, [expenses]);

  const handleCreateGoal = () => {
    const t = Number(newTarget);
    if (!newTitle.trim() || isNaN(t) || t <= 0) {
      alert('Please enter a goal title and target amount.');
      return;
    }

    haptics.success();
    const newGoal: SavingsGoal = {
      id: `g-${Date.now()}`,
      title: newTitle.trim(),
      targetAmount: t,
      currentAmount: Math.max(0, Number(newCurrent) || 0),
      targetDate: newDate || undefined,
      icon: newIcon || '🎯',
      color: newColor || '#10B981',
    };

    const updated = [...goals, newGoal];
    saveGoals(updated);
    setIsCreating(false);
    setNewTitle('');
    setNewTarget('');
    setNewCurrent('0');
  };

  const handleDeleteGoal = (id: string) => {
    if (confirm('Delete this savings goal?')) {
      haptics.medium();
      const updated = goals.filter((g) => g.id !== id);
      saveGoals(updated);
    }
  };

  const handleDeposit = () => {
    if (!depositGoalId) return;
    const val = Number(depositAmount);
    if (isNaN(val) || val <= 0) return;

    haptics.success();
    try {
      confetti({ particleCount: 35, spread: 60, origin: { y: 0.7 } });
    } catch {}

    const updated = goals.map((g) => {
      if (g.id === depositGoalId) {
        return { ...g, currentAmount: g.currentAmount + val };
      }
      return g;
    });

    saveGoals(updated);
    setDepositGoalId(null);
    setDepositAmount('');
  };

  const handleSweepGullak = (targetGoalId: string) => {
    if (roundUpDetails <= 0) {
      alert('No accumulated spare change detected in recent transactions.');
      return;
    }

    haptics.success();
    try {
      confetti({ particleCount: 50, spread: 70, origin: { y: 0.6 } });
    } catch {}

    const updated = goals.map((g) => {
      if (g.id === targetGoalId) {
        return { ...g, currentAmount: g.currentAmount + roundUpDetails };
      }
      return g;
    });

    saveGoals(updated);
    alert(`🎉 Swept ₹${roundUpDetails} of spare change into your goal!`);
  };

  if (!isOpen) return null;

  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center px-3"
      style={{
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        zIndex: 1050,
      }}
      onClick={onClose}
    >
      <div
        className="w-100 max-w-lg rounded-3xl border shadow-2xl p-4 animate-scaleUp overflow-y-auto"
        style={{
          backgroundColor: theme.surfaceCard,
          borderColor: theme.borderHairline,
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
          maxWidth: '520px',
          maxHeight: '90vh',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="d-flex align-items-center justify-content-between mb-3">
          <div className="d-flex align-items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-2xl d-flex align-items-center justify-content-center text-white"
              style={{ background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)' }}
            >
              <PiggyBank size={18} />
            </div>
            <div>
              <h5 className="fs-6 fw-bold mb-0" style={{ color: theme.textPrimary }}>
                Smart Savings Goals &amp; Gullak
              </h5>
              <span className="fs-9" style={{ color: theme.textMuted }}>
                Target pots, circular progress rings &amp; spare-change roundups
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="btn btn-sm btn-link p-1 text-dim border-0"
            style={{ color: theme.textMuted }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Digital Gullak Round-Up Sweep Banner */}
        <div
          className="rounded-2xl p-3 mb-4 border d-flex align-items-center justify-content-between gap-3"
          style={{
            background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.15) 0%, rgba(217, 119, 6, 0.05) 100%)',
            borderColor: 'rgba(245, 158, 11, 0.35)',
          }}
        >
          <div className="d-flex align-items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl d-flex align-items-center justify-content-center shrink-0"
              style={{
                backgroundColor: 'rgba(245, 158, 11, 0.25)',
                color: '#F59E0B',
              }}
            >
              <Coins size={18} />
            </div>
            <div className="min-w-0">
              <div className="fs-8 fw-bold" style={{ color: theme.textPrimary }}>
                Digital Gullak Spare Change
              </div>
              <div className="fs-9 text-truncate" style={{ color: theme.textMuted }}>
                {roundUpDetails > 0 ? (
                  <>
                    <strong style={{ color: '#F59E0B' }}>₹{roundUpDetails}</strong> accumulated from transactions
                  </>
                ) : (
                  'Accumulating spare change from round-ups...'
                )}
              </div>
            </div>
          </div>

          {goals.length > 0 && roundUpDetails > 0 && (
            <button
              type="button"
              onClick={() => handleSweepGullak(goals[0].id)}
              className="btn btn-sm px-3 py-1.5 rounded-xl fs-9 fw-bold border-0 text-white shrink-0 cursor-pointer transition active:scale-95"
              style={{
                background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
                boxShadow: '0 4px 12px rgba(245, 158, 11, 0.4)',
              }}
            >
              Sweep ₹{roundUpDetails}
            </button>
          )}
        </div>

        {/* Goals List */}
        <div className="d-flex flex-column gap-3 mb-3">
          {goals.map((goal) => {
            const pct = Math.min(100, Math.round((goal.currentAmount / (goal.targetAmount || 1)) * 100));
            const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);

            return (
              <div
                key={goal.id}
                className="rounded-3xl border p-3 transition-all"
                style={{
                  backgroundColor: theme.surfaceSubtle,
                  borderColor: theme.borderHairline,
                }}
              >
                <div className="d-flex align-items-center justify-content-between mb-2">
                  <div className="d-flex align-items-center gap-2.5 min-w-0">
                    <div
                      className="w-10 h-10 rounded-2xl d-flex align-items-center justify-content-center fs-5 shrink-0"
                      style={{
                        backgroundColor: `${goal.color}20`,
                        border: `1px solid ${goal.color}40`,
                      }}
                    >
                      {goal.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="fs-7 fw-bold truncate" style={{ color: theme.textPrimary }}>
                        {goal.title}
                      </div>
                      <div className="fs-9" style={{ color: theme.textMuted }}>
                        Target: {formatAmount(goal.targetAmount)}
                        {goal.targetDate && ` • By ${goal.targetDate}`}
                      </div>
                    </div>
                  </div>

                  {/* Circular Progress Ring */}
                  <div className="position-relative w-11 h-11 d-flex align-items-center justify-content-center shrink-0">
                    <svg className="w-11 h-11 -rotate-90" viewBox="0 0 36 36">
                      <circle
                        cx="18"
                        cy="18"
                        r="14"
                        fill="none"
                        stroke={theme.surfaceCard}
                        strokeWidth="3.5"
                      />
                      <circle
                        cx="18"
                        cy="18"
                        r="14"
                        fill="none"
                        stroke={goal.color}
                        strokeWidth="3.5"
                        strokeDasharray={`${(pct / 100) * 88} 88`}
                        strokeLinecap="round"
                      />
                    </svg>
                    <span
                      className="position-absolute fs-9 fw-bold"
                      style={{ fontVariantNumeric: 'tabular-nums', color: theme.textPrimary }}
                    >
                      {pct}%
                    </span>
                  </div>
                </div>

                {/* Progress Bar */}
                <div
                  className="w-100 rounded-pill overflow-hidden my-2"
                  style={{ height: '7px', backgroundColor: theme.surfaceCard }}
                >
                  <div
                    className="h-100 rounded-pill transition-all duration-500 ease-out"
                    style={{
                      width: `${Math.max(4, pct)}%`,
                      backgroundColor: goal.color,
                    }}
                  />
                </div>

                {/* Bottom stats & 1-tap actions */}
                <div className="d-flex align-items-center justify-content-between pt-1">
                  <div className="fs-8 fw-semibold" style={{ color: theme.textPrimary }}>
                    Saved: <strong style={{ color: goal.color }}>{formatAmount(goal.currentAmount)}</strong>
                    <span className="fs-9 fw-normal ms-1 text-dim">({formatAmount(remaining)} left)</span>
                  </div>

                  <div className="d-flex align-items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDepositGoalId(goal.id)}
                      className="btn btn-sm px-2.5 py-1 rounded-xl fs-9 fw-bold border-0 cursor-pointer transition active:scale-95"
                      style={{
                        backgroundColor: `${goal.color}25`,
                        color: goal.color,
                      }}
                    >
                      + Deposit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteGoal(goal.id)}
                      className="btn btn-sm btn-link p-1 text-dim text-hover-danger border-0"
                      title="Delete goal"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Add Deposit Sub-Form */}
        {depositGoalId && (
          <div
            className="rounded-2xl p-3 mb-3 border animate-fadeIn"
            style={{
              backgroundColor: `${theme.accentPrimary}15`,
              borderColor: `${theme.accentPrimary}35`,
            }}
          >
            <div className="fs-8 fw-bold mb-2" style={{ color: theme.textPrimary }}>
              Deposit Funds into Goal
            </div>
            <div className="d-flex gap-2">
              <input
                type="number"
                placeholder="Amount (₹)"
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
                className="form-control form-control-sm rounded-xl"
                style={{
                  backgroundColor: theme.surfaceCard,
                  borderColor: theme.borderHairline,
                  color: theme.textPrimary,
                }}
              />
              <button
                type="button"
                onClick={handleDeposit}
                className="btn btn-sm btn-emerald px-3 rounded-xl fw-bold"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setDepositGoalId(null)}
                className="btn btn-sm btn-secondary px-2.5 rounded-xl"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Create New Goal Expansion / Button */}
        {isCreating ? (
          <div
            className="rounded-2xl p-3 border mb-2 animate-fadeIn"
            style={{
              backgroundColor: theme.surfaceSubtle,
              borderColor: theme.borderHairline,
            }}
          >
            <div className="fs-8 fw-bold mb-2" style={{ color: theme.textPrimary }}>
              Create New Savings Target
            </div>
            <div className="d-flex flex-column gap-2">
              <input
                type="text"
                placeholder="Goal Title (e.g. Goa Trip, New Car)"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="form-control form-control-sm rounded-xl"
                style={{
                  backgroundColor: theme.surfaceCard,
                  borderColor: theme.borderHairline,
                  color: theme.textPrimary,
                }}
              />
              <div className="d-flex gap-2">
                <input
                  type="number"
                  placeholder="Target (₹)"
                  value={newTarget}
                  onChange={(e) => setNewTarget(e.target.value)}
                  className="form-control form-control-sm rounded-xl flex-1"
                  style={{
                    backgroundColor: theme.surfaceCard,
                    borderColor: theme.borderHairline,
                    color: theme.textPrimary,
                  }}
                />
                <input
                  type="date"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="form-control form-control-sm rounded-xl flex-1"
                  style={{
                    backgroundColor: theme.surfaceCard,
                    borderColor: theme.borderHairline,
                    color: theme.textPrimary,
                  }}
                />
              </div>

              {/* Emoji Picker */}
              <div className="d-flex align-items-center gap-1.5 overflow-x-auto py-1 scrollbar-none">
                {['🎯', '🛡️', '💻', '🏖️', '🚗', '💍', '🏠', '🚀', '🎁', '📱'].map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setNewIcon(emoji)}
                    className="btn btn-sm p-1 rounded-xl fs-6 border-0"
                    style={{
                      backgroundColor: newIcon === emoji ? `${theme.accentPrimary}35` : 'transparent',
                    }}
                  >
                    {emoji}
                  </button>
                ))}
              </div>

              <div className="d-flex justify-content-end gap-2 mt-1">
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  className="btn btn-sm btn-link text-dim border-0"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCreateGoal}
                  className="btn btn-sm btn-emerald px-3 rounded-xl fw-bold"
                >
                  Save Goal
                </button>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsCreating(true)}
            className="btn w-100 py-2.5 rounded-2xl fs-8 fw-bold d-flex align-items-center justify-content-center gap-2 border cursor-pointer transition active:scale-95"
            style={{
              backgroundColor: theme.surfaceSubtle,
              borderColor: theme.borderHairline,
              color: theme.accentPrimary,
            }}
          >
            <Plus size={16} />
            <span>+ Create New Savings Target</span>
          </button>
        )}
      </div>
    </div>
  );
};
