import React, { useState, useEffect } from 'react';
import { formatINR, BankAccount } from '@expense-tracker/shared';
import { Calendar, Check, AlertCircle, X, Repeat, ArrowRight, Zap } from 'lucide-react';
import { SubscriptionItem } from '../Subscriptions/SubscriptionsModal';
import { haptics } from '../../utils/haptics';
import confetti from 'canvas-confetti';

interface Props {
  bankAccounts?: BankAccount[];
  onOpenSubscriptions: () => void;
  onLogExpense: (expense: { amount: number; description: string; categoryId: number; bankAccountId?: number; expenseDate: string }) => Promise<boolean>;
}

export const UpcomingBillsBanner: React.FC<Props> = ({
  bankAccounts = [],
  onOpenSubscriptions,
  onLogExpense
}) => {
  const [subscriptions, setSubscriptions] = useState<SubscriptionItem[]>([]);
  const [isDismissed, setIsDismissed] = useState(false);
  const [payingId, setPayingId] = useState<string | null>(null);

  const loadSubscriptions = () => {
    try {
      const saved = localStorage.getItem('finTracker_subscriptions_v1');
      if (saved) {
        setSubscriptions(JSON.parse(saved));
      }
    } catch {}
  };

  useEffect(() => {
    loadSubscriptions();
    const handleStorage = () => loadSubscriptions();
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  if (isDismissed || subscriptions.length === 0) return null;

  const today = new Date();
  const currentDay = today.getDate();
  const currentMonthYear = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;

  // Find bills due in <= 3 days or overdue for current month
  const dueBills = subscriptions.filter(sub => {
    if (sub.lastPaidMonthYear === currentMonthYear) return false; // Already paid
    const daysUntil = sub.renewalDay - currentDay;
    return daysUntil <= 3; // due today, overdue (daysUntil <= 0) or in 1-3 days
  });

  if (dueBills.length === 0) return null;

  const handleQuickPay = async (sub: SubscriptionItem) => {
    setPayingId(sub.id);
    haptics.medium();

    const todayStr = new Date().toISOString().split('T')[0];
    const success = await onLogExpense({
      amount: sub.amount,
      description: `${sub.name} (Recurring Bill)`,
      categoryId: 1,
      bankAccountId: sub.bankAccountId || bankAccounts[0]?.id,
      expenseDate: todayStr
    });

    if (success) {
      // Mark as paid for this month
      const updated = subscriptions.map(s => {
        if (s.id === sub.id) {
          return { ...s, lastPaidMonthYear: currentMonthYear };
        }
        return s;
      });
      setSubscriptions(updated);
      localStorage.setItem('finTracker_subscriptions_v1', JSON.stringify(updated));

      try {
        confetti({
          particleCount: 40,
          spread: 60,
          origin: { y: 0.7 }
        });
      } catch {}
      haptics.success();
    }
    setPayingId(null);
  };

  const totalDueAmount = dueBills.reduce((acc, b) => acc + Number(b.amount || 0), 0);

  return (
    <div
      className="p-3 mb-3 rounded-4 shadow-sm animate-fadeIn position-relative overflow-hidden"
      style={{
        background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.12) 0%, rgba(15, 23, 42, 0.85) 100%)',
        border: '1px solid rgba(245, 158, 11, 0.35)',
        backdropFilter: 'blur(16px)'
      }}
    >
      <div className="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
        <div className="d-flex align-items-center gap-2">
          <div
            className="rounded-circle d-flex align-items-center justify-content-center text-white shadow-sm flex-shrink-0"
            style={{ width: '28px', height: '28px', background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' }}
          >
            <Repeat size={14} />
          </div>
          <div>
            <div className="d-flex align-items-center gap-1.5 flex-wrap">
              <span className="text-white fw-bold fs-7">Upcoming Fixed Bills Due</span>
              <span className="badge-soft badge-soft-warning py-0 px-1.5 fs-9 fw-bold">
                {dueBills.length} Bill{dueBills.length > 1 ? 's' : ''} ({formatINR(totalDueAmount)})
              </span>
            </div>
            <span className="text-dim fs-9">Due within the next 3 days. Tap to log & deduct from balance.</span>
          </div>
        </div>

        <div className="d-flex align-items-center gap-1.5">
          <button
            type="button"
            className="btn btn-sm btn-link text-dim p-0 text-decoration-none fs-8"
            onClick={onOpenSubscriptions}
          >
            Manage All <ArrowRight size={12} />
          </button>
          <button
            type="button"
            className="btn btn-sm btn-link text-dim p-0 ms-1"
            onClick={() => setIsDismissed(true)}
            title="Dismiss for this session"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* List of Due Bills */}
      <div className="d-flex flex-column gap-1.5">
        {dueBills.map(bill => {
          const daysUntil = bill.renewalDay - currentDay;
          const isOverdue = daysUntil < 0;
          const isDueToday = daysUntil === 0;

          return (
            <div
              key={bill.id}
              className="d-flex align-items-center justify-content-between p-2 rounded-3 bg-white bg-opacity-5 border border-white border-opacity-10"
            >
              <div className="d-flex align-items-center gap-2 min-w-0 flex-grow-1 overflow-hidden">
                <span className="fs-6 flex-shrink-0">{bill.icon || '🔁'}</span>
                <div className="min-w-0 flex-grow-1 overflow-hidden">
                  <div className="text-white fw-semibold fs-8 text-truncate">{bill.name}</div>
                  <div className="fs-9 text-dim d-flex align-items-center gap-1 flex-wrap text-truncate">
                    <span className={isDueToday ? 'text-warning fw-bold' : isOverdue ? 'text-danger fw-bold' : 'text-emerald'}>
                      {isDueToday ? '⚠️ Due Today' : isOverdue ? `🚨 Overdue (Day ${bill.renewalDay})` : `In ${daysUntil}d`}
                    </span>
                    <span>• {bill.category}</span>
                  </div>
                </div>
              </div>

              <div className="d-flex align-items-center gap-1.5 flex-shrink-0 ms-2">
                <span className="mono-font fw-bold text-white fs-8">
                  {formatINR(bill.amount)}
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-success py-1 px-2.5 rounded-3 fs-9 fw-bold d-flex align-items-center gap-1 shadow-sm"
                  style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', border: 'none' }}
                  onClick={() => handleQuickPay(bill)}
                  disabled={payingId === bill.id}
                >
                  {payingId === bill.id ? (
                    <span className="spinner-border spinner-border-sm" style={{ width: '10px', height: '10px' }} />
                  ) : (
                    <>
                      <Zap size={11} /> Pay
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
