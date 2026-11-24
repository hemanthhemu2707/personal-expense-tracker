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
        backgroundColor: 'rgba(9, 13, 22, 0.75)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        zIndex: 1050,
      }}
      onClick={onClose}
    >
      <div
        className="w-100 border shadow-2xl animate-scaleUp overflow-y-auto"
        style={{
          backgroundColor: theme.surfaceCard,
          borderColor: theme.borderHairline,
          borderRadius: '20px',
          padding: '20px',
          maxWidth: '520px',
          maxHeight: '90vh',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header (8pt rhythm & 44px min touch target) */}
        <div className="d-flex align-items-center justify-content-between mb-4">
          <div className="d-flex align-items-center gap-3">
            <div
              className="d-flex align-items-center justify-content-center text-white flex-shrink-0"
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
              }}
            >
              <PiggyBank size={20} />
            </div>
            <div>
              <h3
                className="mb-0"
                style={{
                  fontSize: '18px',
                  lineHeight: '24px',
                  fontWeight: 600,
                  color: theme.textPrimary,
                }}
              >
                Smart Savings Goals &amp; Gullak
              </h3>
              <p
                className="mb-0"
                style={{
                  fontSize: '14px',
                  lineHeight: '20px',
                  fontWeight: 400,
                  color: theme.textSecondary,
                }}
              >
                Target pots, circular progress &amp; spare-change roundups
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="d-flex align-items-center justify-content-center rounded-full border-0 cursor-pointer transition active:scale-90"
            style={{
              width: '44px',
              height: '44px',
              backgroundColor: theme.surfaceSubtle,
              color: theme.textSecondary,
            }}
            title="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        {/* Digital Gullak Round-Up Sweep Banner (Concentric 12px radius, 16px padding) */}
        <div
          className="border d-flex align-items-center justify-content-between gap-3 mb-4"
          style={{
            background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.12) 0%, rgba(217, 119, 6, 0.04) 100%)',
            borderColor: 'rgba(245, 158, 11, 0.35)',
            borderRadius: '12px',
            padding: '16px',
          }}
        >
          <div className="d-flex align-items-center gap-3 min-w-0">
            <div
              className="d-flex align-items-center justify-content-center flex-shrink-0"
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                backgroundColor: 'rgba(245, 158, 11, 0.25)',
                color: '#F59E0B',
              }}
            >
              <Coins size={20} />
            </div>
            <div className="min-w-0">
              <div style={{ fontSize: '14px', lineHeight: '20px', fontWeight: 600, color: theme.textPrimary }}>
                Digital Gullak Spare Change
              </div>
              <div className="text-truncate" style={{ fontSize: '12px', lineHeight: '16px', color: theme.textSecondary }}>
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
              className="border-0 text-white flex-shrink-0 cursor-pointer transition active:scale-95"
              style={{
                height: '38px',
                padding: '0 16px',
                borderRadius: '10px',
                fontSize: '12px',
                fontWeight: 600,
                background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
                boxShadow: '0 4px 12px rgba(245, 158, 11, 0.35)',
              }}
            >
              Sweep ₹{roundUpDetails}
            </button>
          )}
        </div>

        {/* Goals List (16px internal padding, 12px gap) */}
        <div className="d-flex flex-column gap-3 mb-4">
          {goals.map((goal) => {
            const pct = Math.min(100, Math.round((goal.currentAmount / (goal.targetAmount || 1)) * 100));
            const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);

            return (
              <div
                key={goal.id}
                className="border transition-all"
                style={{
                  backgroundColor: theme.surfaceSubtle,
                  borderColor: theme.borderHairline,
                  borderRadius: '16px',
                  padding: '16px',
                }}
              >
                <div className="d-flex align-items-center justify-content-between mb-3">
                  <div className="d-flex align-items-center gap-3 min-w-0">
                    <div
                      className="d-flex align-items-center justify-content-center flex-shrink-0"
                      style={{
                        width: '40px',
                        height: '40px',
                        borderRadius: '12px',
                        backgroundColor: `${goal.color}20`,
                        border: `1px solid ${goal.color}40`,
                        fontSize: '20px',
                      }}
                    >
                      {goal.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="text-truncate" style={{ fontSize: '16px', lineHeight: '24px', fontWeight: 600, color: theme.textPrimary }}>
                        {goal.title}
                      </div>
                      <div style={{ fontSize: '12px', lineHeight: '16px', color: theme.textSecondary }}>
                        Target: {formatAmount(goal.targetAmount)}
                        {goal.targetDate && ` • By ${goal.targetDate}`}
                      </div>
                    </div>
                  </div>

                  {/* Circular Progress Ring */}
                  <div className="position-relative d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: '44px', height: '44px' }}>
                    <svg className="w-100 h-100 -rotate-90" viewBox="0 0 36 36">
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
                      className="position-absolute fw-bold"
                      style={{ fontSize: '11px', fontVariantNumeric: 'tabular-nums', color: theme.textPrimary }}
                    >
                      {pct}%
                    </span>
                  </div>
                </div>

                {/* Progress Bar (8pt height) */}
                <div
                  className="w-100 rounded-pill overflow-hidden my-2"
                  style={{ height: '8px', backgroundColor: theme.surfaceCard }}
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
                <div className="d-flex align-items-center justify-content-between pt-2">
                  <div style={{ fontSize: '14px', lineHeight: '20px', color: theme.textPrimary, fontWeight: 500 }}>
                    Saved: <strong style={{ color: goal.color, fontWeight: 700 }}>{formatAmount(goal.currentAmount)}</strong>
                    <span className="ms-1" style={{ fontSize: '12px', color: theme.textSecondary }}>({formatAmount(remaining)} left)</span>
                  </div>

                  <div className="d-flex align-items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDepositGoalId(goal.id)}
                      className="border-0 cursor-pointer transition active:scale-95"
                      style={{
                        height: '36px',
                        padding: '0 14px',
                        borderRadius: '10px',
                        fontSize: '12px',
                        lineHeight: '16px',
                        fontWeight: 600,
                        backgroundColor: `${goal.color}25`,
                        color: goal.color,
                      }}
                    >
                      + Deposit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteGoal(goal.id)}
                      className="d-flex align-items-center justify-content-center border-0 cursor-pointer transition active:scale-90"
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '10px',
                        backgroundColor: 'transparent',
                        color: theme.textMuted,
                      }}
                      title="Delete goal"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Add Deposit Sub-Form (Rule 4: Standard 50px input & button heights, 16px font size) */}
        {depositGoalId && (
          <div
            className="border mb-4 animate-fadeIn"
            style={{
              backgroundColor: theme.surfaceSubtle,
              borderColor: `${theme.accentPrimary}40`,
              borderRadius: '12px',
              padding: '16px',
            }}
          >
            <div
              className="mb-2"
              style={{
                fontSize: '12px',
                lineHeight: '16px',
                fontWeight: 600,
                color: theme.textSecondary,
                textTransform: 'uppercase',
                letterSpacing: '0.5px',
              }}
            >
              Deposit Funds into Goal
            </div>
            <div className="d-flex gap-2">
              <input
                type="number"
                placeholder="Deposit Amount (₹)"
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
                className="form-control flex-1"
                style={{
                  height: '50px',
                  backgroundColor: theme.surfaceCard,
                  borderColor: theme.borderHairline,
                  color: theme.textPrimary,
                  borderRadius: '12px',
                  fontSize: '16px', // Rule 2: Minimum 16px
                  padding: '0 16px',
                }}
              />
              <button
                type="button"
                onClick={handleDeposit}
                className="border-0 text-white cursor-pointer transition active:scale-95"
                style={{
                  height: '50px',
                  padding: '0 20px',
                  borderRadius: '12px',
                  fontSize: '16px',
                  fontWeight: 600,
                  background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                }}
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setDepositGoalId(null)}
                className="border cursor-pointer transition active:scale-95"
                style={{
                  height: '50px',
                  padding: '0 16px',
                  borderRadius: '12px',
                  fontSize: '14px',
                  fontWeight: 500,
                  backgroundColor: theme.surfaceCard,
                  borderColor: theme.borderHairline,
                  color: theme.textSecondary,
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Create New Goal Sub-Form (Strictly adheres to 8pt spacing, 50px inputs, 16px font size) */}
        {isCreating ? (
          <div
            className="border mb-3 animate-fadeIn"
            style={{
              backgroundColor: theme.surfaceSubtle,
              borderColor: theme.borderHairline,
              borderRadius: '12px',
              padding: '16px',
            }}
          >
            <div
              className="mb-3"
              style={{
                fontSize: '12px',
                lineHeight: '16px',
                fontWeight: 600,
                color: theme.textSecondary,
                textTransform: 'uppercase',
                letterSpacing: '0.5px',
              }}
            >
              Create New Savings Target
            </div>

            <div className="d-flex flex-column gap-3">
              <div>
                <label style={{ fontSize: '12px', lineHeight: '16px', fontWeight: 600, color: theme.textSecondary, display: 'block', marginBottom: '8px' }}>
                  Goal Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Goa Trip, New Laptop, Rainy Day Fund"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="form-control"
                  style={{
                    height: '50px',
                    backgroundColor: theme.surfaceCard,
                    borderColor: theme.borderHairline,
                    color: theme.textPrimary,
                    borderRadius: '12px',
                    fontSize: '16px', // Rule 2: Minimum 16px
                    padding: '0 16px',
                  }}
                />
              </div>

              <div className="d-flex gap-3">
                <div className="flex-1">
                  <label style={{ fontSize: '12px', lineHeight: '16px', fontWeight: 600, color: theme.textSecondary, display: 'block', marginBottom: '8px' }}>
                    Target Amount (₹)
                  </label>
                  <input
                    type="number"
                    placeholder="e.g. 50000"
                    value={newTarget}
                    onChange={(e) => setNewTarget(e.target.value)}
                    className="form-control"
                    style={{
                      height: '50px',
                      backgroundColor: theme.surfaceCard,
                      borderColor: theme.borderHairline,
                      color: theme.textPrimary,
                      borderRadius: '12px',
                      fontSize: '16px',
                      padding: '0 16px',
                    }}
                  />
                </div>

                <div className="flex-1">
                  <label style={{ fontSize: '12px', lineHeight: '16px', fontWeight: 600, color: theme.textSecondary, display: 'block', marginBottom: '8px' }}>
                    Target Date
                  </label>
                  <input
                    type="date"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="form-control"
                    style={{
                      height: '50px',
                      backgroundColor: theme.surfaceCard,
                      borderColor: theme.borderHairline,
                      color: theme.textPrimary,
                      borderRadius: '12px',
                      fontSize: '16px',
                      padding: '0 16px',
                    }}
                  />
                </div>
              </div>

              {/* Emoji Icon Picker (44x44 touch target compliant) */}
              <div>
                <label style={{ fontSize: '12px', lineHeight: '16px', fontWeight: 600, color: theme.textSecondary, display: 'block', marginBottom: '8px' }}>
                  Target Icon
                </label>
                <div className="d-flex align-items-center gap-2 overflow-x-auto py-1 scrollbar-none">
                  {['🎯', '🛡️', '💻', '🏖️', '🚗', '💍', '🏠', '🚀', '🎁', '📱'].map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setNewIcon(emoji)}
                      className="d-flex align-items-center justify-content-center border-0 cursor-pointer transition active:scale-90"
                      style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '12px',
                        fontSize: '20px',
                        backgroundColor: newIcon === emoji ? `${theme.accentPrimary}30` : theme.surfaceCard,
                        border: newIcon === emoji ? `2px solid ${theme.accentPrimary}` : `1px solid ${theme.borderHairline}`,
                      }}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>

              {/* Action Buttons Row */}
              <div className="d-flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  className="border cursor-pointer transition active:scale-95"
                  style={{
                    height: '50px',
                    padding: '0 20px',
                    borderRadius: '12px',
                    fontSize: '14px',
                    fontWeight: 500,
                    backgroundColor: theme.surfaceCard,
                    borderColor: theme.borderHairline,
                    color: theme.textSecondary,
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCreateGoal}
                  className="flex-1 border-0 text-white cursor-pointer transition active:scale-95"
                  style={{
                    height: '50px',
                    borderRadius: '12px',
                    fontSize: '16px',
                    fontWeight: 600,
                    background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                    boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)',
                  }}
                >
                  Save Savings Target
                </button>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsCreating(true)}
            className="w-100 d-flex align-items-center justify-content-center gap-2 border cursor-pointer transition active:scale-95"
            style={{
              height: '50px',
              borderRadius: '12px',
              fontSize: '16px',
              fontWeight: 600,
              backgroundColor: theme.surfaceSubtle,
              borderColor: theme.borderHairline,
              color: theme.accentPrimary,
            }}
          >
            <Plus size={20} />
            <span>+ Create New Savings Target</span>
          </button>
        )}
      </div>
    </div>
  );
};
