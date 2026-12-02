import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  Plus,
  Trash2,
  CheckCircle2,
  X,
  CreditCard,
  AlertTriangle,
  Repeat,
  ShieldCheck,
  Zap
} from 'lucide-react';
import { formatINR, BankAccount, Loan } from '@expense-tracker/shared';
import { SemanticTheme } from '../../theme/tokens';
import { haptics } from '../../utils/haptics';
import confetti from 'canvas-confetti';

export interface RecurringBill {
  id: string;
  name: string;
  amount: number;
  renewalDay: number; // 1 - 31
  category: string;
  bankAccountId?: number;
  lastPaidMonthYear?: string;
  icon?: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  bankAccounts: BankAccount[];
  loans?: Loan[];
  onLogExpense: (expense: {
    amount: number;
    description: string;
    categoryId: number;
    bankAccountId?: number;
    expenseDate: string;
  }) => Promise<boolean>;
  theme: SemanticTheme;
  isPrivacyMode?: boolean;
}

const DEFAULT_BILLS: RecurringBill[] = [
  { id: 'b-1', name: 'Netflix Premium 4K', amount: 649, renewalDay: 5, category: 'Entertainment', icon: '🎬' },
  { id: 'b-2', name: 'Airtel Fiber Broadband', amount: 999, renewalDay: 12, category: 'Utilities', icon: '🌐' },
  { id: 'b-3', name: 'Spotify Duo Subscription', amount: 149, renewalDay: 18, category: 'Entertainment', icon: '🎵' },
  { id: 'b-4', name: 'Cult.Fit Gym Membership', amount: 1850, renewalDay: 24, category: 'Health', icon: '🏋️' },
  { id: 'b-5', name: 'Amazon Prime Annual', amount: 299, renewalDay: 28, category: 'Shopping', icon: '📦' },
];

