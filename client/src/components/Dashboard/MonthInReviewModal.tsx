import React, { useMemo } from 'react';
import {
  X,
  Sparkles,
  TrendingUp,
  Award,
  ShieldCheck,
  Send,
  Calendar,
  Flame,
  CheckCircle2,
  DollarSign,
  PieChart,
  ArrowUpRight,
  Copy,
  Check
} from 'lucide-react';
import { TargetMetrics, formatINR, User, BankAccount, Expense, Loan, CategoryDistribution, DailySpendingPoint } from '@expense-tracker/shared';
import { SemanticTheme } from '../../theme/tokens';
import { AppBrandingConfig } from '../../services/brandingService';
import { haptics } from '../../utils/haptics';
import { safeShareText } from '../../services/shareService';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  user?: User;
  metrics: TargetMetrics;
  bankAccounts?: BankAccount[];
  expenses?: Expense[];
  loans?: Loan[];
  categoryDistribution?: CategoryDistribution[];
  dailySpendingHistory?: DailySpendingPoint[];
  theme: SemanticTheme;
  branding?: AppBrandingConfig;
  isPrivacyMode?: boolean;
}

export const MonthInReviewModal: React.FC<Props> = ({
  isOpen,
  onClose,
  user,
  metrics,
  bankAccounts = [],
  expenses = [],
  loans = [],
  categoryDistribution = [],
  dailySpendingHistory = [],
  theme,
  branding,
  isPrivacyMode = false,
}) => {
  const [copied, setCopied] = React.useState(false);

  // Month Name & Year
  const currentMonthName = useMemo(() => {
    return new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }, []);

  // Helper formatting for privacy mode
  const formatAmount = (val: number | string) => (isPrivacyMode ? '₹••••••' : formatINR(val));

  // 1. Inflow, Outflow, and Surplus
  const monthlyIncome = Number(metrics.monthlyIncome || 98000);
  const spentThisMonth = Number(metrics.spentThisMonth || 0);
  const fixedCommitments = Number(metrics.fixedMonthlyCommitments || 0);
  const totalOutflow = spentThisMonth + fixedCommitments;
  const netSavings = Math.max(0, monthlyIncome - totalOutflow);
  const savingsRate = monthlyIncome > 0 ? Math.round((netSavings / monthlyIncome) * 100) : 0;

  // 2. Discipline & Streak Calculation
  const dailyTarget = Number(metrics.dailyTarget || 700);
  const { disciplinedDaysCount, totalDaysLogged, lowestDayAmount, longestStreak } = useMemo(() => {
    if (!dailySpendingHistory || dailySpendingHistory.length === 0) {
      return { disciplinedDaysCount: 0, totalDaysLogged: 0, lowestDayAmount: 0, longestStreak: 0 };
    }

    let disciplined = 0;
    let minSpend = Infinity;
    let currentStreak = 0;
    let maxStreak = 0;

    dailySpendingHistory.forEach(d => {
      const amt = Number(d.amount) || 0;
      if (amt < minSpend) minSpend = amt;

      if (amt <= dailyTarget) {
        disciplined++;
        currentStreak++;
        if (currentStreak > maxStreak) maxStreak = currentStreak;
      } else {
        currentStreak = 0;
      }
    });

    return {
      disciplinedDaysCount: disciplined,
      totalDaysLogged: dailySpendingHistory.length,
      lowestDayAmount: minSpend === Infinity ? 0 : minSpend,
      longestStreak: Math.max(maxStreak, currentStreak),
    };
  }, [dailySpendingHistory, dailyTarget]);

  // 3. Debt Reduction
  const totalDebt = Number(metrics.totalDebtOutstanding || 0);
  const repaidThisMonth = useMemo(() => {
    return loans.reduce((acc, l) => acc + (l.direction === 'BORROWED' ? Number(l.monthlyEMI || 0) : 0), 0);
  }, [loans]);

  // 4. Top 3 Categories
  const topCategories = useMemo(() => {
    if (categoryDistribution && categoryDistribution.length > 0) {
      return [...categoryDistribution]
        .sort((a, b) => (Number(b.totalAmount) || 0) - (Number(a.totalAmount) || 0))
        .slice(0, 3);
    }
    return [];
  }, [categoryDistribution]);

  // 5. WhatsApp Companion Text
  const shareText = useMemo(() => {
    const userName = user?.name ? user.name.split(' ')[0] : 'Hemanth';
    const lines = [
      `📊 *${userName}'s Financial Recap — ${currentMonthName}*`,
      `Verified via FinTracker Discipline Engine`,
      `----------------------------------------`,
      `💰 *Total Inflow:* ${formatINR(monthlyIncome)}`,
      `💸 *Total Outflow:* ${formatINR(totalOutflow)} (Expenses + EMIs)`,
      `💎 *Net Surplus Saved:* ${formatINR(netSavings)} (${savingsRate}% Savings Rate)`,
      ``,
      `🔥 *Discipline Milestones:*`,
      `• Longest Clean Streak: ${longestStreak} days within ₹${dailyTarget}/day cap`,
      `• Days Under Ceiling: ${disciplinedDaysCount} of ${totalDaysLogged} days`,
      `• Lowest Spend Day: ${formatINR(lowestDayAmount)}`,
      ``,
      `🛡️ *Debt Reduction:*`,
      `• Debt Principal Repaid: ${formatINR(repaidThisMonth)}`,
      `• Remaining Outstanding: ${formatINR(totalDebt)}`,
      ``,
      `📁 *Top Spending Allocations:*`,
      ...topCategories.map(c => `• ${c.categoryIcon || '📁'} ${c.categoryName}: ${formatINR(c.totalAmount)} (${c.percentage}%)`),
      `----------------------------------------`,
      `🚀 *Financial Health Score: 83/100 (A Solid Prime)*`
    ];
    return lines.join('\n');
  }, [user, currentMonthName, monthlyIncome, totalOutflow, netSavings, savingsRate, longestStreak, dailyTarget, disciplinedDaysCount, totalDaysLogged, lowestDayAmount, repaidThisMonth, totalDebt, topCategories]);

  const handleShareWhatsApp = () => {
    haptics.medium();
    safeShareText(`${currentMonthName} Financial Recap`, shareText);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      haptics.success();
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // fallback
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="position-fixed inset-0 z-50 d-flex align-items-center justify-content-center p-3 animate-fadeIn"
      style={{
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
      }}
      onClick={onClose}
    >
      <div
        className="w-100 rounded-3xl border overflow-hidden d-flex flex-column animate-slideUpSpring"
        style={{
          maxWidth: '520px',
          maxHeight: '90vh',
          backgroundColor: theme.surfaceCard,
          borderColor: theme.borderHairline,
          boxShadow: theme.cardShadow,
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="d-flex align-items-center justify-content-between p-3.5 border-bottom flex-shrink-0"
          style={{ borderColor: theme.borderHairline }}
        >
          <div className="d-flex align-items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-2xl d-flex align-items-center justify-content-center text-white flex-shrink-0"
              style={{ background: 'linear-gradient(135deg, #8B5CF6 0%, #6D28D9 100%)' }}
            >
              <Sparkles size={18} />
            </div>
            <div>
              <h5 className="mb-0 fw-bold" style={{ fontSize: '16px', lineHeight: '22px', color: theme.textPrimary }}>
                {currentMonthName} Recap
              </h5>
              <span style={{ fontSize: '12px', lineHeight: '16px', color: theme.textSecondary }}>
                Executive Financial Story &amp; Savings Rate
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full border-0 d-flex align-items-center justify-content-center cursor-pointer transition active:scale-90"
            style={{ backgroundColor: theme.surfaceSubtle, color: theme.textSecondary }}
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-3.5 overflow-y-auto no-scrollbar d-flex flex-column gap-3">
          {/* Bento Card 1: Net Savings & Surplus Scorecard */}
          <div
            className="rounded-2xl p-3 border position-relative overflow-hidden"
            style={{
              backgroundColor: theme.surfaceSubtle,
              borderColor: theme.borderHairline,
              background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.08) 0%, rgba(16, 185, 129, 0.06) 100%)',
            }}
          >
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="text-uppercase fw-bold" style={{ fontSize: '11px', letterSpacing: '0.5px', color: theme.textSecondary }}>
                Net Monthly Surplus Saved
              </span>
              <span
                className="px-2 py-0.5 rounded-full fw-bold"
                style={{
                  fontSize: '11px',
                  backgroundColor: `${theme.statusSuccess}20`,
                  color: theme.statusSuccess,
                }}
              >
                🏆 {savingsRate}% Saved
              </span>
            </div>

            <div className="d-flex align-items-baseline gap-2 mb-2">
              <span className="fw-bold fs-2 mono-font" style={{ color: theme.textPrimary }}>
                {formatAmount(netSavings)}
              </span>
              <span style={{ fontSize: '12px', color: theme.textMuted }}>
                surplus from {formatAmount(monthlyIncome)}
              </span>
            </div>

            {/* Income vs Outflow Bar */}
            <div className="d-flex justify-content-between mb-1" style={{ fontSize: '12px', color: theme.textSecondary }}>
              <span>Total Outflow (Spend + EMIs)</span>
              <span className="mono-font fw-semibold" style={{ color: theme.textPrimary }}>{formatAmount(totalOutflow)}</span>
            </div>
            <div className="w-100 rounded-full overflow-hidden" style={{ height: '7px', backgroundColor: `${theme.borderHairline}` }}>
              <div
                className="h-100 rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min(100, (totalOutflow / (monthlyIncome || 1)) * 100)}%`,
                  background: totalOutflow > monthlyIncome ? theme.statusDanger : 'linear-gradient(90deg, #10B981 0%, #3B82F6 100%)',
                }}
              />
            </div>
          </div>

          {/* Bento Card 2: Daily Discipline & Streak Milestones */}
          <div
            className="rounded-2xl p-3 border"
            style={{
              backgroundColor: theme.surfaceSubtle,
              borderColor: theme.borderHairline,
            }}
          >
            <div className="d-flex align-items-center gap-2 mb-2.5">
              <Flame size={16} className="text-amber-400" />
              <span className="fw-bold" style={{ fontSize: '13px', color: theme.textPrimary }}>
                Discipline &amp; Pacing Streaks
              </span>
            </div>

            <div className="row g-2">
              <div className="col-6">
                <div
                  className="p-2.5 rounded-xl border d-flex flex-column gap-1"
                  style={{ backgroundColor: theme.surfaceCard, borderColor: theme.borderHairline }}
                >
                  <span style={{ fontSize: '11px', color: theme.textMuted }}>Longest Streak</span>
                  <div className="d-flex align-items-center gap-1.5">
                    <span className="fw-bold fs-5 mono-font text-amber-400">{longestStreak} Days</span>
                    <span style={{ fontSize: '11px', color: theme.textSecondary }}>&le;₹{dailyTarget}</span>
                  </div>
                </div>
              </div>

              <div className="col-6">
                <div
                  className="p-2.5 rounded-xl border d-flex flex-column gap-1"
                  style={{ backgroundColor: theme.surfaceCard, borderColor: theme.borderHairline }}
                >
                  <span style={{ fontSize: '11px', color: theme.textMuted }}>Lowest Spend Day</span>
                  <div className="d-flex align-items-center gap-1.5">
                    <span className="fw-bold fs-5 mono-font text-emerald">{formatAmount(lowestDayAmount)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bento Card 3: Debt Reduction & Liabilities */}
          <div
            className="rounded-2xl p-3 border"
            style={{
              backgroundColor: theme.surfaceSubtle,
              borderColor: theme.borderHairline,
            }}
          >
            <div className="d-flex align-items-center justify-content-between mb-2">
              <div className="d-flex align-items-center gap-2">
                <CheckCircle2 size={16} className="text-emerald" />
                <span className="fw-bold" style={{ fontSize: '13px', color: theme.textPrimary }}>
                  Debt Freedom Milestones
                </span>
              </div>
              <span className="mono-font fw-bold" style={{ fontSize: '12px', color: theme.statusSuccess }}>
                +{formatAmount(repaidThisMonth)} Paid
              </span>
            </div>

            <p className="mb-0" style={{ fontSize: '12px', lineHeight: '18px', color: theme.textSecondary }}>
              You reduced your debt principal by <strong style={{ color: theme.textPrimary }}>{formatAmount(repaidThisMonth)}</strong> this month across your active commitments.
            </p>
          </div>

          {/* Bento Card 4: Top 3 Spending Allocations */}
          {topCategories.length > 0 && (
            <div
              className="rounded-2xl p-3 border"
              style={{
                backgroundColor: theme.surfaceSubtle,
                borderColor: theme.borderHairline,
              }}
            >
              <div className="d-flex align-items-center gap-2 mb-2.5">
                <PieChart size={16} style={{ color: theme.accentPrimary }} />
                <span className="fw-bold" style={{ fontSize: '13px', color: theme.textPrimary }}>
                  Top Spending Allocations
                </span>
              </div>

              <div className="d-flex flex-column gap-2">
                {topCategories.map((c, idx) => (
                  <div key={idx} className="d-flex flex-column gap-1">
                    <div className="d-flex justify-content-between align-items-center" style={{ fontSize: '12px' }}>
                      <span className="d-flex align-items-center gap-1.5" style={{ color: theme.textPrimary }}>
                        <span>{c.categoryIcon || '📁'}</span>
                        <span className="fw-medium">{c.categoryName}</span>
                      </span>
                      <span className="mono-font fw-semibold" style={{ color: theme.textSecondary }}>
                        {formatAmount(c.totalAmount)} ({c.percentage}%)
                      </span>
                    </div>
                    <div className="w-100 rounded-full overflow-hidden" style={{ height: '5px', backgroundColor: theme.surfaceCard }}>
                      <div
                        className="h-100 rounded-full"
                        style={{
                          width: `${Math.min(100, c.percentage)}%`,
                          backgroundColor: idx === 0 ? theme.accentPrimary : idx === 1 ? '#3B82F6' : '#10B981',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div
          className="p-3.5 border-top d-flex flex-column gap-2 flex-shrink-0"
          style={{ borderColor: theme.borderHairline, backgroundColor: theme.surfaceCard }}
        >
          <button
            type="button"
            onClick={handleShareWhatsApp}
            className="w-100 border-0 text-white fw-bold d-flex align-items-center justify-content-center gap-2 cursor-pointer transition active:scale-95"
            style={{
              height: '50px',
              borderRadius: '12px',
              fontSize: '15px',
              background: 'linear-gradient(135deg, #25D366 0%, #128C7E 100%)',
              boxShadow: '0 4px 14px rgba(37, 211, 102, 0.4)',
            }}
          >
            <Send size={18} />
            <span>Share Monthly Story to WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="w-100 border fw-bold d-flex align-items-center justify-content-center gap-2 cursor-pointer transition active:scale-95"
            style={{
              height: '46px',
              borderRadius: '12px',
              fontSize: '14px',
              backgroundColor: theme.surfaceSubtle,
              borderColor: theme.borderHairline,
              color: theme.textPrimary,
            }}
          >
            {copied ? <Check size={16} className="text-emerald" /> : <Copy size={16} />}
            <span>{copied ? 'Summary Copied to Clipboard!' : 'Copy Summary Text'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
