import React, { useState, useEffect } from 'react';
import { formatINR, BankAccount, ExpenseCategory } from '@expense-tracker/shared';
import { X, Plus, Calendar, Check, Trash2, Repeat, Sparkles, AlertCircle, ExternalLink } from 'lucide-react';
import { haptics } from '../../utils/haptics';
import confetti from 'canvas-confetti';

export interface SubscriptionItem {
  id: string;
  name: string;
  amount: number;
  renewalDay: number; // 1-31
  category: string;
  icon: string;
  bankAccountId?: number;
  lastPaidMonthYear?: string; // 'YYYY-MM'
}

const DEFAULT_SUBSCRIPTIONS: SubscriptionItem[] = [
  { id: '1', name: 'Spotify Premium', amount: 119, renewalDay: 15, category: 'Entertainment', icon: '🎵' },
  { id: '2', name: 'Broadband / WiFi', amount: 825, renewalDay: 1, category: 'Utilities', icon: '📶' },
  { id: '3', name: 'Mobile Recharge', amount: 349, renewalDay: 20, category: 'Utilities', icon: '📱' },
  { id: '4', name: 'Netflix', amount: 199, renewalDay: 8, category: 'Entertainment', icon: '🎬' }
];

interface Props {
  isOpen: boolean;
  onClose: () => void;
  bankAccounts?: BankAccount[];
  categories?: ExpenseCategory[];
  onLogExpense: (expense: { amount: number; description: string; categoryId: number; bankAccountId?: number; expenseDate: string }) => Promise<boolean>;
}

