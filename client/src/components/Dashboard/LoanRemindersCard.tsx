import React, { useState, useMemo } from 'react';
import { Loan, BankAccount, formatINR, formatDateIndian } from '@expense-tracker/shared';
import {
  Bell,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Landmark,
  CreditCard,
  ArrowRight,
  TrendingDown,
  ChevronRight,
  AlertCircle,
  ShieldCheck,
  HandCoins,
  Coins
} from 'lucide-react';

interface Props {
  loans: Loan[];
  bankAccounts?: BankAccount[];
  onOpenRepay?: (loan: Loan) => void;
  onOpenAck?: (loan: Loan) => void;
  onNavigateToDebts?: () => void;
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

export const LoanRemindersCard: React.FC<Props> = ({
  loans,
  bankAccounts = [],
  onOpenRepay,
  onOpenAck,
  onNavigateToDebts
}) => {
  const [activeFilter, setActiveFilter] = useState<'all' | 'borrowed' | 'lent'>('all');

  const today = useMemo(() => new Date(), []);
  const todayDate = today.getDate();

  // Total Liquid Cash in bank accounts
  const totalLiquid = useMemo(() => {
    return bankAccounts.reduce((sum, b) => sum + Number(b.currentBalance || 0), 0);
  }, [bankAccounts]);

  // Active Loans
  const activeLoans = useMemo(() => {
    return loans.filter(l => l.isActive !== false);
  }, [loans]);

  // Borrowed Loans with EMI commitments
  const borrowedLoans = useMemo(() => {
    return activeLoans.filter(l => l.direction !== 'LENT');
  }, [activeLoans]);

  // Lent Loans
  const lentLoans = useMemo(() => {
    return activeLoans.filter(l => l.direction === 'LENT');
  }, [activeLoans]);

  // Total Monthly EMI Commitments
  const totalMonthlyCommitments = useMemo(() => {
    return borrowedLoans
      .filter(l => l.isEmiActive !== false)
      .reduce((sum, l) => sum + Number(l.monthlyEMI || 0), 0);
  }, [borrowedLoans]);

  // Compute due timeline items
  const loanTimelineItems = useMemo(() => {
    return activeLoans.map(loan => {
      const isLent = loan.direction === 'LENT';

      if (isLent) {
        let daysUntilDue: number | undefined = undefined;
        let isOverdue = false;
        let dueLabel = 'No due date set';

        if (loan.dueDate) {
          const dueObj = new Date(loan.dueDate);
          const diffMs = dueObj.getTime() - today.getTime();
          daysUntilDue = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
          isOverdue = daysUntilDue < 0;

          if (isOverdue) {
            dueLabel = `Overdue by ${Math.abs(daysUntilDue)} days`;
          } else if (daysUntilDue === 0) {
            dueLabel = 'Promised recovery due Today!';
          } else {
            dueLabel = `Due in ${daysUntilDue} days (${formatDateIndian(loan.dueDate)})`;
          }
        }

        return {
          loan,
          isLent: true,
          title: loan.borrowerName ? `Lent to ${loan.borrowerName}` : loan.loanName,
          subtitle: 'Money Lent Recovery',
          amount: loan.currentOutstanding,
          amountLabel: 'To Recover',
          dueLabel,
          daysUntilDue,
          isOverdue,
          categoryIcon: '💸',
          badgeClass: isOverdue ? 'badge-soft-danger' : 'badge-soft-success',
          actionLabel: 'Acknowledge Recovery'
        };
      } else {
        // Borrowed Loan / EMI
        const emiDay = loan.emiDayOfMonth || 5;
        let daysUntilEmi = emiDay - todayDate;
        let nextDueDateStr = '';

        if (daysUntilEmi < 0) {
          // Passed this month's day; next is next month
          const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, emiDay);
          const diffMs = nextMonth.getTime() - today.getTime();
          daysUntilEmi = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
          nextDueDateStr = `Next Auto-Debit on ${getOrdinalSuffix(emiDay)} of next month`;
        } else if (daysUntilEmi === 0) {
          nextDueDateStr = `Auto-Debit Due Today (${getOrdinalSuffix(emiDay)})`;
        } else {
          nextDueDateStr = `Auto-Debit due in ${daysUntilEmi} days (${getOrdinalSuffix(emiDay)})`;
        }

        const isUrgent = daysUntilEmi <= 3;

        return {
          loan,
          isLent: false,
          title: loan.loanName,
          subtitle: `${loan.loanType || 'Bank Loan'} • Outstanding: ${formatINR(loan.currentOutstanding)}`,
          amount: loan.monthlyEMI > 0 ? loan.monthlyEMI : loan.currentOutstanding,
          amountLabel: loan.monthlyEMI > 0 ? 'Monthly EMI' : 'Outstanding',
          dueLabel: nextDueDateStr,
          daysUntilDue: daysUntilEmi,
          isOverdue: false,
          isUrgent,
          categoryIcon: loan.loanType === 'Credit Card' ? '💳' : loan.loanType === 'Gold Loan' ? '💰' : '🏦',
          badgeClass: isUrgent ? 'badge-soft-warning' : 'badge-soft-info',
          actionLabel: 'Pay EMI'
        };
      }
    });
  }, [activeLoans, todayDate, today]);

