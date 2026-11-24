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

    // 2. Active Loan EMIs
    for (const loan of loans) {
      if (loan.isActive && loan.monthlyEMI) {
        const emiDay = loan.emiDayOfMonth || 5;
        let days = emiDay - currentDay;
        list.push({
          id: `loan-${loan.id}`,
          name: `${loan.loanName} (EMI)`,
          amount: Number(loan.monthlyEMI),
          renewalDay: emiDay,
          isLoan: true,
          daysUntil: days,
          isPaidThisMonth: days < 0,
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
        {/* Modal Header */}
        <div className="d-flex align-items-center justify-content-between mb-3">
          <div className="d-flex align-items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-2xl d-flex align-items-center justify-content-center text-white"
              style={{ background: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)' }}
            >
              <Repeat size={18} />
            </div>
            <div>
              <h5 className="fs-6 fw-bold mb-0" style={{ color: theme.textPrimary }}>
                Upcoming Subscriptions &amp; EMI Radar
              </h5>
              <span className="fs-9" style={{ color: theme.textMuted }}>
                Timeline of recurring commitments &amp; auto-debit dates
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

        {/* Total Monthly Commitments Banner */}
        <div
          className="rounded-2xl p-3 mb-3 border d-flex align-items-center justify-content-between"
          style={{
            backgroundColor: theme.surfaceSubtle,
            borderColor: theme.borderHairline,
          }}
        >
          <div>
            <div className="fs-9 text-uppercase tracking-wider fw-bold" style={{ color: theme.textMuted }}>
              Committed Fixed Monthly Bills
            </div>
            <div className="fs-6 fw-bold mt-0.5" style={{ color: theme.textPrimary }}>
              {formatAmount(totalMonthlyCommitment)}
              <span className="fs-9 fw-normal ms-1 text-dim">across {allRadarItems.length} active bills</span>
            </div>
          </div>

          <span
            className="px-2.5 py-1 rounded-full fs-9 fw-bold"
            style={{
              backgroundColor: `${theme.accentPrimary}20`,
              color: theme.accentPrimary,
            }}
          >
            Auto-Radar Active
          </span>
        </div>

        {/* Timeline of Upcoming Items */}
        <div className="d-flex flex-column gap-2.5 mb-3">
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
                className="rounded-2xl border p-3 d-flex align-items-center justify-content-between transition-all"
                style={{
                  backgroundColor: isDueSoon ? `${theme.statusWarning}10` : theme.surfaceSubtle,
                  borderColor: isDueSoon ? `${theme.statusWarning}40` : theme.borderHairline,
                }}
              >
                <div className="d-flex align-items-center gap-2.5 min-w-0">
                  <div
                    className="w-10 h-10 rounded-2xl d-flex align-items-center justify-content-center fs-5 shrink-0"
                    style={{
                      backgroundColor: `${badgeColor}18`,
                    }}
                  >
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="fs-8 fw-bold truncate" style={{ color: theme.textPrimary }}>
                      {item.name}
                    </div>
                    <div className="fs-9" style={{ color: theme.textMuted }}>
                      Renews every {item.renewalDay}th of the month
                    </div>
                  </div>
                </div>

                <div className="d-flex align-items-center gap-2 flex-shrink-0 ms-2">
                  <div className="text-end">
                    <div className="fs-8 fw-bold" style={{ color: theme.textPrimary }}>
                      {formatAmount(item.amount)}
                    </div>
                    <span
                      className="px-2 py-0.5 rounded-full fs-9 fw-semibold d-inline-block"
                      style={{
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
                      className="btn btn-sm btn-emerald py-1 px-2.5 rounded-xl fs-9 fw-bold"
                      title="Quick pay & record expense"
                    >
                      {payingId === item.id ? '...' : 'Pay'}
                    </button>
                  )}

                  {!item.isLoan && (
                    <button
                      type="button"
                      onClick={() => handleDeleteBill(item.id)}
                      className="btn btn-sm btn-link p-1 text-dim text-hover-danger border-0"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Add New Subscription Form */}
        {isAdding ? (
          <div
            className="rounded-2xl p-3 border mb-2 animate-fadeIn"
            style={{
              backgroundColor: theme.surfaceSubtle,
              borderColor: theme.borderHairline,
            }}
          >
            <div className="fs-8 fw-bold mb-2" style={{ color: theme.textPrimary }}>
              Add Recurring Subscription / Bill
            </div>
            <div className="d-flex flex-column gap-2">
              <input
                type="text"
                placeholder="Bill Name (e.g. Disney+ Hotstar)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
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
                  placeholder="Amount (₹)"
                  value={newAmount}
                  onChange={(e) => setNewAmount(e.target.value)}
                  className="form-control form-control-sm rounded-xl flex-1"
                  style={{
                    backgroundColor: theme.surfaceCard,
                    borderColor: theme.borderHairline,
                    color: theme.textPrimary,
                  }}
                />
                <input
                  type="number"
                  min={1}
                  max={31}
                  placeholder="Renewal Day (1-31)"
                  value={newDay}
                  onChange={(e) => setNewDay(e.target.value)}
                  className="form-control form-control-sm rounded-xl flex-1"
                  style={{
                    backgroundColor: theme.surfaceCard,
                    borderColor: theme.borderHairline,
                    color: theme.textPrimary,
                  }}
                />
              </div>

              {/* Emoji Icons */}
              <div className="d-flex align-items-center gap-1.5 overflow-x-auto py-1 scrollbar-none">
                {['🎬', '🎵', '🌐', '🏋️', '📦', '📱', '⚡', '💧', '🚗', '📰'].map((emoji) => (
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
                  onClick={() => setIsAdding(false)}
                  className="btn btn-sm btn-link text-dim border-0"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAddBill}
                  className="btn btn-sm btn-emerald px-3 rounded-xl fw-bold"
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
            className="btn w-100 py-2.5 rounded-2xl fs-8 fw-bold d-flex align-items-center justify-content-center gap-2 border cursor-pointer transition active:scale-95"
            style={{
              backgroundColor: theme.surfaceSubtle,
              borderColor: theme.borderHairline,
              color: theme.accentPrimary,
            }}
          >
            <Plus size={16} />
            <span>+ Add New Subscription / Auto-Debit</span>
          </button>
        )}
      </div>
    </div>
  );
};
