import React, { useEffect, useRef } from 'react';
import { TargetMetrics, formatINR } from '@expense-tracker/shared';
import confetti from 'canvas-confetti';
import { Sparkles, AlertTriangle, AlertOctagon, TrendingUp, ShieldCheck } from 'lucide-react';

interface Props {
  metrics: TargetMetrics;
}

export const EmotionalVibeBanner: React.FC<Props> = ({ metrics }) => {
  const vibe = metrics?.vibe || {
    level: 'UNDER_TARGET',
    title: '🎯 Disciplined & Crushing It!',
    subtitle: "You're under today's target!",
    icon: '🎉',
    badgeClass: 'bg-success text-white',
    bgGradient: 'linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(5, 150, 105, 0.25) 100%)',
    borderClass: 'border-success'
  };

  const dailyTarget = metrics?.dailyTarget || 0;
  const spentToday = metrics?.spentToday || 0;
  const remainingToday = metrics?.remainingToday ?? (dailyTarget - spentToday);
  const dailyBurnRatio = metrics?.dailyBurnRatio || 0;

  const confettiTriggeredRef = useRef(false);

  // Trigger celebration confetti once if user is under target and has logged an expense today
  useEffect(() => {
    if (
      !confettiTriggeredRef.current &&
      vibe.level === 'UNDER_TARGET' &&
      spentToday > 0 &&
      spentToday <= dailyTarget
    ) {
      confettiTriggeredRef.current = true;
      try {
        confetti({
          particleCount: 25,
          spread: 60,
          origin: { y: 0.15 }
        });
      } catch (e) {}
    }
  }, [vibe.level, spentToday, dailyTarget]);

  const getVibeStyles = () => {
    switch (vibe.level) {
      case 'BREACHED':
        return {
          bannerClass: 'vibe-breached border-danger',
          badgeClass: 'badge-soft-danger',
          titleColor: '#f87171',
          progressColor: '#ef4444',
          iconComponent: <AlertOctagon size={28} className="text-danger flex-shrink-0" />
        };
      case 'NEAR_LIMIT':
        return {
          bannerClass: 'vibe-near border-warning',
          badgeClass: 'badge-soft-warning',
          titleColor: '#fbbf24',
          progressColor: '#f59e0b',
          iconComponent: <AlertTriangle size={28} className="text-warning flex-shrink-0" />
        };
      case 'UNDER_TARGET':
      default:
        return {
          bannerClass: 'vibe-under border-success',
          badgeClass: 'badge-soft-success',
          titleColor: '#34d399',
          progressColor: '#10b981',
          iconComponent: <ShieldCheck size={28} className="text-success flex-shrink-0" />
        };
    }
  };

  const style = getVibeStyles();
  const burnPercent = Math.min(100, Math.round(dailyBurnRatio * 100));

  return (
    <div
      className={`vibe-banner glass-card ${style.bannerClass} mb-4`}
      style={{ background: vibe.bgGradient }}
    >
      <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-3">
        <div className="d-flex align-items-start gap-3">
          <div className="p-2 rounded-circle bg-dark bg-opacity-50 border border-white border-opacity-10">
            {style.iconComponent}
          </div>
          <div>
            <div className="d-flex align-items-center gap-2 mb-1 flex-wrap">
              <span className="fs-5 fw-bold" style={{ color: style.titleColor }}>
                {vibe.title}
              </span>
              <span className={`badge-soft ${style.badgeClass}`}>
                {vibe.icon} {vibe.level?.replace('_', ' ') || 'STATUS'}
              </span>
            </div>
            <p className="mb-0 text-light fw-medium fs-6" style={{ lineHeight: '1.45' }}>
              {vibe.subtitle}
            </p>
            <div className="d-flex align-items-center gap-2 mt-2 flex-wrap">
              <span className="badge-soft badge-soft-info fs-8 mono-font">
                Safe Runway: {formatINR(metrics.dailySalaryRunway || 0)}/day ({metrics.salaryCycle?.remainingDaysToSalary || 0}d to salary)
              </span>
              <span className="badge-soft badge-soft-primary fs-8 mono-font">
                Week Target: {formatINR(metrics.weeklyTargetFixed || metrics.weeklyTarget || 4900)} (Max Can Spend: {formatINR(metrics.maxCanSpendThisWeek ?? 0)})
              </span>
            </div>
          </div>
        </div>

        {/* Quick Target Burn Gauge */}
        <div
          className="p-3 rounded-4 bg-dark bg-opacity-60 border border-white border-opacity-10 flex-shrink-0 align-self-stretch align-self-md-auto"
          style={{ minWidth: '220px' }}
        >
          <div className="d-flex justify-content-between align-items-center mb-1">
            <span className="text-dim fs-7 text-uppercase fw-bold">Today's Allowance</span>
            <span className="mono-font fw-bold fs-7 text-light">
              {formatINR(spentToday)} / {formatINR(dailyTarget)}
            </span>
          </div>

          <div className="progress-modern mb-2">
            <div
              className="progress-bar-modern"
              style={{
                width: `${burnPercent}%`,
                backgroundColor: style.progressColor,
                height: '100%'
              }}
            />
          </div>

          <div className="d-flex justify-content-between align-items-center">
            <span className="fs-8 text-dim">
              {burnPercent}% used
            </span>
            <span
              className={`fs-8 fw-bold mono-font ${
                remainingToday >= 0 ? 'text-success' : 'text-danger'
              }`}
            >
              {remainingToday >= 0
                ? `${formatINR(remainingToday)} left`
                : `${formatINR(Math.abs(remainingToday))} OVER`}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