  // Filtered timeline
  const filteredTimeline = useMemo(() => {
    return loanTimelineItems.filter(item => {
      if (activeFilter === 'borrowed') return !item.isLent;
      if (activeFilter === 'lent') return item.isLent;
      return true;
    });
  }, [loanTimelineItems, activeFilter]);

  if (activeLoans.length === 0) return null;

  return (
    <div
      className="glass-card p-3 p-md-4 rounded-4 mb-4 position-relative overflow-hidden"
      style={{
        background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.95) 0%, rgba(20, 27, 45, 0.95) 100%)',
        border: '1px solid rgba(255, 255, 255, 0.08)'
      }}
    >
      {/* Header */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-3">
        <div className="d-flex align-items-center gap-2.5">
          <div
            className="rounded-3 d-flex align-items-center justify-content-center text-warning"
            style={{ width: '40px', height: '40px', background: 'rgba(245, 158, 11, 0.15)' }}
          >
            <Bell size={20} />
          </div>
          <div>
            <div className="d-flex align-items-center gap-2">
              <h6 className="text-white fw-bold mb-0">Loan Due Dates & EMI Deduction Reminders</h6>
              <span className="badge-soft badge-soft-warning fs-9 px-2">
                {borrowedLoans.length} Active Debts
              </span>
            </div>
            <span className="text-dim fs-8">
              Auto-debit calendar, payment due alerts & liquid coverage check
            </span>
          </div>
        </div>

        {/* Filter Pills & View Link */}
        <div className="d-flex align-items-center gap-2">
          <div
            className="p-1 rounded-3 d-flex align-items-center"
            style={{ background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255, 255, 255, 0.08)' }}
          >
            <button
              type="button"
              className={`btn btn-sm px-2.5 py-1 rounded-2 fs-8 fw-semibold ${
                activeFilter === 'all' ? 'btn-success text-white shadow-sm' : 'text-dim text-hover-white'
              }`}
              onClick={() => setActiveFilter('all')}
            >
              All ({loanTimelineItems.length})
            </button>
            <button
              type="button"
              className={`btn btn-sm px-2.5 py-1 rounded-2 fs-8 fw-semibold ${
                activeFilter === 'borrowed' ? 'btn-success text-white shadow-sm' : 'text-dim text-hover-white'
              }`}
              onClick={() => setActiveFilter('borrowed')}
            >
              EMIs ({borrowedLoans.length})
            </button>
            {lentLoans.length > 0 && (
              <button
                type="button"
                className={`btn btn-sm px-2.5 py-1 rounded-2 fs-8 fw-semibold ${
                  activeFilter === 'lent' ? 'btn-success text-white shadow-sm' : 'text-dim text-hover-white'
                }`}
                onClick={() => setActiveFilter('lent')}
              >
                Lent ({lentLoans.length})
              </button>
            )}
          </div>

          {onNavigateToDebts && (
            <button
              type="button"
              className="btn btn-sm btn-link text-emerald text-decoration-none fw-bold p-0 d-flex align-items-center gap-1 fs-8"
              onClick={onNavigateToDebts}
            >
              Manage Debts <ChevronRight size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Liquid Coverage Alert Strip */}
      <div
        className="p-3 rounded-3 mb-3 d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2"
        style={{
          background: totalLiquid >= totalMonthlyCommitments
            ? 'rgba(16, 185, 129, 0.08)'
            : 'rgba(239, 68, 68, 0.08)',
          border: totalLiquid >= totalMonthlyCommitments
            ? '1px solid rgba(16, 185, 129, 0.2)'
            : '1px solid rgba(239, 68, 68, 0.2)'
        }}
      >
        <div className="d-flex align-items-center gap-2">
          {totalLiquid >= totalMonthlyCommitments ? (
            <CheckCircle2 size={18} className="text-emerald flex-shrink-0" />
          ) : (
            <AlertTriangle size={18} className="text-danger flex-shrink-0" />
          )}
          <div>
            <div className="fs-8 fw-bold text-white">
              {totalLiquid >= totalMonthlyCommitments
                ? 'Liquid Balance Fully Covers Upcoming Monthly Commitments'
                : 'Attention: Liquid Balance is Below Monthly EMI Commitments'}
            </div>
            <div className="fs-9 text-dim">
              Liquid Cash: <span className="mono-font fw-semibold text-white">{formatINR(totalLiquid)}</span> • Total Monthly Commitments: <span className="mono-font fw-semibold text-warning">{formatINR(totalMonthlyCommitments)}</span>
            </div>
          </div>
        </div>

        <div className="d-flex align-items-center gap-2 flex-shrink-0">
          <span className="fs-9 text-dim">
            Salary account auto-debits automatically reconciled
          </span>
        </div>
      </div>

      {/* Reminder Cards Grid */}
      <div className="row g-2.5">
        {filteredTimeline.map(item => (
          <div key={item.loan.id} className="col-12 col-md-6 col-xl-4">
            <div
              className="p-3 rounded-3 h-100 d-flex flex-column justify-content-between position-relative"
              style={{
                background: 'rgba(255, 255, 255, 0.03)',
                border: item.isOverdue
                  ? '1px solid rgba(239, 68, 68, 0.4)'
                  : item.isUrgent
                  ? '1px solid rgba(245, 158, 11, 0.4)'
                  : '1px solid rgba(255, 255, 255, 0.08)',
                borderLeft: item.isLent ? '4px solid #10b981' : '4px solid #38bdf8'
              }}
            >
              <div>
                <div className="d-flex align-items-center justify-content-between mb-2">
                  <div className="d-flex align-items-center gap-2">
                    <span className="fs-6">{item.categoryIcon}</span>
                    <span className="fw-semibold text-white fs-7 text-truncate" style={{ maxWidth: '170px' }}>
                      {item.title}
                    </span>
                  </div>
                  <span className={`badge-soft ${item.badgeClass} fs-9`}>
                    {item.isLent ? 'Asset / Lent' : 'Auto-Debit'}
                  </span>
                </div>

                <div className="fs-9 text-dim mb-2 text-truncate">
                  {item.subtitle}
                </div>

                <div className="d-flex align-items-center justify-content-between p-2 rounded-2 mb-2" style={{ background: 'rgba(0, 0, 0, 0.25)' }}>
                  <div>
                    <span className="text-dim fs-9 d-block">{item.amountLabel}</span>
                    <span className="mono-font fw-bold fs-7 text-white">
                      {formatINR(item.amount)}
                    </span>
                  </div>
                  <div className="text-end">
                    <span className="text-dim fs-9 d-block">Scheduled Day</span>
                    <span className="mono-font fs-8 text-light d-flex align-items-center gap-1 justify-content-end">
                      <Calendar size={12} className="text-emerald" />
                      {item.isLent ? (item.loan.dueDate ? formatDateIndian(item.loan.dueDate) : 'Flexible') : `${getOrdinalSuffix(item.loan.emiDayOfMonth || 5)} of month`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Bottom Due Alert & Action */}
              <div className="d-flex align-items-center justify-content-between pt-2 border-top border-white border-opacity-10 mt-1">
                <span className={`fs-9 d-flex align-items-center gap-1 ${item.isOverdue ? 'text-danger fw-bold' : item.isUrgent ? 'text-warning fw-semibold' : 'text-dim'}`}>
                  <Clock size={12} /> {item.dueLabel}
                </span>

                {item.isLent ? (
                  onOpenAck && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-success py-1 px-2.5 fs-9 fw-semibold rounded-2"
                      onClick={() => onOpenAck(item.loan)}
                    >
                      Recover
                    </button>
                  )
                ) : (
                  onOpenRepay && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-info py-1 px-2.5 fs-9 fw-semibold rounded-2"
                      onClick={() => onOpenRepay(item.loan)}
                    >
                      Pay EMI
                    </button>
                  )
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