export const BillRadarModal: React.FC<Props> = ({
  isOpen,
  onClose,
  bankAccounts = [],
  loans = [],
  onLogExpense,
  theme,
  isPrivacyMode = false,
}) => {
  const [bills, setBills] = useState<RecurringBill[]>(() => {
    try {
      const saved = localStorage.getItem('fintracker_recurring_bills_v1');
      return saved ? JSON.parse(saved) : DEFAULT_BILLS;
    } catch {
      return DEFAULT_BILLS;
    }
  });

  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newDay, setNewDay] = useState('1');
  const [newCategory, setNewCategory] = useState('Utilities');
  const [newIcon, setNewIcon] = useState('📅');
  const [payingId, setPayingId] = useState<string | null>(null);

  const formatAmount = (val: number | string) => (isPrivacyMode ? '₹••••••' : formatINR(val));

  const saveBills = (updated: RecurringBill[]) => {
    setBills(updated);
    try {
      localStorage.setItem('fintracker_recurring_bills_v1', JSON.stringify(updated));
    } catch {}
  };

  const today = new Date();
  const currentDay = today.getDate();
  const currentMonthYear = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;

  // Combined Radar items (Subscriptions + Active Loan EMIs)
  const allRadarItems = React.useMemo(() => {
    const list: Array<{
      id: string;
      name: string;
      amount: number;
      renewalDay: number;
      isLoan: boolean;
      daysUntil: number;
      isPaidThisMonth: boolean;
      icon: string;
    }> = [];

    // 1. Subscriptions
    for (const b of bills) {
      let days = b.renewalDay - currentDay;
      if (days < 0) days += 30; // next month renewal
      const isPaid = b.lastPaidMonthYear === currentMonthYear;
      list.push({
        id: b.id,
        name: b.name,
        amount: b.amount,
        renewalDay: b.renewalDay,
        isLoan: false,
        daysUntil: isPaid ? 999 : (b.renewalDay - currentDay),
        isPaidThisMonth: isPaid,
        icon: b.icon || '💳',
      });
    }

    // 2. Active Loan EMIs (excludes closed, lent, paused, and already-paid cycles)
    for (const loan of loans) {
      if (
        loan.isActive &&
        loan.direction !== 'LENT' &&
        loan.isEmiActive !== false &&
        Number(loan.currentOutstanding || 0) > 0 &&
        Number(loan.monthlyEMI || 0) > 0
      ) {
        const emiDay = loan.emiDayOfMonth || 5;
        const days = emiDay - currentDay;
        const isPaid = Boolean(loan.isPaidForCurrentCycle) || days < 0;
        list.push({
          id: `loan-${loan.id}`,
          name: `${loan.loanName} (EMI)`,
          amount: Number(loan.monthlyEMI),
          renewalDay: emiDay,
          isLoan: true,
          daysUntil: isPaid ? 999 : days,
          isPaidThisMonth: isPaid,
          icon: '🏦',
        });
      }
    }

    // Sort by soonest due
    return list.sort((a, b) => a.daysUntil - b.daysUntil);
  }, [bills, loans, currentDay, currentMonthYear]);

  const totalMonthlyCommitment = allRadarItems.reduce((sum, item) => sum + item.amount, 0);

  const handlePayBill = async (item: typeof allRadarItems[0]) => {
    setPayingId(item.id);
    haptics.medium();

    const todayStr = new Date().toISOString().split('T')[0];
    const success = await onLogExpense({
      amount: item.amount,
      description: `${item.name} Auto-Debit`,
      categoryId: 1,
      bankAccountId: bankAccounts[0]?.id,
      expenseDate: todayStr,
    });

    if (success) {
      haptics.success();
      try {
        confetti({ particleCount: 35, spread: 60, origin: { y: 0.7 } });
      } catch {}

      if (!item.isLoan) {
        const updated = bills.map((b) => {
          if (b.id === item.id) {
            return { ...b, lastPaidMonthYear: currentMonthYear };
          }
          return b;
        });
        saveBills(updated);
      }
    }
    setPayingId(null);
  };

  const handleAddBill = () => {
    const amt = Number(newAmount);
    const day = parseInt(newDay, 10);
    if (!newName.trim() || isNaN(amt) || amt <= 0 || isNaN(day) || day < 1 || day > 31) {
      alert('Please fill out a valid bill name, amount, and renewal day (1-31).');
      return;
    }

    haptics.success();
    const newBill: RecurringBill = {
      id: `b-${Date.now()}`,
      name: newName.trim(),
      amount: amt,
      renewalDay: day,
      category: newCategory,
      icon: newIcon || '📅',
    };

    saveBills([...bills, newBill]);
    setIsAdding(false);
    setNewName('');
    setNewAmount('');
    setNewDay('1');
  };

  const handleDeleteBill = (id: string) => {
    if (confirm('Delete this recurring subscription?')) {
      haptics.medium();
      saveBills(bills.filter((b) => b.id !== id));
    }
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
          padding: '24px 20px 48px 20px',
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
                background: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)',
              }}
            >
              <Repeat size={20} />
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
                Upcoming Subscriptions &amp; Radar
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
                Timeline of recurring commitments &amp; auto-debit dates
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

        {/* Total Monthly Commitments Banner (16px padding, 12px concentric radius) */}
        <div
          className="border d-flex align-items-center justify-content-between mb-4"
          style={{
            backgroundColor: theme.surfaceSubtle,
            borderColor: theme.borderHairline,
            borderRadius: '12px',
            padding: '16px',
          }}
        >
          <div>
            <div
              style={{
                fontSize: '12px',
                lineHeight: '16px',
                fontWeight: 600,
                color: theme.textSecondary,
                textTransform: 'uppercase',
                letterSpacing: '0.5px',
              }}
            >
              Committed Fixed Monthly Bills
            </div>
            <div
              className="mt-1"
              style={{
                fontSize: '22px',
                lineHeight: '28px',
                fontWeight: 700,
                color: theme.textPrimary,
              }}
            >
              {formatAmount(totalMonthlyCommitment)}
            </div>
            <div className="fw-normal mt-0.5" style={{ fontSize: '12px', color: theme.textSecondary }}>
              across {allRadarItems.length} active recurring bills
            </div>
          </div>

          <span
            className="fw-semibold"
            style={{
              fontSize: '11px',
              lineHeight: '14px',
              padding: '6px 12px',
              borderRadius: '9999px',
              backgroundColor: `${theme.accentPrimary}20`,
              color: theme.accentPrimary,
            }}
          >
            Auto-Radar Active
          </span>
        </div>

        {/* Timeline of Upcoming Items (12px gap) */}
        <div className="d-flex flex-column gap-3 mb-4">
          {allRadarItems.map((item) => {
            const isDueSoon = item.daysUntil >= 0 && item.daysUntil <= 3;
            const isOverdue = item.daysUntil < 0 && !item.isPaidThisMonth;

            let badgeText = `Due in ${item.daysUntil}d`;
            let badgeColor = theme.accentPrimary;

            if (item.isPaidThisMonth) {
              badgeText = 'Paid ✓';
              badgeColor = theme.statusSuccess;
            } else if (item.daysUntil === 0) {
              badgeText = 'Due Today!';
              badgeColor = theme.statusDanger;
            } else if (isOverdue) {
              badgeText = 'Renewed';
              badgeColor = theme.statusWarning;
            } else if (isDueSoon) {
              badgeText = `Due in ${item.daysUntil} days`;
              badgeColor = theme.statusWarning;
            }

            return (
              <div
                key={item.id}
                className="border d-flex align-items-center justify-content-between transition-all"
                style={{
                  backgroundColor: isDueSoon ? `${theme.statusWarning}10` : theme.surfaceSubtle,
                  borderColor: isDueSoon ? `${theme.statusWarning}40` : theme.borderHairline,
                  borderRadius: '14px',
                  padding: '14px 16px',
                }}
              >
                <div className="d-flex align-items-center gap-3 min-w-0">
                  <div
                    className="d-flex align-items-center justify-content-center flex-shrink-0"
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '12px',
                      backgroundColor: `${badgeColor}18`,
                      fontSize: '20px',
                    }}
                  >
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <div style={{ fontSize: '14px', lineHeight: '18px', fontWeight: 600, color: theme.textPrimary }}>
                      {item.name}
                    </div>
                    <div style={{ fontSize: '12px', lineHeight: '16px', color: theme.textSecondary }}>
                      Renews every {item.renewalDay}th of the month
                    </div>
                  </div>
                </div>

                <div className="d-flex align-items-center gap-2 flex-shrink-0 ms-2">
                  <div className="text-end">
                    <div style={{ fontSize: '16px', lineHeight: '24px', fontWeight: 700, color: theme.textPrimary }}>
                      {formatAmount(item.amount)}
                    </div>
                    <span
                      className="d-inline-block fw-semibold"
                      style={{
                        fontSize: '11px',
                        lineHeight: '14px',
                        padding: '2px 8px',
                        borderRadius: '9999px',
                        backgroundColor: `${badgeColor}18`,
                        color: badgeColor,
                      }}
                    >
                      {badgeText}
                    </span>
                  </div>

                  {!item.isPaidThisMonth && (
                    <button
                      type="button"
                      disabled={payingId === item.id}
                      onClick={() => handlePayBill(item)}
                      className="border-0 text-white cursor-pointer transition active:scale-95"
                      style={{
                        height: '36px',
                        padding: '0 14px',
                        borderRadius: '10px',
                        fontSize: '12px',
                        fontWeight: 600,
                        background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                      }}
                      title="Quick pay & record expense"
                    >
                      {payingId === item.id ? '...' : 'Pay'}
                    </button>
                  )}

                  {!item.isLoan && (
                    <button
                      type="button"
                      onClick={() => handleDeleteBill(item.id)}
                      className="d-flex align-items-center justify-content-center border-0 cursor-pointer transition active:scale-90"
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '10px',
                        backgroundColor: 'transparent',
                        color: theme.textMuted,
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Add New Subscription Form (Rule 4: Standard 50px input & button heights, 16px font size) */}
        {isAdding ? (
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
              Add Recurring Subscription / Bill
            </div>

            <div className="d-flex flex-column gap-3">
              <div>
                <label style={{ fontSize: '12px', lineHeight: '16px', fontWeight: 600, color: theme.textSecondary, display: 'block', marginBottom: '8px' }}>
                  Subscription Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Netflix, Airtel Fiber, Gym, iCloud"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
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
                    Monthly Cost (₹)
                  </label>
                  <input
                    type="number"
                    placeholder="e.g. 649"
                    value={newAmount}
                    onChange={(e) => setNewAmount(e.target.value)}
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
                    Renewal Day (1-31)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    placeholder="Day of Month"
                    value={newDay}
                    onChange={(e) => setNewDay(e.target.value)}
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

              {/* Emoji Icons (44x44 touch target compliant) */}
              <div>
                <label style={{ fontSize: '12px', lineHeight: '16px', fontWeight: 600, color: theme.textSecondary, display: 'block', marginBottom: '8px' }}>
                  Bill Icon
                </label>
                <div className="d-flex align-items-center gap-2 overflow-x-auto py-1 scrollbar-none">
                  {['🎬', '🎵', '🌐', '🏋️', '📦', '📱', '⚡', '💧', '🚗', '📰'].map((emoji) => (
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

              {/* Action Buttons */}
              <div className="d-flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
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
                  onClick={handleAddBill}
                  className="flex-1 border-0 text-white cursor-pointer transition active:scale-95"
                  style={{
                    height: '50px',
                    borderRadius: '12px',
                    fontSize: '16px',
                    fontWeight: 600,
                    background: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)',
                    boxShadow: '0 4px 14px rgba(236, 72, 153, 0.35)',
                  }}
                >
                  Save Subscription
                </button>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsAdding(true)}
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
            <span>+ Add New Subscription / Auto-Debit</span>
          </button>
        )}
      </div>
    </div>
  );
};
