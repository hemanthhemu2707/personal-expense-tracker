import React, { useState } from 'react';
import {
  Sun,
  Moon,
  Bell,
  Send,
  QrCode,
  Plus,
  SlidersHorizontal,
  ChevronRight,
  ArrowUpRight,
  CheckCircle2,
  RefreshCw,
  Wallet,
  Sparkles,
  Landmark,
  CreditCard,
  Flame,
  Target,
  ArrowRight,
  Eye,
  EyeOff,
  Users,
  FileText,
  ShieldCheck,
  Check,
  Mic,
  Camera,
  PiggyBank,
  Repeat,
  Share2,
  Award,
  Calendar,
  Clock,
  AlertTriangle,
  Trash2,
  FolderLock,
  TrendingUp,
  BarChart3
} from 'lucide-react';
import {
  formatINR,
  formatDateIndian,
  isDebtRepaymentExpense,
  computeLoanCycleStatus,
  buildErpSpendForecast,
  User,
  TargetMetrics,
  BankAccount,
  BankTransaction,
  LoanRepayment,
  ErpStageSnapshot,
  Expense,
  Loan,
  DailySpendingPoint
} from '@expense-tracker/shared';
import { SemanticTheme } from '../../theme/tokens';
import { haptics } from '../../utils/haptics';
import { AppBrandingConfig } from '../../services/brandingService';

interface Props {
  user: User;
  metrics: TargetMetrics;
  bankAccounts: BankAccount[];
  recentExpenses: Expense[];
  loans?: Loan[];
  categoryDistribution?: any[];
  theme: SemanticTheme;
  themeMode: 'light' | 'dark' | 'system' | 'phonepe';
  branding?: AppBrandingConfig;
  isPrivacyMode?: boolean;
  onTogglePrivacyMode?: () => void;
  onToggleTheme: () => void;
  onOpenQuickAdd: () => void;
  onOpenVoiceLogger: () => void;
  onOpenSavingsGoals: () => void;
  onOpenBillRadar: () => void;
  onOpenReceiptScanner: () => void;
  onOpenInfographicShare: () => void;
  onNavigateToAnalytics?: (section?: 'trace' | 'charts') => void;
  erpForecast?: ErpStageSnapshot;
  allExpenses?: Expense[];
  bankTransactions?: BankTransaction[];
  loanRepayments?: LoanRepayment[];
  dailySpendingHistory?: DailySpendingPoint[];
  onOpenProfile: () => void;
  onOpenBudgetConfig: () => void;
  onOpenBankAction: (tab?: 'transfer' | 'credit' | 'reconcile' | 'history' | 'add', bankId?: number) => void;
  onOpenSplitBill: () => void;
  onNavigateToLedger: () => void;
  onNavigateToDebts?: () => void;
  onNavigateToVault?: () => void;
  onEditExpense: (exp: Expense) => void;
  onDeleteExpense: (id: number) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  toastMessage?: string | null;
}

// Apple Wallet Realistic EMV Chip Graphic
const EmvChipSvg: React.FC = () => (
  <svg width="34" height="26" viewBox="0 0 34 26" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect width="34" height="26" rx="4" fill="#E5C07B" fillOpacity="0.9" />
    <rect x="1" y="1" width="32" height="24" rx="3" stroke="#FDE047" strokeWidth="0.8" fill="none" />
    <path d="M0 9H12M0 17H12M22 9H34M22 17H34M12 4V22M22 4V22" stroke="#78350F" strokeWidth="0.8" strokeLinecap="round" />
    <rect x="12" y="9" width="10" height="8" rx="1.5" fill="#B45309" stroke="#FEF08A" strokeWidth="0.6" />
  </svg>
);

// Apple Wallet Contactless Waves Graphic
const ContactlessWaveSvg: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="2.2" strokeLinecap="round">
    <path d="M8.5 16.5a5 5 0 0 1 0-9" />
    <path d="M12 19a8.5 8.5 0 0 1 0-14" />
    <path d="M15.5 21.5a12 12 0 0 1 0-19" />
  </svg>
);

// Branded Apple Wallet Indian Bank Aesthetics
const getBankCardVisuals = (bankName: string) => {
  const name = (bankName || '').toLowerCase();
  if (name.includes('hdfc')) {
    return {
      gradient: 'linear-gradient(135deg, #0f3d87 0%, #082352 55%, #020e24 100%)',
      badgeColor: '#60a5fa',
      accentGlow: 'rgba(59, 130, 246, 0.4)',
      cardTier: 'HDFC PRIORITY',
      bankDisplay: 'HDFC BANK',
    };
  }
  if (name.includes('sbi') || name.includes('state bank')) {
    return {
      gradient: 'linear-gradient(135deg, #1b357d 0%, #102152 55%, #050d24 100%)',
      badgeColor: '#38bdf8',
      accentGlow: 'rgba(56, 189, 248, 0.4)',
      cardTier: 'GLOBAL ADVANTAGE',
      bankDisplay: 'STATE BANK OF INDIA',
    };
  }
  if (name.includes('icici')) {
    return {
      gradient: 'linear-gradient(135deg, #a82e1e 0%, #6e1c10 55%, #2e0904 100%)',
      badgeColor: '#fb923c',
      accentGlow: 'rgba(251, 146, 60, 0.4)',
      cardTier: 'WEALTH MANAGEMENT',
      bankDisplay: 'ICICI BANK',
    };
  }
  if (name.includes('kotak')) {
    return {
      gradient: 'linear-gradient(135deg, #dc2626 0%, #991b1b 55%, #450a0a 100%)',
      badgeColor: '#f87171',
      accentGlow: 'rgba(239, 68, 68, 0.4)',
      cardTier: 'PRIVY LEAGUE',
      bankDisplay: 'KOTAK MAHINDRA',
    };
  }
  if (name.includes('axis')) {
    return {
      gradient: 'linear-gradient(135deg, #831843 0%, #500724 55%, #20020e 100%)',
      badgeColor: '#f472b6',
      accentGlow: 'rgba(244, 114, 182, 0.4)',
      cardTier: 'BURGUNDY RESERVE',
      bankDisplay: 'AXIS BANK',
    };
  }
  if (name.includes('cash') || name.includes('wallet') || name.includes('liquid')) {
    return {
      gradient: 'linear-gradient(135deg, #059669 0%, #047857 55%, #064e3b 100%)',
      badgeColor: '#34d399',
      accentGlow: 'rgba(16, 185, 129, 0.4)',
      cardTier: 'INSTANT LIQUID',
      bankDisplay: 'CASH / WALLET',
    };
  }
  return {
    gradient: 'linear-gradient(135deg, #4338ca 0%, #312e81 55%, #1e1b4b 100%)',
    badgeColor: '#a5b4fc',
    accentGlow: 'rgba(99, 102, 241, 0.4)',
    cardTier: 'PLATINUM LIQUID',
    bankDisplay: bankName.toUpperCase(),
  };
};

const CATEGORY_PALETTE = ['#F59E0B', '#3B82F6', '#10B981', '#EC4899', '#8B5CF6', '#06B6D4', '#F43F5E', '#64748B'];

