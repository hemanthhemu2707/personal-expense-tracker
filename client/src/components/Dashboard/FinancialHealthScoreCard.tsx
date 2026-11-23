import React, { useState } from 'react';
import { DashboardPayload, formatINR } from '@expense-tracker/shared';
import { ShieldCheck, ChevronDown, ChevronUp, Sparkles, TrendingUp, AlertCircle, HeartPulse } from 'lucide-react';
import { haptics } from '../../utils/haptics';

interface Props {
  metrics: DashboardPayload['metrics'];
  loans?: DashboardPayload['loans'];
  bankAccounts?: DashboardPayload['bankAccounts'];
}

export const FinancialHealthScoreCard: React.FC<Props> = ({
  metrics,
  loans = [],
  bankAccounts = []
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  // 1. Budget Adherence (30 pts max)
  const spentToday = Number(metrics.spentToday || 0);
  const dailyTarget = Number(metrics.dailyTarget || 1);
  const todayAdherence = spentToday <= dailyTarget
    ? 30
    : Math.max(10, Math.round(30 - ((spentToday - dailyTarget) / dailyTarget) * 20));

  // 2. Savings Rate (25 pts max)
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
  const totalEmi = Number(metrics.fixedMonthlyCommitments || 26775);
  const dtiRatio = income > 0 ? (totalEmi / income) * 100 : 0;
  let dtiScore = 0;
  if (dtiRatio <= 30) dtiScore = 25;
  else if (dtiRatio <= 40) dtiScore = 22;
  else if (dtiRatio <= 50) dtiScore = 16;
  else dtiScore = 10;

  // 4. Runway Buffer (20 pts max)
  const totalBalance = (bankAccounts || []).reduce((sum, b) => sum + Number(b.currentBalance || 0), 0);
  const daysLeft = Math.max(1, metrics.salaryCycle?.remainingDaysToSalary || 1);
  const dailyRunwayBuffer = totalBalance / daysLeft;
  let runwayScore = 0;
  if (dailyRunwayBuffer >= dailyTarget) runwayScore = 20;
  else if (dailyRunwayBuffer >= dailyTarget * 0.7) runwayScore = 16;
  else if (dailyRunwayBuffer >= dailyTarget * 0.4) runwayScore = 12;
  else runwayScore = 8;

  const totalScore = Math.min(100, Math.max(0, todayAdherence + savingsScore + dtiScore + runwayScore));

  let grade = 'A+';
  let gradeColor = '#10b981';
  let gradeBadge = 'badge-soft-success';
  let summaryText = 'Outstanding financial discipline! Balanced runway & steady savings.';

  if (totalScore >= 90) {
    grade = 'A+';
    gradeColor = '#10b981';
    gradeBadge = 'badge-soft-success';
    summaryText = 'Flawless balance: Low risk, target savings locked, and safe runway buffer.';
  } else if (totalScore >= 80) {
    grade = 'A';
    gradeColor = '#34d399';
    gradeBadge = 'badge-soft-success';
    summaryText = 'Strong financial health. Solid savings habits with safe daily pacing.';
  } else if (totalScore >= 70) {
    grade = 'B+';
    gradeColor = '#38bdf8';
    gradeBadge = 'badge-soft-info';
    summaryText = 'Good pace! Keep discretionary spending disciplined to maintain healthy buffer.';
  } else if (totalScore >= 60) {
    grade = 'B';
    gradeColor = '#fbbf24';
    gradeBadge = 'badge-soft-warning';
    summaryText = 'Moderate burn rate. Watch small daily leakages to prevent buffer squeeze.';
  } else {
    grade = 'C';
    gradeColor = '#f87171';
    gradeBadge = 'badge-soft-danger';
    summaryText = 'Spending velocity high compared to remaining runway. Consider tighter daily caps.';
  }

  return (
    <div
      className="glass-card p-3 mb-3 rounded-4 animate-fadeIn"
      style={{
        background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.08) 0%, rgba(15, 23, 42, 0.85) 100%)',
        border: '1px solid rgba(16, 185, 129, 0.25)'
      }}
    >
      <div className="d-flex align-items-center justify-content-between gap-2">
        <div className="d-flex align-items-center gap-2.5">
          {/* Circular Score Badge */}
          <div
            className="rounded-circle d-flex flex-column align-items-center justify-content-center flex-shrink-0 shadow-sm"
            style={{
              width: '52px',
              height: '52px',
              background: `radial-gradient(circle, rgba(15,23,42,0.9) 60%, ${gradeColor}33 100%)`,
              border: `2px solid ${gradeColor}`
            }}
          >
            <span className="mono-font fw-bold fs-6 text-white" style={{ lineHeight: 1 }}>{totalScore}</span>
            <span className="fs-9 text-dim fw-bold" style={{ fontSize: '9px', color: gradeColor }}>/ 100</span>
          </div>

          <div>
            <div className="d-flex align-items-center gap-1.5 flex-wrap">
              <span className="text-white fw-bold fs-7 d-flex align-items-center gap-1">
                <HeartPulse size={14} className="text-emerald" /> Financial Health Score
              </span>
              <span className={`badge-soft ${gradeBadge} py-0 px-1.5 fs-8 fw-bold`}>
                Grade {grade}
              </span>
            </div>
            <span className="text-dim fs-8 d-block mt-0.5" style={{ fontSize: '11px' }}>
              {summaryText}
            </span>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-sm btn-link text-dim p-1 text-decoration-none flex-shrink-0"
          onClick={() => {
            setIsExpanded(!isExpanded);
            haptics.light();
          }}
          title={isExpanded ? 'Hide pillars' : 'View pillars'}
        >
          {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>

      {/* Expanded 4 Pillars Breakdown */}
      {isExpanded && (
        <div className="mt-3 pt-2.5 border-top border-white border-opacity-10 animate-fadeIn">
          <div className="row g-2">
            {/* 1. Daily Budget Discipline */}
            <div className="col-6 col-md-3">
              <div className="p-2 rounded-3" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <span className="text-dim fs-9 fw-semibold">Discipline</span>
                  <span className="mono-font fw-bold text-white fs-8">{todayAdherence}/30</span>
                </div>
                <div className="progress rounded-pill" style={{ height: '4px', background: 'rgba(255,255,255,0.1)' }}>
                  <div className="progress-bar bg-success rounded-pill" style={{ width: `${(todayAdherence / 30) * 100}%` }} />
                </div>
                <span className="text-dim fs-9 d-block mt-1" style={{ fontSize: '10px' }}>
                  {spentToday <= dailyTarget ? 'Under daily target' : 'Breached daily target'}
                </span>
              </div>
            </div>

            {/* 2. Target Savings */}
            <div className="col-6 col-md-3">
              <div className="p-2 rounded-3" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <span className="text-dim fs-9 fw-semibold">Savings Rate</span>
                  <span className="mono-font fw-bold text-white fs-8">{savingsScore}/25</span>
                </div>
                <div className="progress rounded-pill" style={{ height: '4px', background: 'rgba(255,255,255,0.1)' }}>
                  <div className="progress-bar bg-info rounded-pill" style={{ width: `${(savingsScore / 25) * 100}%` }} />
                </div>
                <span className="text-dim fs-9 d-block mt-1" style={{ fontSize: '10px' }}>
                  {savingsRate.toFixed(1)}% of ₹{formatINR(income)}
                </span>
              </div>
            </div>

            {/* 3. Debt Burden */}
            <div className="col-6 col-md-3">
              <div className="p-2 rounded-3" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <span className="text-dim fs-9 fw-semibold">EMI Burden</span>
                  <span className="mono-font fw-bold text-white fs-8">{dtiScore}/25</span>
                </div>
                <div className="progress rounded-pill" style={{ height: '4px', background: 'rgba(255,255,255,0.1)' }}>
                  <div className="progress-bar bg-warning rounded-pill" style={{ width: `${(dtiScore / 25) * 100}%` }} />
                </div>
                <span className="text-dim fs-9 d-block mt-1" style={{ fontSize: '10px' }}>
                  {dtiRatio.toFixed(1)}% DTI ({formatINR(totalEmi)}/mo)
                </span>
              </div>
            </div>

            {/* 4. Runway Buffer */}
            <div className="col-6 col-md-3">
              <div className="p-2 rounded-3" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <span className="text-dim fs-9 fw-semibold">Runway</span>
                  <span className="mono-font fw-bold text-white fs-8">{runwayScore}/20</span>
                </div>
                <div className="progress rounded-pill" style={{ height: '4px', background: 'rgba(255,255,255,0.1)' }}>
                  <div className="progress-bar bg-emerald rounded-pill" style={{ width: `${(runwayScore / 20) * 100}%` }} />
                </div>
                <span className="text-dim fs-9 d-block mt-1" style={{ fontSize: '10px' }}>
                  {formatINR(Math.round(dailyRunwayBuffer))}/day safe cap
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
