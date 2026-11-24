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
  ArrowRight
} from 'lucide-react';
import { formatINR, formatDateIndian, User, TargetMetrics, BankAccount, Expense } from '@expense-tracker/shared';
import { SemanticTheme } from '../../theme/tokens';
import { haptics } from '../../utils/haptics';
import { AppBrandingConfig } from '../../services/brandingService';

interface Props {
  user: User;
  metrics: TargetMetrics;
  bankAccounts: BankAccount[];
  recentExpenses: Expense[];
  categoryDistribution?: any[];
  theme: SemanticTheme;
  themeMode: 'light' | 'dark' | 'system';
  branding?: AppBrandingConfig;
  onToggleTheme: () => void;
  onOpenQuickAdd: () => void;
  onOpenProfile: () => void;
  onOpenBudgetConfig: () => void;
  onOpenBankAction: (tab?: 'transfer' | 'credit' | 'reconcile' | 'history' | 'add', bankId?: number) => void;
  onOpenSplitBill: () => void;
  onNavigateToLedger: () => void;
  onEditExpense: (exp: Expense) => void;
  onDeleteExpense: (id: number) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  toastMessage?: string | null;
}

export const BentoDashboardView: React.FC<Props> = ({
  user,
  metrics,
  bankAccounts,
  recentExpenses,
  categoryDistribution = [],
  theme,
  themeMode,
  branding,
  onToggleTheme,
  onOpenQuickAdd,
  onOpenProfile,
  onOpenBudgetConfig,
  onOpenBankAction,
  onOpenSplitBill,
  onNavigateToLedger,
  onEditExpense,
  onRefresh,
  isRefreshing,
  toastMessage
}) => {
  // 1. Core Financial Calculations
  const totalLiquid = (bankAccounts || []).reduce((sum, a) => sum + Number(a.currentBalance || 0), 0);
  const spentToday = Number(metrics?.spentToday || 0);
  const dailyTarget = Number(metrics?.dailyTarget || 700);
  const spentThisMonth = Number(metrics?.spentThisMonth || 0);
  const safeVariablePool = Number(metrics?.safeVariablePool || metrics?.monthlyIncome || 1);
  const budgetProgress = Math.min(100, Math.max(0, Math.round((spentThisMonth / (safeVariablePool || 1)) * 100)));
  const daysToSalary = metrics?.salaryCycle?.remainingDaysToSalary || metrics?.remainingDaysInMonth || 9;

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
        text: `Comfortably under cap! ₹${dailyRemaining.toLocaleString('en-IN')} safe buffer remaining for today.`,
        badge: '✨ Excellent Control',
        color: theme.statusSuccess,
      };
    }
    if (spentToday <= dailyTarget * 0.85) {
      return {
        text: `Steady pacing. ₹${dailyRemaining.toLocaleString('en-IN')} remaining before hitting today's limit.`,
        badge: '🎯 On Track',
        color: theme.accentPrimary,
      };
    }
    if (spentToday <= dailyTarget) {
      return {
        text: `Approaching daily limit! Only ₹${dailyRemaining.toLocaleString('en-IN')} left to stay within budget.`,
        badge: '⚠️ Caution Zone',
        color: theme.statusWarning,
      };
    }
    return {
      text: `Daily target breached by ₹${(spentToday - dailyTarget).toLocaleString('en-IN')}. Compensate tomorrow!`,
      badge: '🚨 Over Target',
      color: theme.statusDanger,
    };
  };

  const vibe = getMotivationalVibe();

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
      {toastMessage && (
        <div
          className="p-3 rounded-2xl flex items-center gap-2.5 shadow-lg border animate-bounce"
          style={{
            backgroundColor: theme.surfaceCard,
            borderColor: theme.statusSuccess,
          }}
        >
          <CheckCircle2 size={16} className="shrink-0" style={{ color: theme.statusSuccess }} />
          <span className="text-xs font-semibold truncate" style={{ color: theme.textPrimary }}>
            {toastMessage}
          </span>
        </div>
      )}

      {/* Header Row: Dynamic App Branding, Greeting & Actions */}
      <div className="d-flex align-items-center justify-content-between pt-1">
        <div className="d-flex align-items-center gap-2.5 min-w-0">
          <div
            className="rounded-2xl d-flex align-items-center justify-content-center text-white fw-bold shadow-sm flex-shrink-0"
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
            <p className="text-xs font-medium mb-0 text-truncate" style={{ color: theme.textSecondary }}>
              {branding?.name || 'FinTracker'} • {user?.name ? user.name.split(' ')[0] : 'Personal'}
            </p>
            <h2 className="text-xl font-bold tracking-tight mb-0 text-truncate" style={{ color: theme.textPrimary }}>
              Financial Overview
            </h2>
          </div>
        </div>

        <div className="d-flex align-items-center gap-2 flex-shrink-0">
          {/* Refresh / Sync Button */}
          <button
            type="button"
            onClick={() => {
              haptics.light();
              onRefresh();
            }}
            className="w-9 h-9 rounded-full d-flex align-items-center justify-content-center border cursor-pointer transition active:scale-90"
            style={{
              backgroundColor: theme.surfaceCard,
              borderColor: theme.borderHairline,
              color: theme.textSecondary,
            }}
            title="Refresh Ledger"
          >
            <RefreshCw size={15} className={isRefreshing ? 'animate-spin text-indigo-400' : ''} />
          </button>

          {/* Theme Toggle Button */}
          <button
            type="button"
            onClick={() => {
              haptics.light();
              onToggleTheme();
            }}
            className="w-9 h-9 rounded-full d-flex align-items-center justify-content-center border cursor-pointer transition active:scale-90"
            style={{
              backgroundColor: theme.surfaceCard,
              borderColor: theme.borderHairline,
            }}
            title={`Active Theme: ${themeMode}`}
          >
            {themeMode === 'dark' ? (
              <Sun size={15} className="text-amber-400" />
            ) : (
              <Moon size={15} className="text-indigo-600" />
            )}
          </button>

          {/* Profile & Notifications */}
          <button
            type="button"
            onClick={() => {
              haptics.light();
              onOpenProfile();
            }}
            className="relative w-9 h-9 rounded-full d-flex align-items-center justify-content-center border cursor-pointer transition active:scale-90"
            style={{
              backgroundColor: theme.surfaceCard,
              borderColor: theme.borderHairline,
              color: theme.textPrimary,
            }}
            title="Profile & Settings"
          >
            <Bell size={15} />
            <span
              className="absolute top-2 right-2.5 w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: theme.statusDanger }}
            />
          </button>
        </div>
      </div>

      {/* 1. DAILY SPENT VS TARGET HERO BENTO CARD (Feature #5) */}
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
          gap: '12px',
          padding: '18px 16px',
        }}
      >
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
                Daily Spent vs Target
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
            <span>7d Streak</span>
          </div>
        </div>

        {/* Amount & Percentage Hero Grid */}
        <div className="d-flex align-items-baseline justify-content-between my-0.5">
          <div>
            <div
              className="text-2xl font-bold tracking-tight"
              style={{ fontVariantNumeric: 'tabular-nums', color: theme.textPrimary }}
            >
              {formatINR(spentToday)}
            </div>
            <div className="text-[11px] font-medium mt-0.5" style={{ color: theme.textMuted }}>
              of <strong style={{ color: theme.textSecondary }}>{formatINR(dailyTarget)}</strong> daily ceiling
            </div>
          </div>

          <div className="text-right">
            <div
              className="text-lg font-bold"
              style={{
                fontVariantNumeric: 'tabular-nums',
                color: dailyPercentage > 100 ? theme.statusDanger : vibe.color,
              }}
            >
              {dailyPercentage}%
            </div>
            <div className="text-[11px] font-medium" style={{ color: theme.textMuted }}>
              {dailyRemaining > 0 ? `₹${dailyRemaining.toLocaleString('en-IN')} left` : 'Cap exceeded'}
            </div>
          </div>
        </div>

        {/* Dynamic Multi-Color Progress Bar */}
        <div
          className="w-full rounded-full overflow-hidden"
          style={{ height: '8px', backgroundColor: theme.surfaceSubtle }}
        >
          <div
            className="h-full rounded-full transition-all duration-500 ease-out"
            style={{
              width: `${Math.min(100, Math.max(4, dailyPercentage))}%`,
              backgroundColor: dailyPercentage > 100 ? theme.statusDanger : vibe.color,
            }}
          />
        </div>

        {/* Motivational Banner */}
        <div
          className="rounded-2xl d-flex align-items-center gap-2"
          style={{
            backgroundColor: theme.surfaceSubtle,
            border: `1px solid ${theme.borderHairline}`,
            padding: '10px 12px',
          }}
        >
          <Sparkles size={14} className="shrink-0 text-amber-400" />
          <span className="text-[11px] font-medium leading-tight truncate" style={{ color: theme.textSecondary }}>
            {vibe.text}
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
            padding: '14px 16px',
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
            padding: '14px 16px',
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
            {formatINR(totalLiquid)}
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

      {/* 3. BANK-WISE DETAILS & FLUID AMOUNT BIFURCATION (Feature #6) */}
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
              <Landmark size={14} />
            </div>
            <div>
              <span className="text-xs font-bold d-block" style={{ color: theme.textPrimary }}>
                Liquid Accounts &amp; Fluid Bifurcation
              </span>
              <span className="text-[10px]" style={{ color: theme.textMuted }}>
                {formatINR(totalLiquid)} distributed across {(bankAccounts || []).length} accounts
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

        {/* Bank Cards Deck */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
          {bankAccounts && bankAccounts.length > 0 ? (
            bankAccounts.map((bank) => {
              const balance = Number(bank.currentBalance || 0);
              const percentage = totalLiquid > 0 ? Math.round((balance / totalLiquid) * 100) : 0;
              return (
                <div
                  key={bank.id}
                  className="rounded-2xl border transition-all"
                  style={{
                    backgroundColor: theme.surfaceSubtle,
                    borderColor: theme.borderHairline,
                    padding: '12px 14px',
                  }}
                >
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <div className="d-flex align-items-center gap-2.5 min-w-0">
                      <div
                        className="w-8 h-8 rounded-xl d-flex align-items-center justify-content-center shrink-0"
                        style={{
                          backgroundColor: `${theme.accentPrimary}18`,
                          color: theme.accentPrimary,
                        }}
                      >
                        <Wallet size={15} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate" style={{ color: theme.textPrimary }}>
                          {bank.bankName}
                        </div>
                        <div className="text-[10px] truncate" style={{ color: theme.textMuted }}>
                          {bank.accountType || 'Savings'} • {bank.accountNumberMasked || 'Active'}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className="text-xs font-bold"
                        style={{ fontVariantNumeric: 'tabular-nums', color: theme.textPrimary }}
                      >
                        {formatINR(balance)}
                      </div>
                      <div className="text-[10px] font-semibold" style={{ color: theme.accentPrimary }}>
                        {percentage}% of pool
                      </div>
                    </div>
                  </div>

                  {/* 1-Tap Quick Action Bar for This Bank */}
                  <div className="d-flex align-items-center gap-2 pt-1.5 border-t" style={{ borderColor: theme.borderHairline }}>
                    <button
                      type="button"
                      onClick={() => {
                        haptics.light();
                        onOpenBankAction('transfer', bank.id);
                      }}
                      className="btn btn-sm flex-1 py-1 px-2 rounded-xl text-[10px] fw-semibold border transition active:scale-95"
                      style={{
                        backgroundColor: theme.surfaceCard,
                        borderColor: theme.borderHairline,
                        color: theme.textSecondary,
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
                      className="btn btn-sm flex-1 py-1 px-2 rounded-xl text-[10px] fw-semibold border transition active:scale-95"
                      style={{
                        backgroundColor: theme.surfaceCard,
                        borderColor: theme.borderHairline,
                        color: theme.statusSuccess,
                      }}
                    >
                      + Add / Credit
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div
              className="p-4 rounded-2xl text-center text-xs"
              style={{
                backgroundColor: theme.surfaceSubtle,
                color: theme.textMuted,
              }}
            >
              No bank accounts linked yet. Tap '+ Add Bank' to bifurcate liquid funds.
            </div>
          )}
        </div>
      </div>

      {/* 4. DETAILS TRACKING: CATEGORY OUTFLOW PACING (Feature #7) */}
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
                  Detailed tracking across spending streams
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

          {/* Category Distribution Rows */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%' }}>
            {categoryDistribution.slice(0, 4).map((cat: any) => {
              const catAmount = Number(cat.totalAmount || cat.amount || 0);
              const catPct = Number(cat.percentage || 0);
              const catColor = cat.color || theme.accentPrimary;

              return (
                <div key={cat.categoryId || cat.name} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div className="d-flex align-items-center justify-content-between text-xs">
                    <span className="font-semibold truncate" style={{ color: theme.textPrimary }}>
                      {cat.categoryName || cat.name}
                    </span>
                    <div className="text-right shrink-0">
                      <span className="font-bold mr-2" style={{ fontVariantNumeric: 'tabular-nums', color: theme.textPrimary }}>
                        {formatINR(catAmount)}
                      </span>
                      <span className="text-[10px] font-semibold" style={{ color: theme.textMuted }}>
                        {catPct}%
                      </span>
                    </div>
                  </div>

                  <div className="w-full rounded-full overflow-hidden" style={{ height: '6px', backgroundColor: theme.surfaceSubtle }}>
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.max(3, catPct))}%`,
                        backgroundColor: catColor,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. INTERACTIVE ACTIVITY VELOCITY CHART */}
      <div
        className="rounded-3xl border transition-all"
        style={{
          backgroundColor: theme.surfaceCard,
          borderColor: theme.borderHairline,
          boxShadow: theme.cardShadow,
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          padding: '18px 16px',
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
              {formatINR(chartPoints[scrubIndex].value)}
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

      {/* 6. QUICK ACTION ROW */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          gap: '10px',
          width: '100%',
        }}
      >
        {[
          {
            label: 'Send',
            icon: Send,
            color: '#3B82F6',
            action: () => {
              haptics.light();
              onOpenBankAction('transfer');
            },
          },
          {
            label: 'Scan QR',
            icon: QrCode,
            color: '#8B5CF6',
            action: () => {
              haptics.light();
              onOpenSplitBill();
            },
          },
          {
            label: 'Add',
            icon: Plus,
            color: '#10B981',
            action: () => {
              haptics.medium();
              onOpenQuickAdd();
            },
          },
          {
            label: 'Ledger',
            icon: SlidersHorizontal,
            color: '#F59E0B',
            action: () => {
              haptics.light();
              onNavigateToLedger();
            },
          },
        ].map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.label}
              type="button"
              onClick={action.action}
              className="d-flex flex-column align-items-center gap-1.5 rounded-2xl border cursor-pointer transition active:scale-90"
              style={{
                backgroundColor: theme.surfaceCard,
                borderColor: theme.borderHairline,
                padding: '12px 6px',
              }}
            >
              <div
                className="w-9 h-9 rounded-xl d-flex align-items-center justify-content-center shrink-0"
                style={{ backgroundColor: `${action.color}18`, color: action.color }}
              >
                <Icon size={16} />
              </div>
              <span className="text-[11px] font-medium" style={{ color: theme.textSecondary }}>
                {action.label}
              </span>
            </button>
          );
        })}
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
                      <div className="text-xs font-semibold truncate" style={{ color: theme.textPrimary }}>
                        {item.description || item.categoryName}
                      </div>
                      <div className="text-[11px] truncate" style={{ color: theme.textMuted }}>
                        {item.categoryName} • {item.paymentMethodName || 'UPI'}
                        {item.bankName ? ` • ${item.bankName}` : ''}
                      </div>
                    </div>
                  </div>

                  <span
                    className="text-xs font-bold shrink-0 ml-2"
                    style={{
                      color: theme.statusDanger,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    -{formatINR(item.amount)}
                  </span>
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
