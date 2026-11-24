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
  Sparkles
} from 'lucide-react';
import { formatINR, formatDateIndian, User, TargetMetrics, BankAccount, Expense } from '@expense-tracker/shared';
import { SemanticTheme } from '../../theme/tokens';

interface Props {
  user: User;
  metrics: TargetMetrics;
  bankAccounts: BankAccount[];
  recentExpenses: Expense[];
  theme: SemanticTheme;
  themeMode: 'light' | 'dark' | 'system';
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
  theme,
  themeMode,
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
  // 1. Calculate Financial Core Figures
  const totalLiquid = (bankAccounts || []).reduce((sum, a) => sum + Number(a.currentBalance || 0), 0);
  const spentToday = metrics?.spentToday || 0;
  const dailyTarget = metrics?.dailyTarget || 700;
  const spentThisMonth = metrics?.spentThisMonth || 0;
  const safeVariablePool = metrics?.safeVariablePool || metrics?.monthlyIncome || 1;
  const budgetProgress = Math.min(100, Math.max(0, Math.round((spentThisMonth / (safeVariablePool || 1)) * 100)));
  const daysToSalary = metrics?.salaryCycle?.remainingDaysToSalary || metrics?.remainingDaysInMonth || 9;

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
    <div className="space-y-3 pb-24">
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

      {/* Header Row: Greeting & Zero-Runtime Theme Toggle */}
      <div className="flex items-center justify-between pt-1">
        <div>
          <p className="text-xs font-medium mb-0" style={{ color: theme.textSecondary }}>
            Welcome back,
          </p>
          <h2 className="text-xl font-bold tracking-tight mb-0" style={{ color: theme.textPrimary }}>
            {user?.name || 'FinTracker'}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {/* Refresh / Sync Button */}
          <button
            type="button"
            onClick={onRefresh}
            className="w-9 h-9 rounded-full flex items-center justify-center border cursor-pointer transition active:scale-95"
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
            onClick={onToggleTheme}
            className="w-9 h-9 rounded-full flex items-center justify-center border cursor-pointer transition active:scale-95"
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
            onClick={onOpenProfile}
            className="relative w-9 h-9 rounded-full flex items-center justify-center border cursor-pointer transition active:scale-95"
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

      {/* 2-Column Bento Metric Cards */}
      <div className="grid grid-cols-2 gap-3">
        {/* Card 1: Sprint Goal / Budget Progress */}
        <div
          onClick={onOpenBudgetConfig}
          className="p-3.5 rounded-2xl cursor-pointer select-none border transition-all active:scale-[0.98]"
          style={{
            backgroundColor: theme.surfaceCard,
            borderColor: theme.borderHairline,
            boxShadow: theme.cardShadow,
          }}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium" style={{ color: theme.textSecondary }}>
              Sprint Goal
            </span>
            <ChevronRight size={14} style={{ color: theme.textMuted }} />
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative w-11 h-11 flex items-center justify-center shrink-0">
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
                className="absolute text-[10px] font-bold"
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

        {/* Card 2: Net Balance */}
        <div
          onClick={() => onOpenBankAction('history')}
          className="p-3.5 rounded-2xl cursor-pointer select-none border transition-all active:scale-[0.98]"
          style={{
            backgroundColor: theme.surfaceCard,
            borderColor: theme.borderHairline,
            boxShadow: theme.cardShadow,
          }}
        >
          <div className="flex items-center justify-between mb-2">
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

          <div className="text-[11px] mt-1 flex items-center gap-1" style={{ color: theme.textMuted }}>
            <span
              className="inline-block w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: theme.statusSuccess }}
            />
            <span className="truncate">tabular-nums active</span>
          </div>
        </div>
      </div>

      {/* Interactive Activity Chart Bento Card */}
      <div
        className="p-4 rounded-2xl border transition-all"
        style={{
          backgroundColor: theme.surfaceCard,
          borderColor: theme.borderHairline,
          boxShadow: theme.cardShadow,
        }}
      >
        <div className="flex items-center justify-between mb-3">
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
            className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
            style={{
              backgroundColor: theme.accentSoft,
              color: theme.accentPrimary,
            }}
          >
            Tap points
          </span>
        </div>

        {/* SVG Area Curve with Interactive Scrub Nodes */}
        <div className="relative h-24 w-full">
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
                  onClick={() => setScrubIndex(idx)}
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

        <div className="flex justify-between text-[10px] mt-1 px-1" style={{ color: theme.textMuted }}>
          {chartPoints.map((pt, idx) => (
            <span
              key={pt.time}
              onClick={() => setScrubIndex(idx)}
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

      {/* 4 Quick Action Buttons */}
      <div className="grid grid-cols-4 gap-2.5">
        {[
          {
            label: 'Send',
            icon: Send,
            color: '#3B82F6',
            action: () => onOpenBankAction('transfer'),
          },
          {
            label: 'Scan',
            icon: QrCode,
            color: '#8B5CF6',
            action: onOpenSplitBill,
          },
          {
            label: 'Add',
            icon: Plus,
            color: '#10B981',
            action: onOpenQuickAdd,
          },
          {
            label: 'Filter',
            icon: SlidersHorizontal,
            color: '#F59E0B',
            action: onNavigateToLedger,
          },
        ].map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.label}
              type="button"
              onClick={action.action}
              className="flex flex-col items-center gap-1.5 py-2.5 rounded-2xl border cursor-pointer transition active:scale-95"
              style={{
                backgroundColor: theme.surfaceCard,
                borderColor: theme.borderHairline,
              }}
            >
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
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

      {/* SmartList / FlashList Activity Feed */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-xs font-semibold" style={{ color: theme.textSecondary }}>
            Recent Activities (FlashList)
          </span>
          <button
            type="button"
            onClick={onOpenQuickAdd}
            className="text-[11px] font-semibold bg-transparent border-0 cursor-pointer p-0"
            style={{ color: theme.accentPrimary }}
          >
            + New Entry
          </button>
        </div>

        <div className="space-y-2">
          {recentExpenses && recentExpenses.length > 0 ? (
            recentExpenses.slice(0, 6).map((item) => {
              const avatarText = item.categoryIcon || (item.categoryName ? item.categoryName.slice(0, 2).toUpperCase() : 'EX');
              return (
                <div
                  key={item.id}
                  onClick={() => onEditExpense(item)}
                  className="p-3 rounded-2xl flex items-center justify-between border cursor-pointer transition active:scale-[0.98]"
                  style={{
                    backgroundColor: theme.surfaceCard,
                    borderColor: theme.borderHairline,
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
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
