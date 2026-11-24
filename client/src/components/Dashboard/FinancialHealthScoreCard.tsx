import React, { useState } from 'react';
import { TargetMetrics, BankAccount, formatINR, Loan } from '@expense-tracker/shared';
import {
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Sparkles,
  TrendingUp,
  AlertCircle,
  HeartPulse,
  Compass,
  ArrowRight
} from 'lucide-react';
import { SemanticTheme } from '../../theme/tokens';
import { haptics } from '../../utils/haptics';

interface Props {
  metrics: TargetMetrics;
  loans?: Loan[];
  bankAccounts?: BankAccount[];
  theme: SemanticTheme;
  isPrivacyMode?: boolean;
}

export const FinancialHealthScoreCard: React.FC<Props> = ({
  metrics,
  loans = [],
  bankAccounts = [],
  theme,
  isPrivacyMode = false,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  // Helper formatting for privacy mode
  const formatAmount = (val: number | string) => (isPrivacyMode ? '₹••••••' : formatINR(val));

  // 1. Daily Budget Adherence (30 pts max)
  const spentToday = Number(metrics.spentToday || 0);
  const dailyTarget = Number(metrics.dailyTarget || 1);
  const todayAdherence =
    spentToday <= dailyTarget
      ? 30
      : Math.max(10, Math.round(30 - ((spentToday - dailyTarget) / dailyTarget) * 20));

  // 2. Savings Rate Buffer (25 pts max)
  const income = Number(metrics.monthlyIncome || 75000);
  const targetSavings = Number(metrics.targetSavings || 20000);
  const savingsRate = income > 0 ? (targetSavings / income) * 100 : 0;
  let savingsScore = 0;
  if (savingsRate >= 25) savingsScore = 25;
  else if (savingsRate >= 20) savingsScore = 22;
  else if (savingsRate >= 15) savingsScore = 18;
  else if (savingsRate >= 10) savingsScore = 14;
  else savingsScore = 10;

  // 3. Debt-to-Income / EMI Burden (25 pts max)
  const totalEmi = Number(metrics.fixedMonthlyCommitments || 0);
  const dtiRatio = income > 0 ? (totalEmi / income) * 100 : 0;
  let dtiScore = 0;
  if (dtiRatio <= 30) dtiScore = 25;
  else if (dtiRatio <= 40) dtiScore = 22;
  else if (dtiRatio <= 50) dtiScore = 16;
  else dtiScore = 10;

  // 4. Runway Buffer (20 pts max)
  const totalBalance = (bankAccounts || []).reduce((sum, b) => sum + Number(b.currentBalance || 0), 0);
  const daysLeft = Math.max(1, metrics.salaryCycle?.remainingDaysToSalary || metrics.remainingDaysInMonth || 9);
  const dailyRunwayBuffer = totalBalance / daysLeft;
  let runwayScore = 0;
  if (dailyRunwayBuffer >= dailyTarget) runwayScore = 20;
  else if (dailyRunwayBuffer >= dailyTarget * 0.7) runwayScore = 16;
  else if (dailyRunwayBuffer >= dailyTarget * 0.4) runwayScore = 12;
  else runwayScore = 8;

  const totalScore = Math.min(100, Math.max(0, todayAdherence + savingsScore + dtiScore + runwayScore));

  // Predictive End-of-Month Runway Forecast
  const spentThisMonth = Number(metrics.spentThisMonth || 0);
  const currentDay = new Date().getDate();
  const avgDailyBurn = currentDay > 0 ? spentThisMonth / currentDay : spentToday;
  const daysInMonth = 30;
  const projectedTotalSpend = Math.round(avgDailyBurn * daysInMonth);
  const projectedSavings = Math.max(0, income - projectedTotalSpend - totalEmi);

  let grade = 'A+';
  let gradeColor = theme.statusSuccess;
  let summaryText = 'Outstanding discipline! Balanced burn rate & healthy savings runway.';

  if (totalScore >= 88) {
    grade = 'A+ Prime';
    gradeColor = theme.statusSuccess;
    summaryText = 'Target savings secured with safe buffer pacing.';
  } else if (totalScore >= 75) {
    grade = 'A Solid';
    gradeColor = '#34D399';
    summaryText = 'Pacing remains comfortable within monthly budget.';
  } else if (totalScore >= 60) {
    grade = 'B Moderate';
    gradeColor = theme.statusWarning;
    summaryText = 'Moderate velocity. Maintain your discretionary buffer.';
  } else {
    grade = 'C Caution';
    gradeColor = theme.statusDanger;
    summaryText = 'High spend velocity relative to remaining days.';
  }

  return (
    <div
      className="rounded-3xl border transition-all"
      style={{
        backgroundColor: theme.surfaceCard,
        borderColor: theme.borderHairline,
        boxShadow: theme.cardShadow,
        padding: '16px 18px',
      }}
    >
      {/* Header Row */}
      <div
        className="d-flex align-items-center justify-content-between cursor-pointer select-none"
        onClick={() => {
          haptics.light();
          setIsExpanded(!isExpanded);
        }}
      >
        <div className="d-flex align-items-center gap-3">
          {/* Radial Circular Gauge */}
          <div className="position-relative w-12 h-12 d-flex align-items-center justify-content-center shrink-0">
            <svg className="w-12 h-12 -rotate-90" viewBox="0 0 40 40">
              <circle
                cx="20"
                cy="20"
                r="16"
                fill="none"
                stroke={theme.surfaceSubtle}
                strokeWidth="4"
              />
              <circle
                cx="20"
                cy="20"
                r="16"
                fill="none"
                stroke={gradeColor}
                strokeWidth="4"
                strokeDasharray={`${(totalScore / 100) * 100} 100`}
                strokeLinecap="round"
                className="transition-all duration-700"
              />
            </svg>
            <div className="position-absolute text-center">
              <div
                className="fw-bold fs-7 lh-1"
                style={{ fontVariantNumeric: 'tabular-nums', color: theme.textPrimary }}
              >
                {totalScore}
              </div>
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <div className="d-flex align-items-center gap-2">
              <span className="fs-7 fw-bold text-nowrap" style={{ color: theme.textPrimary }}>
                Financial Health
              </span>
              <span
                className="px-2 py-0.5 rounded-full fs-9 fw-bold flex-shrink-0"
                style={{
                  backgroundColor: `${gradeColor}20`,
                  color: gradeColor,
                  whiteSpace: 'nowrap',
                  lineHeight: '16px',
                }}
              >
                {grade}
              </span>
            </div>
            <div className="fs-9 mt-0.5" style={{ color: theme.textMuted, lineHeight: '15px' }}>
              {summaryText}
            </div>
          </div>
        </div>

        <div className="d-flex align-items-center gap-1" style={{ color: theme.textMuted }}>
          <span className="fs-9 fw-semibold d-none d-sm-inline">
            {isExpanded ? 'Hide' : 'Details'}
          </span>
          {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </div>
      </div>

      {/* Expandable Breakdown of 4 Pillars & Month-End Forecast */}
      {isExpanded && (
        <div className="pt-3 mt-3 border-top animate-fadeIn" style={{ borderColor: theme.borderHairline }}>
          {/* Month-End Predictive Runway Banner */}
          <div
            className="rounded-2xl p-2.5 mb-3 d-flex align-items-center gap-2.5 border"
            style={{
              backgroundColor: `${theme.accentPrimary}12`,
              borderColor: `${theme.accentPrimary}30`,
            }}
          >
            <Compass size={18} className="shrink-0" style={{ color: theme.accentPrimary }} />
            <div className="fs-8" style={{ color: theme.textSecondary }}>
              At your current burn rate (~{formatAmount(Math.round(avgDailyBurn))}/day), you are projected to save{' '}
              <strong style={{ color: theme.accentPrimary }}>{formatAmount(projectedSavings)}</strong> by payday!
            </div>
          </div>

          {/* 4 Pillars Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
            {/* 1. Daily Pacing Adherence */}
            <div
              className="p-2.5 rounded-2xl border"
              style={{ backgroundColor: theme.surfaceSubtle, borderColor: theme.borderHairline }}
            >
              <div className="d-flex align-items-center justify-content-between mb-1">
                <span className="fs-9 fw-semibold text-truncate" style={{ color: theme.textMuted }}>
                  Daily Pacing
                </span>
                <span className="fs-9 fw-bold" style={{ color: theme.textPrimary }}>
                  {todayAdherence}/30
                </span>
              </div>
              <div className="w-100 rounded-pill overflow-hidden" style={{ height: '5px', backgroundColor: theme.surfaceCard }}>
                <div
                  className="h-100 rounded-pill"
                  style={{ width: `${(todayAdherence / 30) * 100}%`, backgroundColor: theme.statusSuccess }}
                />
              </div>
            </div>

            {/* 2. Target Savings Buffer */}
            <div
              className="p-2.5 rounded-2xl border"
              style={{ backgroundColor: theme.surfaceSubtle, borderColor: theme.borderHairline }}
            >
              <div className="d-flex align-items-center justify-content-between mb-1 gap-2">
                <span className="fs-9 fw-semibold text-truncate" style={{ color: theme.textMuted }}>
                  Savings Buffer
                </span>
                <span className="fs-9 fw-bold flex-shrink-0" style={{ color: theme.textPrimary }}>
                  {savingsScore}/25
                </span>
              </div>
              <div className="w-100 rounded-pill overflow-hidden" style={{ height: '5px', backgroundColor: theme.surfaceCard }}>
                <div
                  className="h-100 rounded-pill"
                  style={{ width: `${(savingsScore / 25) * 100}%`, backgroundColor: '#38BDF8' }}
                />
              </div>
            </div>

            {/* 3. Debt & EMI Ratio */}
            <div
              className="p-2.5 rounded-2xl border"
              style={{ backgroundColor: theme.surfaceSubtle, borderColor: theme.borderHairline }}
            >
              <div className="d-flex align-items-center justify-content-between mb-1">
                <span className="fs-9 fw-semibold text-truncate" style={{ color: theme.textMuted }}>
                  Debt/EMI Health
                </span>
                <span className="fs-9 fw-bold" style={{ color: theme.textPrimary }}>
                  {dtiScore}/25
                </span>
              </div>
              <div className="w-100 rounded-pill overflow-hidden" style={{ height: '5px', backgroundColor: theme.surfaceCard }}>
                <div
                  className="h-100 rounded-pill"
                  style={{ width: `${(dtiScore / 25) * 100}%`, backgroundColor: '#818CF8' }}
                />
              </div>
            </div>

            {/* 4. Liquid Runway Buffer */}
            <div
              className="p-2.5 rounded-2xl border"
              style={{ backgroundColor: theme.surfaceSubtle, borderColor: theme.borderHairline }}
            >
              <div className="d-flex align-items-center justify-content-between mb-1">
                <span className="fs-9 fw-semibold text-truncate" style={{ color: theme.textMuted }}>
                  Runway Cover
                </span>
                <span className="fs-9 fw-bold" style={{ color: theme.textPrimary }}>
                  {runwayScore}/20
                </span>
              </div>
              <div className="w-100 rounded-pill overflow-hidden" style={{ height: '5px', backgroundColor: theme.surfaceCard }}>
                <div
                  className="h-100 rounded-pill"
                  style={{ width: `${(runwayScore / 20) * 100}%`, backgroundColor: '#F59E0B' }}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