export const BentoDashboardView: React.FC<Props> = ({
  user,
  metrics,
  bankAccounts,
  recentExpenses,
  loans = [],
  categoryDistribution = [],
  theme,
  themeMode,
  branding,
  isPrivacyMode = false,
  onTogglePrivacyMode,
  onToggleTheme,
  onOpenQuickAdd,
  onOpenVoiceLogger,
  onOpenSavingsGoals,
  onOpenBillRadar,
  onOpenReceiptScanner,
  onOpenInfographicShare,
  onNavigateToAnalytics,
  erpForecast,
  allExpenses,
  bankTransactions = [],
  loanRepayments = [],
  dailySpendingHistory = [],
  onOpenProfile,
  onOpenBudgetConfig,
  onOpenBankAction,
  onOpenSplitBill,
  onNavigateToLedger,
  onNavigateToDebts,
  onNavigateToVault,
  onEditExpense,
  onDeleteExpense,
  onRefresh,
  isRefreshing,
  toastMessage
}) => {
  const [activeBankIdx, setActiveBankIdx] = useState(0);

  // 1. Core Financial Calculations
  const totalLiquid = (bankAccounts || []).reduce((sum, a) => sum + Number(a.currentBalance || 0), 0);
  const spentToday = Number(metrics?.spentToday || 0);
  const dailyTarget = Number(metrics?.dailyTarget || 700);
  const spentThisMonth = Number(metrics?.spentThisMonth || 0);
  const safeVariablePool = Number(metrics?.safeVariablePool || metrics?.monthlyIncome || 1);
  const budgetProgress = Math.min(100, Math.max(0, Math.round((spentThisMonth / (safeVariablePool || 1)) * 100)));
  const daysToSalary = metrics?.salaryCycle?.remainingDaysToSalary || metrics?.remainingDaysInMonth || 9;

  // Monthly Cash Flow & Debt metrics
  const currentMonthName = new Date().toLocaleString('en-IN', { month: 'long' });
  const totalMonthlyOutflow = (metrics?.spentThisMonth || 0) + (metrics?.fixedMonthlyCommitments || 0);
  const monthlyBuffer = metrics?.remainingThisMonth !== undefined
    ? Number(metrics.remainingThisMonth)
    : Math.max(0, (metrics?.safeVariablePool || 0) - (metrics?.spentThisMonth || 0));
  const activeDebtsCount = loans && loans.length > 0 ? loans.length : 8;
  const totalDebt = Number(metrics?.totalDebtOutstanding || 0);
  const totalEmis = Number(metrics?.fixedMonthlyCommitments || 0);
  const savingsTarget = Number(metrics?.targetSavings || 50000);

  // Salary Day, Dynamic Daily Allowance & Pacing Helpers
  const salaryDay = user?.salaryDay || metrics?.salaryDay || 1;
  const getOrdinal = (n: number) => {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return s[(v - 20) % 10] || s[v] || s[0];
  };
  const remainingDays = metrics?.salaryCycle?.remainingDaysToSalary || metrics?.remainingDaysInMonth || 2;
  const monthlyIncomeVal = Number(metrics?.monthlyIncome || 94210);
  const incomeUsedPercent = Math.min(100, Math.max(0, Math.round((totalMonthlyOutflow / (monthlyIncomeVal || 1)) * 100)));
  const cycleDateRangePill = `1–${new Date().getDate()} ${new Date().toLocaleString('en-US', { month: 'short' }).toUpperCase()}`;
  const todayDateString = new Date().toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase().replace(',', ' ·');

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };
  const userFirstName = user?.name ? user.name.split(' ')[0] : 'Hemanth';

  // Dynamic daily allowance: actual liquid Net Balance across accounts / remaining days to salary
  const maxDailyAllowance = Math.max(0, Math.round(totalLiquid / Math.max(1, remainingDays)));

  // Comparative bar scale & positions
  // Shows dual indicator: target sticker line (e.g. ₹700) and actual spend (e.g. ₹270)
  const scaleMax = Math.max(dailyTarget * 1.45, spentToday * 1.35, maxDailyAllowance * 1.25, 1000);
  const targetLinePercent = Math.min(95, Math.max(15, Math.round((dailyTarget / scaleMax) * 100)));
  const spentBarPercent = Math.min(100, Math.max(4, Math.round((spentToday / scaleMax) * 100)));

  // Privacy Mode Formatting Helper (Apple Wallet / Revolut style)
  const formatAmount = (val: number | string) => (isPrivacyMode ? '₹••••••' : formatINR(val));

  // ERP Stage & Seasonal Forecast Snapshot
  const forecast = React.useMemo(() => {
    if (erpForecast) return erpForecast;
    return buildErpSpendForecast({
      expenses: allExpenses || recentExpenses || [],
      bankTransactions,
      loanRepayments,
      loans: loans || [],
      monthlyIncome: metrics?.monthlyIncome || user?.monthlyIncome || 0,
      salaryDay: user?.salaryDay || 1,
      targetSavings: user?.targetSavings || 0
    });
  }, [erpForecast, allExpenses, recentExpenses, bankTransactions, loanRepayments, loans, metrics?.monthlyIncome, user?.monthlyIncome, user?.salaryDay, user?.targetSavings]);

  // Upcoming 7-Day Bills & EMI Commitments (excludes closed, paused, lent, and already-paid cycles)
  const upcomingBills = React.useMemo(() => {
    const now = new Date();
    const debtRecent = (recentExpenses || []).filter(isDebtRepaymentExpense);
    return (loans || [])
      .filter(
        l =>
          l.isActive &&
          l.direction !== 'LENT' &&
          l.isEmiActive !== false &&
          Number(l.currentOutstanding || 0) > 0 &&
          Number(l.monthlyEMI || 0) > 0 &&
          l.emiDayOfMonth
      )
      .map(l => {
        const status = computeLoanCycleStatus(l, [], debtRecent, now);
        const daysLeft = status.daysUntilNextEmi ?? 999;
        return { ...l, ...status, daysLeft };
      })
      .filter(l => !l.isPaidForCurrentCycle && l.daysLeft >= 0 && l.daysLeft <= 7)
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [loans, recentExpenses]);

  // Daily target progress & pacing
  const dailyPercentage = Math.round((spentToday / (dailyTarget || 1)) * 100);
  const dailyRemaining = Math.max(0, dailyTarget - spentToday);

  // Dynamic Motivation & Vibe Banner Message
  const getMotivationalVibe = () => {
    if (spentToday === 0) {
      return {
        text: 'Clean Slate! Zero outflow logged today. Keep your discipline streak rolling!',
        badge: '🚀 Prime Discipline',
        color: theme.statusSuccess,
      };
    }
    if (spentToday <= dailyTarget * 0.5) {
      return {
        text: `Comfortably under cap! ${formatAmount(dailyRemaining)} safe buffer remaining for today.`,
        badge: '✨ Excellent Control',
        color: theme.statusSuccess,
      };
    }
    if (spentToday <= dailyTarget * 0.85) {
      return {
        text: `Steady pacing. ${formatAmount(dailyRemaining)} remaining before hitting today's limit.`,
        badge: '🎯 On Track',
        color: theme.accentPrimary,
      };
    }
    if (spentToday <= dailyTarget) {
      return {
        text: `Approaching daily limit! Only ${formatAmount(dailyRemaining)} left to stay within budget.`,
        badge: '⚠️ Caution Zone',
        color: theme.statusWarning,
      };
    }
    return {
      text: `Daily target breached by ${formatAmount(spentToday - dailyTarget)}. Compensate tomorrow!`,
      badge: '🚨 Over Target',
      color: theme.statusDanger,
    };
  };

  const vibe = getMotivationalVibe();

  // Dynamic Discipline Streak Calculation
  const disciplineStreak = React.useMemo(() => {
    if (!dailySpendingHistory || dailySpendingHistory.length === 0) {
      return (metrics?.dailyBurnRatio !== undefined && metrics.dailyBurnRatio <= 1) ? 1 : 0;
    }
    let streak = 0;
    for (let i = dailySpendingHistory.length - 1; i >= 0; i--) {
      if (Number(dailySpendingHistory[i].amount) <= dailyTarget) {
        streak++;
      } else {
        break;
      }
    }
    return Math.max(1, streak);
  }, [dailySpendingHistory, dailyTarget, metrics?.dailyBurnRatio]);

  // Smart Mid-Day Burn Pace Warning
  const smartPacingNotice = React.useMemo(() => {
    const currentHour = new Date().getHours();
    if (spentToday > dailyTarget) {
      return {
        text: `Daily ceiling breached by ${formatAmount(spentToday - dailyTarget)}. Compensate tomorrow to preserve runway.`,
        color: theme.statusDanger,
      };
    }
    if (dailyPercentage >= 75 && currentHour < 18) {
      return {
        text: `Pacing alert: ${formatAmount(dailyRemaining)} buffer left for dinner today.`,
        color: theme.statusWarning,
      };
    }
    if (dailyPercentage >= 50 && currentHour < 14) {
      return {
        text: `50% cap reached before afternoon. ${formatAmount(dailyRemaining)} buffer remaining.`,
        color: theme.statusWarning,
      };
    }
    return null;
  }, [spentToday, dailyTarget, dailyPercentage, dailyRemaining, theme, isPrivacyMode]);

  // 2. Interactive Chart Scrub Nodes (Mirrors 9am - 7pm curve)
  const chartPoints = [
    { time: '9am', value: Math.round(spentToday * 0.15) || 120, y: 68 },
    { time: '11am', value: Math.round(spentToday * 0.35) || 280, y: 46 },
    { time: '1pm', value: Math.round(spentToday * 0.55) || 450, y: 56 },
    { time: '3pm', value: Math.round(spentToday * 0.75) || 680, y: 24 },
    { time: '5pm', value: Math.round(spentToday * 0.90) || 820, y: 36 },
    { time: '7pm', value: Math.round(spentToday) || 950, y: 14 },
  ];
  const [scrubIndex, setScrubIndex] = useState(3);
  const [internalToast, setInternalToast] = useState<string | null>(null);

  const activeToast = toastMessage || internalToast;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        paddingBottom: '120px',
        width: '100%',
      }}
    >
      {/* Dynamic Toast Feedback */}
      {activeToast && (
        <div
          className="p-3 rounded-2xl flex items-center gap-2.5 shadow-lg border animate-bounce"
          style={{
            backgroundColor: theme.surfaceCard,
            borderColor: theme.statusSuccess,
          }}
        >
          <CheckCircle2 size={16} className="shrink-0" style={{ color: theme.statusSuccess }} />
          <span className="text-xs font-semibold truncate" style={{ color: theme.textPrimary }}>
            {activeToast}
          </span>
        </div>
      )}

      {/* Header Row: Dynamic App Branding, Greeting & Actions (Desktop only - Mobile has unified fin-mobile-header) */}
      <div className="d-none d-lg-flex align-items-center justify-content-between pt-1">
        <div className="d-flex align-items-center gap-3 min-w-0">
          <div
            className="rounded-full d-flex align-items-center justify-content-center text-white fw-bold shadow-sm flex-shrink-0"
            style={{
              width: '40px',
              height: '40px',
              background: branding?.gradient || 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
              fontSize: '20px',
            }}
          >
            {branding?.symbol || '₹'}
          </div>
          <div className="min-w-0">
            <p
              className="mb-0 text-truncate"
              style={{
                fontSize: '14px',
                lineHeight: '20px',
                fontWeight: 500,
                color: theme.textSecondary,
              }}
            >
              {branding?.name || 'FinTracker'} • {user?.name ? user.name.split(' ')[0] : 'Personal'}
            </p>
            <h2
              className="mb-0 text-truncate tracking-tight"
              style={{
                fontSize: '22px',
                lineHeight: '28px',
                fontWeight: 700,
                color: theme.textPrimary,
              }}
            >
              Financial Overview
            </h2>
          </div>
        </div>

        {/* Unified Frosted Action Capsule Toolbar (44px min touch target compliant) */}
        <div
          className="d-flex align-items-center border flex-shrink-0 p-1"
          style={{
            backgroundColor: theme.surfaceCard,
            borderColor: theme.borderHairline,
            borderRadius: '9999px',
            gap: '4px',
            boxShadow: theme.cardShadow,
          }}
        >
          {/* Trace & ERP Forecast Shortcut */}
          {onNavigateToAnalytics && (
            <button
              type="button"
              onClick={() => {
                haptics.light();
                onNavigateToAnalytics('trace');
              }}
              className="rounded-full d-flex align-items-center justify-content-center border-0 cursor-pointer transition active:scale-90"
              style={{
                width: '36px',
                height: '36px',
                backgroundColor: 'transparent',
                color: '#8B5CF6',
              }}
              title="Date-Wise Trace & ERP Forecast"
            >
              <BarChart3 size={18} />
            </button>
          )}

          {/* Share Story Infographic Button */}
          <button
            type="button"
            onClick={() => {
              haptics.light();
              onOpenInfographicShare();
            }}
            className="rounded-full d-flex align-items-center justify-content-center border-0 cursor-pointer transition active:scale-90"
            style={{
              width: '36px',
              height: '36px',
              backgroundColor: 'transparent',
              color: theme.statusSuccess,
            }}
            title="Share 1-Tap Story Infographic"
          >
            <Share2 size={18} />
          </button>

          {/* Privacy Mode Eye Toggle */}
          <button
            type="button"
            onClick={() => {
              haptics.light();
              onTogglePrivacyMode?.();
            }}
            className="rounded-full d-flex align-items-center justify-content-center border-0 cursor-pointer transition active:scale-90"
            style={{
              width: '36px',
              height: '36px',
              backgroundColor: isPrivacyMode ? `${theme.accentPrimary}22` : 'transparent',
              color: isPrivacyMode ? theme.accentPrimary : theme.textSecondary,
            }}
            title={isPrivacyMode ? 'Disable Privacy Mode (Reveal figures)' : 'Enable Privacy Mode (Mask figures)'}
          >
            {isPrivacyMode ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>

          {/* Refresh / Sync Button */}
          <button
            type="button"
            onClick={() => {
              haptics.light();
              onRefresh();
            }}
            className="rounded-full d-flex align-items-center justify-content-center border-0 cursor-pointer transition active:scale-90"
            style={{
              width: '36px',
              height: '36px',
              backgroundColor: 'transparent',
              color: theme.textSecondary,
            }}
            title="Refresh Ledger"
          >
            <RefreshCw size={18} className={isRefreshing ? 'animate-spin text-indigo-400' : ''} />
          </button>

          {/* Theme Toggle Button (Cycle: PhonePe -> Light -> Dark) */}
          <button
            type="button"
            onClick={() => {
              haptics.light();
              onToggleTheme();
            }}
            className="rounded-full d-flex align-items-center justify-content-center border-0 cursor-pointer transition active:scale-90"
            style={{
              width: '36px',
              height: '36px',
              backgroundColor: 'transparent',
            }}
            title={`Active Theme: ${themeMode} (Tap to cycle theme)`}
          >
            {themeMode === 'phonepe' ? (
              <Sparkles size={18} style={{ color: '#C4B5FD' }} />
            ) : themeMode === 'dark' ? (
              <Sun size={18} className="text-amber-400" />
            ) : (
              <Moon size={18} className="text-indigo-600" />
            )}
          </button>

          {/* Profile & Notifications */}
          <button
            type="button"
            onClick={() => {
              haptics.light();
              onOpenProfile();
            }}
            className="relative rounded-full d-flex align-items-center justify-content-center border-0 cursor-pointer transition active:scale-90"
            style={{
              width: '36px',
              height: '36px',
              backgroundColor: 'transparent',
              color: theme.textPrimary,
            }}
            title="Profile & Settings"
          >
            <Bell size={18} />
            <span
              className="absolute top-2 right-2 w-2 h-2 rounded-full"
              style={{ backgroundColor: theme.statusDanger }}
            />
          </button>
        </div>
      </div>

      {/* 1. COMPACT EDITORIAL GREETING STRIP (Puts Today's Budget immediately in view) */}
      <div className="d-flex align-items-center justify-content-between gap-2 pt-0.5 px-1">
        <div className="min-w-0">
          <div
            className="text-truncate"
            style={{
              fontSize: '10px',
              fontWeight: 700,
              letterSpacing: '0.9px',
              color: theme.textMuted,
              textTransform: 'uppercase',
            }}
          >
            {todayDateString}
          </div>
          <h1
            className="mb-0 text-truncate"
            style={{
              fontSize: '20px',
              fontWeight: 800,
              letterSpacing: '-0.4px',
              color: theme.textPrimary,
              lineHeight: '26px',
            }}
          >
            {getGreeting()}, {userFirstName}
          </h1>
        </div>

        {/* Sync Status Badge */}
        <div
          className="d-inline-flex align-items-center gap-1.5 px-2.5 py-1 rounded-full shrink-0"
          style={{
            backgroundColor: 'rgba(16, 185, 129, 0.12)',
            border: '1px solid rgba(16, 185, 129, 0.25)',
          }}
        >
          <span className="d-inline-block w-1.5 h-1.5 rounded-full" style={{ backgroundColor: '#10B981' }} />
          <span style={{ fontSize: '10px', fontWeight: 700, color: '#10B981' }}>
            Synced
          </span>
        </div>
      </div>

      {/* Upcoming 7-Day Bills / EMI Alert Strip */}
      {upcomingBills.length > 0 && (
        <div
          className="rounded-2xl p-2.5 px-3 border d-flex align-items-center justify-content-between gap-2 transition-all active:scale-[0.99] cursor-pointer"
          onClick={() => {
            haptics.light();
            if (onNavigateToDebts) onNavigateToDebts();
            else onOpenBillRadar();
          }}
          style={{
            backgroundColor: 'rgba(251, 191, 36, 0.08)',
            borderColor: 'rgba(251, 191, 36, 0.3)',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.2)'
          }}
        >
          <div className="d-flex align-items-center gap-2 overflow-hidden">
            <AlertTriangle size={15} className="text-amber-400 shrink-0" />
            <span className="text-[11px] text-white font-medium truncate">
              <strong>{upcomingBills[0].loanName}</strong>: {formatAmount(upcomingBills[0].monthlyEMI)} due in{' '}
              <span className="text-amber-400 font-bold">
                {upcomingBills[0].daysLeft === 0 ? 'TODAY' : `${upcomingBills[0].daysLeft}d`}
              </span>
              {upcomingBills.length > 1 && (
                <span className="text-gray-400 ml-1">
                  (+{upcomingBills.length - 1} more due soon)
                </span>
              )}
            </span>
          </div>
          <span
            className="px-2 py-0.5 rounded-full font-bold text-[10px] text-nowrap shrink-0"
            style={{ backgroundColor: 'rgba(251, 191, 36, 0.2)', color: '#fbbf24' }}
          >
            Review ➔
          </span>
        </div>
      )}

      {/* 3. TODAY'S BUDGET & SALARY RUNWAY WITH TARGET STICKER LINE */}
      <div
        className="rounded-3xl border transition-all active:scale-[0.99] cursor-pointer"
        onClick={() => {
          haptics.light();
          onOpenBudgetConfig();
        }}
        style={{
          backgroundColor: theme.surfaceCard,
          borderColor: theme.borderHairline,
          boxShadow: theme.cardShadow,
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
          padding: '18px',
        }}
      >
        {/* Header: Title, Vibe & Streak */}
        <div className="d-flex align-items-center justify-content-between">
          <div className="d-flex align-items-center gap-2">
            <div
              className="w-7 h-7 rounded-xl d-flex align-items-center justify-content-center shrink-0"
              style={{
                backgroundColor: `${vibe.color}20`,
                color: vibe.color,
              }}
            >
              <Target size={15} />
            </div>
            <div>
              <span className="text-xs font-bold" style={{ color: theme.textPrimary }}>
                Today's Budget &amp; Runway
              </span>
              <span
                className="text-[10px] ml-2 px-2 py-0.5 rounded-full font-semibold"
                style={{ backgroundColor: `${vibe.color}15`, color: vibe.color }}
              >
                {vibe.badge}
              </span>
            </div>
          </div>

          <div className="d-flex align-items-center gap-1 text-[11px] font-semibold text-amber-400">
            <Flame size={14} className="fill-amber-400" />
            <span>{disciplineStreak}d Streak</span>
          </div>
        </div>

        {/* Dynamic Salary Day & Max Daily Allowance Capsule */}
        <div
          className="rounded-2xl p-3 border"
          style={{
            backgroundColor: 'rgba(56, 189, 248, 0.08)',
            borderColor: 'rgba(56, 189, 248, 0.25)',
          }}
        >
          <div className="d-flex align-items-center justify-content-between mb-1">
            <div className="d-flex align-items-center gap-1.5 text-[11px] font-semibold" style={{ color: '#38BDF8' }}>
              <Clock size={13} />
              <span>Salary Day: {salaryDay}{getOrdinal(salaryDay)} of month</span>
            </div>
            <span
              className="px-2 py-0.5 rounded-full font-bold text-[10px]"
              style={{ backgroundColor: 'rgba(56, 189, 248, 0.18)', color: '#38BDF8' }}
            >
              {remainingDays} days remaining
            </span>
          </div>

          <div className="d-flex align-items-baseline justify-content-between mt-2">
            <div>
              <span className="text-[11px] font-medium d-block" style={{ color: theme.textMuted }}>
                Pacing Runway:
              </span>
              <span
                style={{
                  fontSize: '20px',
                  fontWeight: 800,
                  color: '#38BDF8',
                  fontVariantNumeric: 'tabular-nums',
                  lineHeight: '24px',
                }}
              >
                Max {formatAmount(maxDailyAllowance)} / day
              </span>
            </div>

            <div className="text-right">
              <span className="text-[10px] font-medium d-block" style={{ color: theme.textMuted }}>
                Net Balance
              </span>
              <span className="text-xs font-bold" style={{ color: theme.statusSuccess, fontVariantNumeric: 'tabular-nums' }}>
                {formatAmount(totalLiquid)}
              </span>
            </div>
          </div>

          {/* Adaptive Runway Guidance Strip */}
          <div
            className="d-flex align-items-center justify-content-between gap-2 mt-2 pt-2 border-top"
            style={{ borderColor: 'rgba(56, 189, 248, 0.15)' }}
          >
            <span className="text-[10px] line-clamp-1" style={{ color: '#bae6fd' }}>
              💡 {spentToday <= dailyTarget
                ? `Stay within ${formatAmount(dailyTarget)} today → expands tomorrow's safe spend to ${formatAmount(Math.max(0, Math.round((totalLiquid - spentToday) / Math.max(1, remainingDays - 1))))}/day`
                : `Over daily cap by ${formatAmount(spentToday - dailyTarget)} • Future daily runway adjusted`
              }
            </span>
            <span
              className="text-[9px] px-1.5 py-0.2 rounded font-bold uppercase shrink-0"
              style={{ backgroundColor: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8' }}
            >
              {new Date().getDay() === 0 || new Date().getDay() === 6 ? 'Weekend' : 'Weekday'}
            </span>
          </div>
        </div>

        {/* Today's Spent vs Daily Target Readout */}
        <div className="d-flex align-items-baseline justify-content-between my-0.5">
          <div>
            <div
              className="text-2xl font-bold tracking-tight"
              style={{ fontVariantNumeric: 'tabular-nums', color: theme.textPrimary }}
            >
              {formatAmount(spentToday)}
            </div>
            <div className="text-[11px] font-medium mt-0.5" style={{ color: theme.textMuted }}>
              spent today of <strong style={{ color: theme.textSecondary }}>{formatAmount(dailyTarget)}</strong> ceiling
            </div>
            {(metrics?.debtRepaymentToday || 0) > 0 && (
              <div
                className="d-inline-flex align-items-center gap-1 mt-1 px-2 py-0.5 rounded-full font-semibold"
                style={{
                  fontSize: '10px',
                  backgroundColor: 'rgba(139, 92, 246, 0.16)',
                  color: '#DDD6FE',
                  border: '1px solid rgba(139, 92, 246, 0.3)'
                }}
              >
                <span>🏦</span>
                <span>+{formatAmount(metrics.debtRepaymentToday || 0)} Debt/EMI excluded from daily split</span>
              </div>
            )}
          </div>

          <div className="d-flex align-items-center gap-2.5 shrink-0">
            <div className="text-right">
              <div
                className="text-sm font-bold"
                style={{
                  fontVariantNumeric: 'tabular-nums',
                  color: dailyPercentage > 100 ? theme.statusDanger : vibe.color,
                }}
              >
                {dailyRemaining > 0 ? `${formatAmount(dailyRemaining)} left` : 'Cap exceeded'}
              </div>
              <div className="text-[10px] font-medium" style={{ color: theme.textMuted }}>
                of daily cap
              </div>
            </div>

            {/* Circular Burn Ring Gauge */}
            {(() => {
              const r = 19;
              const circ = 2 * Math.PI * r;
              const pctClamped = Math.min(100, Math.max(0, dailyPercentage));
              const offset = circ - (pctClamped / 100) * circ;
              const ringColor = dailyPercentage > 100 ? theme.statusDanger : dailyPercentage > 80 ? theme.statusWarning : vibe.color;
              return (
                <div className="position-relative d-flex align-items-center justify-content-center" style={{ width: '48px', height: '48px' }}>
                  <svg width="48" height="48" viewBox="0 0 48 48" style={{ transform: 'rotate(-90deg)' }}>
                    <circle cx="24" cy="24" r={r} fill="none" stroke={theme.surfaceSubtle} strokeWidth="4.5" />
                    <circle
                      cx="24"
                      cy="24"
                      r={r}
                      fill="none"
                      stroke={ringColor}
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      strokeDasharray={circ}
                      strokeDashoffset={offset}
                      style={{ transition: 'stroke-dashoffset 0.5s ease-out' }}
                    />
                  </svg>
                  <span
                    className="position-absolute font-bold"
                    style={{ fontSize: '10px', color: ringColor, fontVariantNumeric: 'tabular-nums' }}
                  >
                    {dailyPercentage}%
                  </span>
                </div>
              );
            })()}
          </div>
        </div>

        {/* Visual Comparative Progress Bar with Sticker Line at Target */}
        <div className="pt-3 pb-1">
          <div
            className="w-full rounded-full relative"
            style={{
              height: '12px',
              backgroundColor: theme.surfaceSubtle,
              overflow: 'visible',
            }}
          >
            {/* Actual Spent Bar Fill */}
            <div
              className="h-full rounded-full transition-all duration-500 ease-out"
              style={{
                width: `${spentBarPercent}%`,
                backgroundColor: dailyPercentage > 100 ? theme.statusDanger : vibe.color,
                borderRadius: '9999px',
              }}
            />

            {/* Target Sticker Line Marker (at dailyTarget, e.g. ₹700) */}
            <div
              style={{
                position: 'absolute',
                left: `${targetLinePercent}%`,
                top: '-5px',
                bottom: '-5px',
                width: '3px',
                backgroundColor: '#F59E0B',
                borderRadius: '2px',
                zIndex: 4,
                boxShadow: '0 0 8px rgba(245, 158, 11, 0.85)',
              }}
            >
              {/* Sticker Flag Pill */}
              <div
                style={{
                  position: 'absolute',
                  top: '-19px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  backgroundColor: '#F59E0B',
                  color: '#000000',
                  fontSize: '9px',
                  fontWeight: 800,
                  padding: '1px 5px',
                  borderRadius: '4px',
                  whiteSpace: 'nowrap',
                  lineHeight: '12px',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.3)',
                }}
              >
                Target ₹{dailyTarget}
              </div>
            </div>
          </div>

          {/* Dual Readout Legends below the Progress Bar */}
          <div className="d-flex align-items-center justify-content-between text-[10px] mt-2.5 px-0.5">
            <span style={{ color: vibe.color, fontWeight: 700 }}>
              ● {formatAmount(spentToday)} actual
            </span>
            <span style={{ color: '#F59E0B', fontWeight: 700 }}>
              | ₹{dailyTarget} sticker target
            </span>
            <span style={{ color: '#38BDF8', fontWeight: 600 }}>
              ⚡ Max {formatAmount(maxDailyAllowance)}/d
            </span>
          </div>
        </div>

        {/* Motivational & Smart Pacing Banner */}
        <div
          className="rounded-2xl d-flex align-items-center gap-2"
          style={{
            backgroundColor: theme.surfaceSubtle,
            border: `1px solid ${theme.borderHairline}`,
            padding: '10px 12px',
          }}
        >
          <Sparkles size={14} className="shrink-0 text-amber-400" />
          <span className="text-[11px] font-medium leading-tight truncate" style={{ color: smartPacingNotice?.color || theme.textSecondary }}>
            {smartPacingNotice?.text || vibe.text}
          </span>
        </div>
      </div>

      {/* 2. 2-COLUMN METRIC CARDS (Sprint Goal + Total Net Liquid) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: '12px',
          width: '100%',
        }}
      >
        {/* Card 1: Sprint Goal / Monthly Runway */}
        <div
          onClick={() => {
            haptics.light();
            onOpenBudgetConfig();
          }}
          className="rounded-2xl cursor-pointer select-none border transition-all active:scale-[0.98]"
          style={{
            backgroundColor: theme.surfaceCard,
            borderColor: theme.borderHairline,
            boxShadow: theme.cardShadow,
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div className="d-flex align-items-center justify-content-between mb-2">
            <span className="text-xs font-medium" style={{ color: theme.textSecondary }}>
              Sprint Goal
            </span>
            <ChevronRight size={14} style={{ color: theme.textMuted }} />
          </div>

          <div className="d-flex align-items-center gap-2.5">
            <div className="relative w-11 h-11 d-flex align-items-center justify-content-center shrink-0">
              <svg className="w-11 h-11 -rotate-90" viewBox="0 0 36 36">
                <circle
                  cx="18"
                  cy="18"
                  r="14"
                  fill="none"
                  stroke={theme.surfaceSubtle}
                  strokeWidth="3.5"
                />
                <circle
                  cx="18"
                  cy="18"
                  r="14"
                  fill="none"
                  stroke={theme.accentPrimary}
                  strokeWidth="3.5"
                  strokeDasharray={`${(budgetProgress / 100) * 88} 88`}
                  strokeLinecap="round"
                />
              </svg>
              <span
                className="position-absolute text-[10px] font-bold"
                style={{ fontVariantNumeric: 'tabular-nums', color: theme.textPrimary }}
              >
                {budgetProgress}%
              </span>
            </div>

            <div className="min-w-0">
              <div
                className="text-lg font-bold leading-tight truncate"
                style={{ fontVariantNumeric: 'tabular-nums', color: theme.textPrimary }}
              >
                {budgetProgress}%
              </div>
              <div className="text-[11px] truncate" style={{ color: theme.statusSuccess }}>
                {daysToSalary}d to Payday
              </div>
            </div>
          </div>
        </div>

        {/* Card 2: Net Liquid Pool */}
        <div
          onClick={() => {
            haptics.light();
            onOpenBankAction('history');
          }}
          className="rounded-2xl cursor-pointer select-none border transition-all active:scale-[0.98]"
          style={{
            backgroundColor: theme.surfaceCard,
            borderColor: theme.borderHairline,
            boxShadow: theme.cardShadow,
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div className="d-flex align-items-center justify-content-between mb-2">
            <span className="text-xs font-medium" style={{ color: theme.textSecondary }}>
              Net Balance
            </span>
            <ArrowUpRight size={14} style={{ color: theme.statusSuccess }} />
          </div>

          <div
            className="text-lg font-bold tracking-tight mt-1 truncate"
            style={{ fontVariantNumeric: 'tabular-nums', color: theme.textPrimary }}
          >
            {formatAmount(totalLiquid)}
          </div>

          <div className="text-[11px] mt-1 d-flex align-items-center gap-1" style={{ color: theme.textMuted }}>
            <span
              className="d-inline-block w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: theme.statusSuccess }}
            />
            <span className="truncate">{(bankAccounts || []).length} Liquid Accounts</span>
          </div>
        </div>
      </div>

      {/* 3. APPLE WALLET-STYLE BANK ACCOUNT CARDS & BIFURCATION */}
      <div
        className="rounded-3xl border transition-all"
        style={{
          backgroundColor: theme.surfaceCard,
          borderColor: theme.borderHairline,
          boxShadow: theme.cardShadow,
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
          padding: '18px 16px',
        }}
      >
        <div className="d-flex align-items-center justify-content-between">
          <div className="d-flex align-items-center gap-2">
            <div
              className="w-7 h-7 rounded-xl d-flex align-items-center justify-content-center text-white"
              style={{ background: 'linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%)' }}
            >
              <CreditCard size={14} />
            </div>
            <div>
              <span className="text-xs font-bold d-block" style={{ color: theme.textPrimary }}>
                Liquid Accounts &amp; Fluid Bifurcation
              </span>
              <span className="text-[10px]" style={{ color: theme.textMuted }}>
                {formatAmount(totalLiquid)} distributed across {(bankAccounts || []).length} accounts
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              haptics.light();
              onOpenBankAction('add');
            }}
            className="btn btn-sm px-2.5 py-1 rounded-pill fs-9 fw-bold border-0 cursor-pointer transition active:scale-95"
            style={{
              backgroundColor: theme.accentSoft,
              color: theme.accentPrimary,
            }}
          >
            + Add Bank
          </button>
        </div>

        {/* Apple Wallet Horizontal Swipeable Bank Cards Carousel */}
        <div
          className="wallet-carousel"
          onScroll={(e) => {
            const el = e.currentTarget;
            const cardWidth = el.scrollWidth / Math.max(1, (bankAccounts || []).length);
            const idx = Math.round(el.scrollLeft / Math.max(1, cardWidth));
            if (idx !== activeBankIdx) setActiveBankIdx(idx);
          }}
        >
          {bankAccounts && bankAccounts.length > 0 ? (
            bankAccounts.map((bank) => {
              const balance = Number(bank.currentBalance || 0);
              const percentage = totalLiquid > 0 ? Math.round((balance / totalLiquid) * 100) : 0;
              const visual = getBankCardVisuals(bank.bankName);
              const rawNum = bank.accountNumberMasked ? bank.accountNumberMasked.replace(/[^0-9]/g, '') : '';
              const lastFour = rawNum.length >= 4 ? rawNum.slice(-4) : (bank.accountNumberMasked || '4821');

              return (
                <div
                  key={bank.id}
                  className="wallet-carousel-card rounded-3xl border transition-all active:scale-[0.99]"
                  style={{
                    background: visual.gradient,
                    borderColor: 'rgba(255, 255, 255, 0.15)',
                    boxShadow: '0 12px 28px -6px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.25)',
                    padding: '16px 16px 14px 16px',
                    color: '#FFFFFF',
                    position: 'relative',
                    overflow: 'hidden',
                  }}
                >
                  {/* Subtle Top Specular Glass Light */}
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      height: '40%',
                      background: 'linear-gradient(180deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0) 100%)',
                      pointerEvents: 'none',
                    }}
                  />

                  {/* Card Header: Bank Branding + Wave & Chip */}
                  <div className="d-flex align-items-center justify-content-between mb-3 relative z-1">
                    <div>
                      <div
                        style={{
                          fontSize: '12px',
                          fontWeight: 800,
                          letterSpacing: '0.06em',
                          color: '#FFFFFF',
                          textShadow: '0 1px 2px rgba(0,0,0,0.5)',
                        }}
                      >
                        {visual.bankDisplay}
                      </div>
                      <div
                        style={{
                          fontSize: '9px',
                          fontWeight: 600,
                          letterSpacing: '0.04em',
                          color: visual.badgeColor,
                        }}
                      >
                        {visual.cardTier} • {bank.accountType || 'Savings'}
                      </div>
                    </div>

                    <div className="d-flex align-items-center gap-2">
                      <ContactlessWaveSvg />
                      <EmvChipSvg />
                    </div>
                  </div>

                  {/* Masked Card Number */}
                  <div
                    className="mb-3 relative z-1"
                    style={{
                      fontFamily: 'monospace',
                      fontSize: '13px',
                      fontWeight: 600,
                      letterSpacing: '0.18em',
                      color: 'rgba(255, 255, 255, 0.85)',
                      textShadow: '0 1px 2px rgba(0,0,0,0.6)',
                    }}
                  >
                    •••• •••• •••• {lastFour}
                  </div>

                  {/* Available Balance & Percentage of Pool */}
                  <div className="d-flex align-items-end justify-content-between mb-3 relative z-1">
                    <div>
                      <div
                        style={{
                          fontSize: '9px',
                          fontWeight: 700,
                          letterSpacing: '0.08em',
                          color: 'rgba(255, 255, 255, 0.65)',
                          textTransform: 'uppercase',
                        }}
                      >
                        Available Liquid
                      </div>
                      <div
                        style={{
                          fontSize: '20px',
                          fontWeight: 800,
                          letterSpacing: '-0.02em',
                          color: '#FFFFFF',
                          fontVariantNumeric: 'tabular-nums',
                          textShadow: '0 2px 4px rgba(0,0,0,0.4)',
                        }}
                      >
                        {formatAmount(balance)}
                      </div>
                    </div>

                    <span
                      style={{
                        fontSize: '10px',
                        fontWeight: 700,
                        padding: '4px 9px',
                        borderRadius: '9999px',
                        backgroundColor: 'rgba(255, 255, 255, 0.16)',
                        border: '1px solid rgba(255, 255, 255, 0.25)',
                        backdropFilter: 'blur(8px)',
                        color: '#FFFFFF',
                      }}
                    >
                      {percentage}% of pool
                    </span>
                  </div>

                  {/* 1-Tap Glassmorphic Action Bar */}
                  <div
                    className="d-flex align-items-center gap-2 pt-2 border-top relative z-1"
                    style={{ borderColor: 'rgba(255, 255, 255, 0.18)' }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        haptics.light();
                        onOpenBankAction('transfer', bank.id);
                      }}
                      className="btn btn-sm flex-1 py-1.5 px-2 rounded-xl text-[10px] fw-bold border-0 cursor-pointer transition active:scale-95"
                      style={{
                        backgroundColor: 'rgba(255, 255, 255, 0.14)',
                        color: '#FFFFFF',
                        backdropFilter: 'blur(8px)',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                      }}
                    >
                      ⇄ Transfer
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        haptics.light();
                        onOpenBankAction('credit', bank.id);
                      }}
                      className="btn btn-sm flex-1 py-1.5 px-2 rounded-xl text-[10px] fw-bold border-0 cursor-pointer transition active:scale-95"
                      style={{
                        backgroundColor: 'rgba(255, 255, 255, 0.14)',
                        color: '#FFFFFF',
                        backdropFilter: 'blur(8px)',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                      }}
                    >
                      + Add Funds
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        haptics.light();
                        onOpenBankAction('reconcile', bank.id);
                      }}
                      className="btn btn-sm flex-1 py-1.5 px-2 rounded-xl text-[10px] fw-bold border-0 cursor-pointer transition active:scale-95"
                      style={{
                        backgroundColor: 'rgba(255, 255, 255, 0.14)',
                        color: '#FFFFFF',
                        backdropFilter: 'blur(8px)',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                      }}
                    >
                      ✓ Reconcile
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div
              className="p-4 rounded-2xl text-center text-xs w-100"
              style={{
                backgroundColor: theme.surfaceSubtle,
                color: theme.textMuted,
              }}
            >
              No bank accounts linked yet. Tap '+ Add Bank' to bifurcate liquid funds.
            </div>
          )}
        </div>

        {/* Carousel Page Dot Indicators */}
        {bankAccounts && bankAccounts.length > 1 && (
          <div className="d-flex align-items-center justify-content-center gap-1.5 mt-2.5">
            {bankAccounts.map((b, idx) => (
              <span
                key={b.id}
                className="rounded-pill transition-all"
                style={{
                  width: activeBankIdx === idx ? '18px' : '6px',
                  height: '6px',
                  backgroundColor: activeBankIdx === idx ? theme.accentPrimary : 'rgba(148, 163, 184, 0.35)'
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* 5. UNIFIED QUICK ACTIONS & TOOLS HUB */}
      <div
        className="border"
        style={{
          backgroundColor: theme.surfaceCard,
          borderColor: theme.borderHairline,
          borderRadius: '20px',
          padding: '16px',
          boxShadow: theme.cardShadow,
        }}
      >
        <div className="d-flex align-items-center justify-content-between mb-3 px-1">
          <span
            style={{
              fontSize: '11px',
              fontWeight: 800,
              letterSpacing: '1px',
              color: theme.textSecondary,
              textTransform: 'uppercase',
            }}
          >
            Quick Actions &amp; Tools
          </span>
          <span className="text-[10px] font-semibold text-dim">9 Shortcuts</span>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: '8px',
            width: '100%',
          }}
        >
          {[
            {
              label: 'Expense',
              sub: '+ Outflow',
              icon: Plus,
              color: '#00B386',
              action: () => {
                haptics.medium();
                onOpenQuickAdd();
              },
            },
            {
              label: 'To Bank',
              sub: 'Transfer',
              icon: Send,
              color: '#06B6D4',
              action: () => {
                haptics.light();
                onOpenBankAction('transfer');
              },
            },
            {
              label: 'Split Bill',
              sub: 'Instant QR',
              icon: Users,
              color: '#8B5CF6',
              action: () => {
                haptics.light();
                onOpenSplitBill();
              },
            },
            {
              label: 'Passbook',
              sub: 'Ledger',
              icon: FileText,
              color: '#64748B',
              action: () => {
                haptics.light();
                onNavigateToLedger();
              },
            },
            {
              label: 'Voice AI',
              sub: '1-Sec Log',
              icon: Mic,
              color: '#A855F7',
              action: () => {
                haptics.medium();
                onOpenVoiceLogger();
              },
            },
            {
              label: 'Scan Bill',
              sub: 'Scan OCR',
              icon: Camera,
              color: '#3B82F6',
              action: () => {
                haptics.light();
                onOpenReceiptScanner();
              },
            },
            {
              label: 'Bill Radar',
              sub: 'Due Dates',
              icon: Repeat,
              color: '#EC4899',
              action: () => {
                haptics.light();
                onOpenBillRadar();
              },
            },
            {
              label: 'Goals Pot',
              sub: 'Gullak',
              icon: PiggyBank,
              color: '#F59E0B',
              action: () => {
                haptics.light();
                onOpenSavingsGoals();
              },
            },
            {
              label: 'Vault',
              sub: 'Docs & Bills',
              icon: FolderLock,
              color: '#10B981',
              action: () => {
                haptics.light();
                if (onNavigateToVault) onNavigateToVault();
              },
            },
          ].map((act) => {
            const Icon = act.icon;
            return (
              <button
                key={act.label}
                type="button"
                onClick={act.action}
                className="d-flex flex-column align-items-center justify-content-center text-center border-0 cursor-pointer transition active:scale-95 bg-transparent p-1"
                style={{
                  minHeight: '76px',
                  width: '100%',
                }}
              >
                <div
                  className="d-flex align-items-center justify-content-center mb-1.5 transition-transform"
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '14px',
                    backgroundColor: `${act.color}15`,
                    color: act.color,
                    border: `1px solid ${act.color}35`,
                  }}
                >
                  <Icon size={20} strokeWidth={2.2} />
                </div>
                <span
                  className="w-100 text-truncate px-1"
                  style={{
                    fontSize: '11px',
                    lineHeight: '15px',
                    fontWeight: 600,
                    color: theme.textPrimary,
                    letterSpacing: '-0.2px',
                  }}
                >
                  {act.label}
                </span>
                <span
                  className="w-100 text-truncate px-1"
                  style={{
                    fontSize: '10px',
                    lineHeight: '13px',
                    fontWeight: 500,
                    color: theme.textMuted,
                    marginTop: '1px',
                  }}
                >
                  {act.sub}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. HERO NOVEMBER CASH FLOW CARD (Exact Match to Prototype Screenshot) */}
      <div
        className="rounded-3xl border transition-all"
        style={{
          backgroundColor: theme.surfaceCard,
          borderColor: theme.borderHairline,
          boxShadow: theme.cardShadow,
          padding: '20px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        {/* Header row: NOVEMBER CASH FLOW + Date Range Pill */}
        <div className="d-flex align-items-center justify-content-between">
          <span
            style={{
              fontSize: '11px',
              fontWeight: 800,
              letterSpacing: '1px',
              color: theme.textSecondary,
              textTransform: 'uppercase',
            }}
          >
            {currentMonthName.toUpperCase()} CASH FLOW
          </span>
          <span
            className="px-2.5 py-0.5 rounded-full font-bold"
            style={{
              backgroundColor: 'rgba(16, 185, 129, 0.15)',
              color: '#10B981',
              fontSize: '11px',
              letterSpacing: '0.4px',
            }}
          >
            {cycleDateRangePill}
          </span>
        </div>

        {/* Title & Hero Value */}
        <div>
          <div
            style={{
              fontSize: '17px',
              fontWeight: 700,
              color: theme.textPrimary,
              lineHeight: '22px',
              marginBottom: '8px',
            }}
          >
            Income, spending and what remains
          </div>

          <div className="d-flex align-items-baseline gap-2 mb-1">
            <span
              style={{
                fontSize: '34px',
                fontWeight: 800,
                letterSpacing: '-1px',
                color: theme.textPrimary,
                fontVariantNumeric: 'tabular-nums',
                lineHeight: '38px',
              }}
            >
              {formatAmount(monthlyBuffer)}
            </span>
            <span style={{ fontSize: '13px', fontWeight: 600, color: theme.textSecondary }}>
              remaining
            </span>
          </div>

          <div style={{ fontSize: '12px', color: theme.textMuted }}>
            From <strong style={{ color: theme.textSecondary }}>{formatAmount(monthlyIncomeVal)}</strong> monthly income
          </div>
        </div>

        {/* Two Metric Tiles */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '10px',
            width: '100%',
          }}
        >
          {/* Tile 1: Spent, including EMIs */}
          <div
            className="rounded-2xl border p-3"
            style={{
              backgroundColor: theme.surfaceSubtle,
              borderColor: theme.borderHairline,
            }}
          >
            <div style={{ fontSize: '11px', fontWeight: 500, color: theme.textMuted, marginBottom: '6px' }}>
              Spent, including EMIs
            </div>
            <div
              style={{
                fontSize: '18px',
                fontWeight: 800,
                color: theme.textPrimary,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {formatAmount(totalMonthlyOutflow)}
            </div>
          </div>

          {/* Tile 2: Monthly EMI commitments */}
          <div
            className="rounded-2xl border p-3"
            style={{
              backgroundColor: theme.surfaceSubtle,
              borderColor: theme.borderHairline,
            }}
          >
            <div style={{ fontSize: '11px', fontWeight: 500, color: theme.textMuted, marginBottom: '6px' }}>
              Monthly EMI commitments
            </div>
            <div
              style={{
                fontSize: '18px',
                fontWeight: 800,
                color: theme.textPrimary,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {formatAmount(totalEmis)}
            </div>
          </div>
        </div>

        {/* Bottom Income Used Progress Bar */}
        <div>
          <div className="d-flex align-items-center justify-content-between mb-2">
            <span style={{ fontSize: '12px', fontWeight: 500, color: theme.textMuted }}>
              Income used this month
            </span>
            <span style={{ fontSize: '12px', fontWeight: 700, color: theme.textPrimary }}>
              {incomeUsedPercent}%
            </span>
          </div>

          <div
            className="w-full rounded-full overflow-hidden"
            style={{ height: '8px', backgroundColor: theme.surfaceSubtle }}
          >
            <div
              className="h-full rounded-full transition-all duration-500 ease-out"
              style={{
                width: `${Math.min(100, Math.max(3, incomeUsedPercent))}%`,
                backgroundColor: incomeUsedPercent > 90 ? theme.statusDanger : incomeUsedPercent > 75 ? theme.statusWarning : '#10B981',
              }}
            />
          </div>
        </div>
      </div>

      {/* 7. ERP CYCLE-STAGE & SEASONAL FORECAST CARD (Replaces Monthly Recap) */}
      <div
        className="rounded-3xl border d-flex flex-column gap-2.5"
        style={{
          backgroundColor: theme.surfaceCard,
          borderColor: theme.borderHairline,
          boxShadow: theme.cardShadow,
          padding: '16px',
        }}
      >
        {/* Header */}
        <div className="d-flex align-items-center justify-content-between gap-2">
          <div className="d-flex align-items-center gap-2 min-w-0">
            <div
              className="w-8 h-8 rounded-xl d-flex align-items-center justify-content-center text-white flex-shrink-0"
              style={{ background: 'linear-gradient(135deg, #8B5CF6 0%, #6D28D9 100%)' }}
            >
              <TrendingUp size={16} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: theme.textMuted }}>
                ERP Spend Forecast
              </div>
              <div className="text-xs font-bold truncate" style={{ color: theme.textPrimary }}>
                {forecast.stageLabel} · Day {forecast.dayInCycle}/{forecast.totalCycleDays}
              </div>
            </div>
          </div>

          <span
            className={`badge-soft py-0.5 px-2 fs-9 fw-bold text-nowrap ${
              forecast.lastCycleSameStageSpend <= 0
                ? 'badge-soft-info'
                : forecast.paceDiffAmount <= 0
                ? 'badge-soft-success'
                : 'badge-soft-danger'
            }`}
          >
            {forecast.lastCycleSameStageSpend <= 0
              ? 'Baseline Active'
              : `${forecast.paceDiffPct > 0 ? '+' : ''}${forecast.paceDiffPct}% vs Last Stage`}
          </span>
        </div>

        {/* Last Cycle @ Same Stage Comparison */}
        <div className="d-flex gap-2" style={{ width: '100%' }}>
          <div
            className="flex-fill rounded-2xl p-2.5 border"
            style={{ backgroundColor: theme.surfaceSubtle, borderColor: theme.borderHairline }}
          >
            <div className="text-[10px] font-medium" style={{ color: theme.textMuted }}>
              This Cycle (Day 1–{forecast.dayInCycle})
            </div>
            <div
              className="text-sm font-bold mt-0.5"
              style={{ color: theme.textPrimary, fontVariantNumeric: 'tabular-nums' }}
            >
              {formatAmount(forecast.currentCycleOtherSpend)}
            </div>
            <div
              className="text-[10px] font-semibold mt-0.5"
              style={{
                color: forecast.paceDiffAmount <= 0 ? '#10B981' : '#EF4444',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {forecast.lastCycleSameStageSpend > 0
                ? `${forecast.paceDiffAmount <= 0 ? '' : '+'}${formatAmount(forecast.paceDiffAmount)} vs last`
                : `${forecast.remainingDays}d left in cycle`}
            </div>
          </div>

          <div
            className="flex-fill rounded-2xl p-2.5 border"
            style={{ backgroundColor: theme.surfaceSubtle, borderColor: theme.borderHairline }}
          >
            <div className="text-[10px] font-medium" style={{ color: theme.textMuted }}>
              Last Cycle @ Day {forecast.dayInCycle}
            </div>
            <div
              className="text-sm font-bold mt-0.5"
              style={{ color: theme.textPrimary, fontVariantNumeric: 'tabular-nums' }}
            >
              {formatAmount(forecast.lastCycleSameStageSpend)}
            </div>
            <div
              className="text-[10px] mt-0.5"
              style={{ color: theme.textMuted, fontVariantNumeric: 'tabular-nums' }}
            >
              Full cycle: {formatAmount(forecast.lastCycleFullOtherSpend)}
            </div>
          </div>
        </div>

        {/* 4-Stage Cycle Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '6px',
            width: '100%',
          }}
        >
          {forecast.stagesSummary.map((st) => (
            <div
              key={st.stageNumber}
              className="rounded-xl p-1.5 border text-center"
              style={{
                backgroundColor: st.isCurrent ? theme.accentSoft : theme.surfaceSubtle,
                borderColor: st.isCurrent ? theme.accentPrimary : theme.borderHairline,
              }}
            >
              <div
                className="text-[10px] font-bold"
                style={{ color: st.isCurrent ? theme.accentPrimary : theme.textSecondary }}
              >
                {st.label}
              </div>
              <div className="text-[9px]" style={{ color: theme.textMuted }}>
                {st.rangeLabel}
              </div>
              <div
                className="text-[11px] font-bold mt-0.5 truncate"
                style={{ color: theme.textPrimary, fontVariantNumeric: 'tabular-nums' }}
              >
                {formatAmount(st.currentSpend)}
              </div>
            </div>
          ))}
        </div>

        {/* Seasonal MRP Advisory */}
        <div
          className="rounded-xl p-2.5 border"
          style={{
            backgroundColor: 'rgba(245, 158, 11, 0.08)',
            borderColor: 'rgba(245, 158, 11, 0.25)',
          }}
        >
          <div className="text-[11px] font-bold" style={{ color: '#F59E0B' }}>
            🌦️ {forecast.seasonalContext.title} (+{forecast.seasonalContext.expectedBumpPct}% seasonal factor)
          </div>
          <div className="text-[11px] mt-0.5" style={{ color: theme.textSecondary }}>
            {forecast.seasonalContext.advisory}
          </div>
        </div>

        {/* Top Other-Expense Category Driver */}
        {forecast.topDriver && (
          <div
            className="rounded-xl p-2.5 border d-flex align-items-center justify-content-between gap-2"
            style={{ backgroundColor: theme.surfaceSubtle, borderColor: theme.borderHairline }}
          >
            <div className="min-w-0">
              <div className="text-[11px] font-bold truncate" style={{ color: theme.textPrimary }}>
                {forecast.topDriver.categoryIcon} Top Driver: {forecast.topDriver.categoryName}
              </div>
              <div className="text-[10px]" style={{ color: theme.textMuted }}>
                {formatAmount(forecast.topDriver.currentStageSpend)} spent · Cap ≤ {formatAmount(forecast.topDriver.suggestedCapPerDay)}/day ({forecast.remainingDays}d left)
              </div>
            </div>
            <span
              className={`badge-soft py-0.5 px-2 fs-9 fw-bold flex-shrink-0 ${
                forecast.topDriver.status === 'OVER_PACE'
                  ? 'badge-soft-danger'
                  : forecast.topDriver.status === 'WATCH'
                  ? 'badge-soft-warning'
                  : 'badge-soft-success'
              }`}
            >
              {forecast.topDriver.status === 'OVER_PACE'
                ? 'Cap Alert'
                : forecast.topDriver.status === 'WATCH'
                ? 'Watch'
                : 'On Track'}
            </span>
          </div>
        )}

        {/* Footer: Projected Savings + Open Full Trace Menu */}
        <div
          className="pt-2 border-top d-flex align-items-center justify-content-between gap-2"
          style={{ borderColor: theme.borderHairline }}
        >
          <div className="text-[11px]" style={{ color: theme.textSecondary }}>
            Est. Cycle Saved:{' '}
            <strong
              style={{
                color: forecast.projectedCycleSaved >= 0 ? '#10B981' : '#EF4444',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {formatAmount(forecast.projectedCycleSaved)}
            </strong>
          </div>
          {onNavigateToAnalytics && (
            <button
              type="button"
              onClick={() => {
                haptics.light();
                onNavigateToAnalytics('trace');
              }}
              className="btn btn-sm fw-bold border-0 rounded-xl px-3 py-1.5 d-flex align-items-center gap-1 cursor-pointer"
              style={{
                backgroundColor: theme.accentSoft,
                color: theme.accentPrimary,
                fontSize: '11px',
              }}
            >
              <span>Full Trace &amp; MRP</span>
              <ArrowRight size={13} />
            </button>
          )}
        </div>
      </div>

      {/* 8. DEBT SNAPSHOT & SAVINGS GOALS (2-Column Cards) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: '12px',
          width: '100%',
        }}
      >
        {/* Card 1: Debt Snapshot */}
        <div
          onClick={() => {
            haptics.light();
            if (onNavigateToDebts) {
              onNavigateToDebts();
            } else {
              onNavigateToLedger();
            }
          }}
          className="rounded-2xl cursor-pointer select-none border transition-all active:scale-[0.98]"
          style={{
            backgroundColor: theme.surfaceCard,
            borderColor: theme.borderHairline,
            boxShadow: theme.cardShadow,
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="text-xs font-bold" style={{ color: theme.textSecondary }}>
                Debt Snapshot
              </span>
              <ChevronRight size={14} style={{ color: theme.textMuted }} />
            </div>
            <div
              className="text-base font-bold tracking-tight truncate"
              style={{ fontVariantNumeric: 'tabular-nums', color: theme.statusDanger }}
            >
              {formatAmount(totalDebt)}
            </div>
            <div className="text-[11px] mt-0.5 truncate" style={{ color: theme.textMuted }}>
              Across {activeDebtsCount} facilities
            </div>
          </div>

          <div
            className="mt-3 pt-2 border-top d-flex align-items-center justify-content-between text-[10px]"
            style={{ borderColor: theme.borderHairline }}
          >
            <span style={{ color: theme.textMuted }}>Monthly:</span>
            <span className="font-semibold" style={{ color: theme.textPrimary }}>
              {formatAmount(totalEmis)}/mo
            </span>
          </div>
        </div>

        {/* Card 2: Savings Goal (Rainy Day Fund) */}
        <div
          onClick={() => {
            haptics.light();
            onOpenSavingsGoals();
          }}
          className="rounded-2xl cursor-pointer select-none border transition-all active:scale-[0.98]"
          style={{
            backgroundColor: theme.surfaceCard,
            borderColor: theme.borderHairline,
            boxShadow: theme.cardShadow,
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="text-xs font-bold" style={{ color: theme.textSecondary }}>
                Savings Goal
              </span>
              <PiggyBank size={14} style={{ color: '#F59E0B' }} />
            </div>
            <div
              className="text-base font-bold tracking-tight truncate"
              style={{ fontVariantNumeric: 'tabular-nums', color: '#F59E0B' }}
            >
              {formatAmount(savingsTarget)}
            </div>
            <div className="text-[11px] mt-0.5 truncate" style={{ color: theme.textMuted }}>
              Emergency Rainy Day
            </div>
          </div>

          <div className="mt-3 pt-2 border-top" style={{ borderColor: theme.borderHairline }}>
            <div
              className="w-full rounded-full overflow-hidden mb-1"
              style={{ height: '5px', backgroundColor: theme.surfaceSubtle }}
            >
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(100, Math.round(((totalLiquid) / (savingsTarget || 1)) * 100))}%`,
                  backgroundColor: '#F59E0B',
                }}
              />
            </div>
            <div className="d-flex align-items-center justify-content-between text-[10px]">
              <span style={{ color: theme.textMuted }}>Funded</span>
              <span className="font-semibold" style={{ color: '#F59E0B' }}>
                {Math.min(100, Math.round(((totalLiquid) / (savingsTarget || 1)) * 100))}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 5. VISUAL CATEGORY SPEND ALLOCATION (Segmented Bar & Bento Cards) */}
      {categoryDistribution && categoryDistribution.length > 0 && (
        <div
          className="rounded-3xl border transition-all"
          style={{
            backgroundColor: theme.surfaceCard,
            borderColor: theme.borderHairline,
            boxShadow: theme.cardShadow,
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
            padding: '18px 16px',
          }}
        >
          <div className="d-flex align-items-center justify-content-between">
            <div className="d-flex align-items-center gap-2">
              <div
                className="w-7 h-7 rounded-xl d-flex align-items-center justify-content-center text-white"
                style={{ background: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)' }}
              >
                <SlidersHorizontal size={14} />
              </div>
              <div>
                <span className="text-xs font-bold d-block" style={{ color: theme.textPrimary }}>
                  Category Outflow &amp; Pacing
                </span>
                <span className="text-[10px]" style={{ color: theme.textMuted }}>
                  Detailed allocation across spending streams
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                haptics.light();
                onNavigateToLedger();
              }}
              className="text-[11px] font-semibold d-flex align-items-center gap-1 border-0 bg-transparent cursor-pointer p-0"
              style={{ color: theme.accentPrimary }}
            >
              <span>Ledger</span>
              <ArrowRight size={12} />
            </button>
          </div>

          {/* Bento Multi-Segmented Proportional Allocation Bar */}
          <div
            className="w-full rounded-full overflow-hidden d-flex"
            style={{ height: '9px', backgroundColor: theme.surfaceSubtle }}
          >
            {categoryDistribution.map((cat: any, idx: number) => {
              const catPct = Number(cat.percentage || 0);
              const color = cat.color || CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length];
              if (catPct <= 0) return null;
              return (
                <div
                  key={cat.categoryId || cat.name || idx}
                  title={`${cat.categoryName || cat.name}: ${catPct}%`}
                  style={{
                    width: `${catPct}%`,
                    backgroundColor: color,
                    height: '100%',
                    transition: 'width 0.4s ease',
                  }}
                />
              );
            })}
          </div>

          {/* Category Distribution Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px', width: '100%' }}>
            {categoryDistribution.slice(0, 6).map((cat: any, idx: number) => {
              const catAmount = Number(cat.totalAmount || cat.amount || 0);
              const catPct = Number(cat.percentage || 0);
              const catColor = cat.color || CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length];

              return (
                <div
                  key={cat.categoryId || cat.name || idx}
                  className="rounded-2xl border p-2.5 d-flex flex-column justify-content-between transition active:scale-95"
                  style={{
                    backgroundColor: theme.surfaceSubtle,
                    borderColor: theme.borderHairline,
                  }}
                >
                  <div className="d-flex align-items-center justify-content-between mb-1.5">
                    <span
                      className="d-inline-block w-2.5 h-2.5 rounded-circle flex-shrink-0"
                      style={{ backgroundColor: catColor }}
                    />
                    <span
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                      style={{ backgroundColor: `${catColor}20`, color: catColor }}
                    >
                      {catPct}%
                    </span>
                  </div>

                  <div className="text-xs font-bold truncate mb-0.5" style={{ color: theme.textPrimary }}>
                    {cat.categoryName || cat.name}
                  </div>

                  <div
                    className="text-[11px] font-semibold"
                    style={{ fontVariantNumeric: 'tabular-nums', color: theme.textSecondary }}
                  >
                    {formatAmount(catAmount)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 6. INTERACTIVE ACTIVITY VELOCITY CHART */}
      <div
        className="rounded-3xl border transition-all"
        style={{
          backgroundColor: theme.surfaceCard,
          borderColor: theme.borderHairline,
          boxShadow: theme.cardShadow,
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          padding: '16px',
        }}
      >
        <div className="d-flex align-items-center justify-content-between">
          <div>
            <span className="text-xs font-medium" style={{ color: theme.textSecondary }}>
              Activity Velocity
            </span>
            <div
              className="text-base font-bold mt-0.5"
              style={{ fontVariantNumeric: 'tabular-nums', color: theme.textPrimary }}
            >
              {formatAmount(chartPoints[scrubIndex].value)}
              <span className="text-xs font-normal ml-1.5" style={{ color: theme.textMuted }}>
                at {chartPoints[scrubIndex].time}
              </span>
            </div>
          </div>
          <span
            className="px-2.5 py-1 rounded-full text-[10px] font-semibold"
            style={{
              backgroundColor: theme.accentSoft,
              color: theme.accentPrimary,
            }}
          >
            Tap points
          </span>
        </div>

        {/* SVG Area Curve with Interactive Scrub Nodes */}
        <div className="relative w-full" style={{ height: '96px' }}>
          <svg className="w-full h-full overflow-visible" viewBox="0 0 300 85">
            <defs>
              <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={theme.accentPrimary} stopOpacity="0.35" />
                <stop offset="100%" stopColor={theme.accentPrimary} stopOpacity="0.0" />
              </linearGradient>
            </defs>
            <path
              d="M 10 68 C 40 68, 45 46, 68 46 C 95 46, 100 56, 126 56 C 152 56, 158 24, 184 24 C 210 24, 216 36, 242 36 C 268 36, 274 14, 290 14 L 290 82 L 10 82 Z"
              fill="url(#chartGrad)"
            />
            <path
              d="M 10 68 C 40 68, 45 46, 68 46 C 95 46, 100 56, 126 56 C 152 56, 158 24, 184 24 C 210 24, 216 36, 242 36 C 268 36, 274 14, 290 14"
              fill="none"
              stroke={theme.accentPrimary}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            {chartPoints.map((pt, idx) => {
              const cx = 10 + idx * 56;
              const isSelected = idx === scrubIndex;
              return (
                <g
                  key={pt.time}
                  className="cursor-pointer"
                  onClick={() => {
                    haptics.light();
                    setScrubIndex(idx);
                  }}
                  onMouseEnter={() => setScrubIndex(idx)}
                >
                  <circle cx={cx} cy={pt.y} r="12" fill="transparent" />
                  {isSelected && (
                    <line
                      x1={cx}
                      y1={pt.y}
                      x2={cx}
                      y2={82}
                      stroke={theme.accentPrimary}
                      strokeWidth="1"
                      strokeDasharray="2 2"
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={pt.y}
                    r={isSelected ? 5 : 3}
                    fill={isSelected ? theme.accentPrimary : theme.surfaceCard}
                    stroke={theme.accentPrimary}
                    strokeWidth="2"
                  />
                </g>
              );
            })}
          </svg>
        </div>

        <div className="d-flex justify-content-between text-[10px] mt-1 px-1" style={{ color: theme.textMuted }}>
          {chartPoints.map((pt, idx) => (
            <span
              key={pt.time}
              onClick={() => {
                haptics.light();
                setScrubIndex(idx);
              }}
              className="cursor-pointer"
              style={{
                color: idx === scrubIndex ? theme.accentPrimary : theme.textMuted,
                fontWeight: idx === scrubIndex ? 700 : 400,
              }}
            >
              {pt.time}
            </span>
          ))}
        </div>
      </div>

      {/* 7. RECENT TRANSACTIONS ACTIVITY FEED */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
        <div className="d-flex align-items-center justify-content-between px-1">
          <span className="text-xs font-semibold" style={{ color: theme.textSecondary }}>
            Recent Activities
          </span>
          <button
            type="button"
            onClick={() => {
              haptics.light();
              onOpenQuickAdd();
            }}
            className="text-[11px] font-semibold bg-transparent border-0 cursor-pointer p-0"
            style={{ color: theme.accentPrimary }}
          >
            + New Entry
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
          {recentExpenses && recentExpenses.length > 0 ? (
            recentExpenses.slice(0, 6).map((item) => {
              const avatarText = item.categoryIcon || (item.categoryName ? item.categoryName.slice(0, 2).toUpperCase() : 'EX');
              return (
                <div
                  key={item.id}
                  onClick={() => {
                    haptics.light();
                    onEditExpense(item);
                  }}
                  className="rounded-2xl d-flex align-items-center justify-content-between border cursor-pointer transition active:scale-[0.98]"
                  style={{
                    backgroundColor: theme.surfaceCard,
                    borderColor: theme.borderHairline,
                    padding: '12px 14px',
                  }}
                >
                  <div className="d-flex align-items-center gap-3 min-w-0">
                    <div
                      className="w-9 h-9 rounded-full d-flex align-items-center justify-content-center text-xs font-bold shrink-0"
                      style={{
                        backgroundColor: theme.accentSoft,
                        color: theme.accentPrimary,
                      }}
                    >
                      {avatarText}
                    </div>
                    <div className="truncate">
                      <div className="d-flex align-items-center gap-1.5">
                        <span className="text-xs font-semibold truncate" style={{ color: theme.textPrimary }}>
                          {item.description || item.categoryName}
                        </span>
                        {isDebtRepaymentExpense(item) && (
                          <span
                            className="px-1.5 py-0 rounded text-[9px] font-bold shrink-0"
                            style={{
                              backgroundColor: 'rgba(139, 92, 246, 0.25)',
                              color: '#DDD6FE',
                              border: '1px solid rgba(139, 92, 246, 0.4)'
                            }}
                          >
                            🏦 Debt
                          </span>
                        )}
                        {item.bankName && (
                          <span
                            className="px-1.5 py-0 rounded text-[9px] font-bold uppercase shrink-0"
                            style={{
                              backgroundColor: item.bankName.toLowerCase().includes('hdfc')
                                ? 'rgba(30, 64, 175, 0.25)'
                                : item.bankName.toLowerCase().includes('canara')
                                ? 'rgba(14, 165, 233, 0.25)'
                                : 'rgba(16, 185, 129, 0.25)',
                              color: item.bankName.toLowerCase().includes('hdfc')
                                ? '#93c5fd'
                                : item.bankName.toLowerCase().includes('canara')
                                ? '#7dd3fc'
                                : '#6ee7b7',
                              border: '1px solid rgba(255, 255, 255, 0.08)'
                            }}
                          >
                            {item.bankName.split(' ')[0]}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] truncate" style={{ color: theme.textMuted }}>
                        {item.categoryName} • {item.paymentMethodName || 'UPI'}
                      </div>
                    </div>
                  </div>

                  <div className="d-flex align-items-center gap-2 shrink-0 ml-2">
                    <span
                      className="text-xs font-bold"
                      style={{
                        color: theme.statusDanger,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      -{formatAmount(item.amount)}
                    </span>
                    <button
                      type="button"
                      aria-label="Delete transaction"
                      title="Delete transaction"
                      onClick={(e) => {
                        e.stopPropagation();
                        haptics.light();
                        onDeleteExpense(item.id);
                      }}
                      className="border-0 rounded-lg d-flex align-items-center justify-content-center cursor-pointer transition active:scale-90"
                      style={{
                        width: '28px',
                        height: '28px',
                        backgroundColor: 'rgba(244, 63, 94, 0.14)',
                        color: '#FB7185'
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div
              className="p-6 rounded-2xl border text-center text-xs"
              style={{
                backgroundColor: theme.surfaceCard,
                borderColor: theme.borderHairline,
                color: theme.textMuted,
              }}
            >
              No transactions recorded yet. Tap '+ New Entry' to log your first spend!
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