export const SubscriptionsModal: React.FC<Props> = ({
  isOpen,
  onClose,
  bankAccounts = [],
  categories = [],
  onLogExpense
}) => {
  const [subscriptions, setSubscriptions] = useState<SubscriptionItem[]>(() => {
    try {
      const saved = localStorage.getItem('finTracker_subscriptions_v1');
      return saved ? JSON.parse(saved) : DEFAULT_SUBSCRIPTIONS;
    } catch {
      return DEFAULT_SUBSCRIPTIONS;
    }
  });

  const [isAddingNew, setIsAddingNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newDay, setNewDay] = useState('1');
  const [newCategory, setNewCategory] = useState('Entertainment');
  const [newIcon, setNewIcon] = useState('🔁');
  const [selectedBankId, setSelectedBankId] = useState<number | undefined>(bankAccounts[0]?.id);
  const [payingId, setPayingId] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem('finTracker_subscriptions_v1', JSON.stringify(subscriptions));
  }, [subscriptions]);

  if (!isOpen) return null;

  const currentMonthYear = new Date().toISOString().slice(0, 7); // '2026-11'
  const todayDay = new Date().getDate();

  const totalMonthlyBurn = subscriptions.reduce((sum, s) => sum + Number(s.amount || 0), 0);

  const handleAddSubscription = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || Number(newAmount) <= 0) return;

    const newItem: SubscriptionItem = {
      id: Date.now().toString(),
      name: newName.trim(),
      amount: Number(newAmount),
      renewalDay: Math.min(31, Math.max(1, parseInt(newDay) || 1)),
      category: newCategory,
      icon: newIcon || '🔁',
      bankAccountId: selectedBankId
    };

    setSubscriptions([...subscriptions, newItem]);
    setNewName('');
    setNewAmount('');
    setIsAddingNew(false);
    haptics.success();
  };

  const handleDelete = (id: string) => {
    setSubscriptions(subscriptions.filter(s => s.id !== id));
    haptics.light();
  };

  const handlePay = async (sub: SubscriptionItem) => {
    setPayingId(sub.id);
    haptics.medium();

    // Match category ID
    const cat = categories.find(c => c.name.toLowerCase() === sub.category.toLowerCase()) || categories[0];
    const categoryId = cat ? cat.id : 1;

    const todayStr = new Date().toISOString().split('T')[0];
    const success = await onLogExpense({
      amount: sub.amount,
      description: `${sub.name} (Recurring Subscription)`,
      categoryId: categoryId,
      bankAccountId: sub.bankAccountId || selectedBankId || bankAccounts[0]?.id,
      expenseDate: todayStr
    });

    setPayingId(null);

    if (success) {
      haptics.success();
      try {
        confetti({ particleCount: 30, spread: 60, origin: { y: 0.6 } });
      } catch {}
      setSubscriptions(subs =>
        subs.map(s => (s.id === sub.id ? { ...s, lastPaidMonthYear: currentMonthYear } : s))
      );
    }
  };

  return (
    <div className="ios-modal-backdrop" onClick={onClose}>
      <div
        className="ios-modal-sheet animate-slideUpSpring d-flex flex-column"
        style={{
          maxWidth: '520px',
          width: '100%',
          maxHeight: 'min(94vh, 720px)',
          padding: '12px 16px max(24px, env(safe-area-inset-bottom, 24px))'
        }}
        onClick={e => e.stopPropagation()}
      >
        <div className="ios-grab-handle flex-shrink-0" />

        {/* Header */}
        <div className="d-flex align-items-center justify-content-between pb-3 mb-2 border-bottom border-white border-opacity-10">
          <div className="d-flex align-items-center gap-2">
            <div
              className="rounded-3 d-flex align-items-center justify-content-center text-white flex-shrink-0"
              style={{ width: '36px', height: '36px', background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)' }}
            >
              <Repeat size={18} />
            </div>
            <div>
              <span className="text-white fw-bold fs-7 d-block">Recurring Subscriptions & Bills</span>
              <span className="text-dim fs-8">Automated fixed monthly expenses tracker</span>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-link text-dim p-1"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        {/* Monthly Total Burn Banner */}
        <div
          className="p-3 mb-3 rounded-3 d-flex justify-content-between align-items-center"
          style={{
            background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.15) 0%, rgba(15, 23, 42, 0.8) 100%)',
            border: '1px solid rgba(129, 140, 248, 0.3)'
          }}
        >
          <div>
            <span className="text-dim fs-8 text-uppercase fw-bold d-block">Total Monthly Fixed Subscriptions</span>
            <strong className="text-white fs-5">{formatINR(totalMonthlyBurn)} <span className="fs-9 text-dim">/ month</span></strong>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-primary rounded-3 py-1 px-2.5 fs-8 fw-semibold d-flex align-items-center gap-1"
            onClick={() => {
              setIsAddingNew(!isAddingNew);
              haptics.light();
            }}
          >
            <Plus size={14} />
            <span>Add Bill</span>
          </button>
        </div>

        {/* Add New Subscription Form */}
        {isAddingNew && (
          <form onSubmit={handleAddSubscription} className="p-3 mb-3 rounded-3 animate-fadeIn" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)' }}>
            <span className="text-white fw-bold fs-8 d-block mb-2">New Subscription / Bill</span>
            <div className="row g-2 mb-2">
              <div className="col-8">
                <input
                  type="text"
                  className="ios-input p-2 rounded-2 fs-8 w-100 text-white"
                  placeholder="Service Name (e.g. Gym, Netflix)"
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  required
                />
              </div>
              <div className="col-4">
                <input
                  type="number"
                  className="ios-input p-2 rounded-2 fs-8 w-100 text-white mono-font"
                  placeholder="₹ Amount"
                  value={newAmount}
                  onChange={e => setNewAmount(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="row g-2 mb-3">
              <div className="col-6">
                <label className="text-dim fs-9 d-block mb-1">Renewal Day (1-31)</label>
                <input
                  type="number"
                  min="1"
                  max="31"
                  className="ios-input p-1.5 rounded-2 fs-8 w-100 text-white mono-font"
                  value={newDay}
                  onChange={e => setNewDay(e.target.value)}
                />
              </div>
              <div className="col-6">
                <label className="text-dim fs-9 d-block mb-1">Default Bank</label>
                <select
                  className="ios-input p-1.5 rounded-2 fs-8 w-100 text-white"
                  value={selectedBankId}
                  onChange={e => setSelectedBankId(Number(e.target.value))}
                >
                  {bankAccounts.map(b => (
                    <option key={b.id} value={b.id} className="bg-dark text-white">
                      {b.bankName}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="d-flex justify-content-end gap-2">
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary py-1 px-3 fs-8"
                onClick={() => setIsAddingNew(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-sm btn-success py-1 px-3 fs-8 fw-bold"
              >
                Save Subscription
              </button>
            </div>
          </form>
        )}

        {/* Subscription List */}
        <div className="overflow-y-auto pe-1 flex-grow-1 no-scrollbar d-flex flex-column gap-2" style={{ minHeight: 0 }}>
          {subscriptions.length === 0 ? (
            <div className="text-center py-4 text-dim fs-8">
              No subscriptions added yet. Tap "Add Bill" above to track Netflix, WiFi, or Gym.
            </div>
          ) : (
            subscriptions.map(sub => {
              const isPaidThisMonth = sub.lastPaidMonthYear === currentMonthYear;
              const daysUntil = sub.renewalDay >= todayDay
                ? sub.renewalDay - todayDay
                : 30 - (todayDay - sub.renewalDay);

              return (
                <div
                  key={sub.id}
                  className="p-2.5 rounded-3 d-flex align-items-center justify-content-between gap-2"
                  style={{
                    background: isPaidThisMonth ? 'rgba(16, 185, 129, 0.07)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${isPaidThisMonth ? 'rgba(16, 185, 129, 0.25)' : 'rgba(255,255,255,0.08)'}`
                  }}
                >
                  <div className="d-flex align-items-center gap-2.5 min-w-0">
                    <span className="fs-5 flex-shrink-0">{sub.icon || '🔁'}</span>
                    <div className="min-w-0">
                      <span className="text-white fw-bold fs-8 d-block text-truncate">{sub.name}</span>
                      <div className="d-flex align-items-center gap-1.5 flex-wrap">
                        <span className="text-dim fs-9">Renews on {sub.renewalDay}th</span>
                        {isPaidThisMonth ? (
                          <span className="badge-soft badge-soft-success py-0 px-1 fs-9 d-flex align-items-center gap-0.5">
                            <Check size={10} /> Paid this month
                          </span>
                        ) : daysUntil === 0 ? (
                          <span className="badge-soft badge-soft-danger py-0 px-1 fs-9">
                            Due Today!
                          </span>
                        ) : (
                          <span className="badge-soft badge-soft-warning py-0 px-1 fs-9">
                            Due in {daysUntil}d
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="d-flex align-items-center gap-2 flex-shrink-0">
                    <strong className="text-white fs-7 mono-font">{formatINR(sub.amount)}</strong>
                    {!isPaidThisMonth ? (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-success py-1 px-2 fs-8 rounded-3 fw-semibold d-flex align-items-center gap-1"
                        onClick={() => handlePay(sub)}
                        disabled={payingId === sub.id}
                        title="Log this bill as paid now"
                      >
                        <Check size={12} />
                        <span>{payingId === sub.id ? 'Logging...' : 'Pay'}</span>
                      </button>
                    ) : (
                      <span className="text-emerald fs-8 fw-semibold px-1">Done</span>
                    )}
                    <button
                      type="button"
                      className="btn btn-sm btn-link text-dim p-0"
                      onClick={() => handleDelete(sub.id)}
                      title="Remove subscription"
                    >
                      <Trash2 size={14} className="text-danger opacity-75" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
