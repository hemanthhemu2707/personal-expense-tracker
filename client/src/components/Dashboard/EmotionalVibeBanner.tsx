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
      className={`vibe-banner glass-card p-3 p-md-3.5 ${style.bannerClass} mb-3 mb-md-4 overflow-hidden shadow-lg animate-slideUpSpring`}
      style={{ background: vibe.bgGradient }}
    >
      <div className="d-flex flex-column flex-md-row align-items-stretch align-items-md-center justify-content-between gap-3">
        {/* Left Side: Vibe Icon, Status, and Safe Runway Chips */}
        <div className="d-flex align-items-start gap-2.5 gap-md-3 flex-grow-1 min-w-0">
          <div className="p-2 rounded-circle bg-dark bg-opacity-60 border border-white border-opacity-15 flex-shrink-0 shadow-sm mt-0.5">
            {style.iconComponent}
          </div>
          <div className="flex-grow-1 min-w-0">
            <div className="d-flex align-items-center gap-2 mb-1 flex-wrap">
              <span className="fs-6 fs-md-5 fw-bold" style={{ color: style.titleColor }}>
                {vibe.title}
              </span>
              <span className={`badge-soft ${style.badgeClass} fs-8 py-0.5 px-2`}>
                {vibe.icon} {vibe.level?.replace('_', ' ') || 'STATUS'}
              </span>
            </div>
            <p className="mb-0 text-light fw-medium fs-7 fs-md-6" style={{ lineHeight: '1.4' }}>
              {vibe.subtitle}
            </p>
            <div className="d-flex align-items-center gap-1.5 mt-2 flex-wrap min-w-0">
              <span className="badge-soft badge-soft-info fs-8 py-0.5 px-2 mono-font text-wrap" style={{ wordBreak: 'break-word', maxWidth: '100%' }}>
                Runway: {formatINR(metrics?.dailySalaryRunway || 0)}/d ({metrics?.salaryCycle?.remainingDaysToSalary || 0}d left)
              </span>
              <span className="badge-soft badge-soft-primary fs-8 py-0.5 px-2 mono-font text-wrap" style={{ wordBreak: 'break-word', maxWidth: '100%' }}>
                Week Cap: {formatINR(metrics?.weeklyTargetFixed || metrics?.weeklyTarget || 4900)}
                <span className="opacity-75 ms-1">({formatINR(metrics?.maxCanSpendThisWeek ?? 0)} left)</span>
              </span>
            </div>
          </div>
        </div>

        {/* Right Side / Mobile Bottom: Quick Target Burn Gauge (Cleanly Aligned) */}
        <div
          className="p-2.5 p-md-3 rounded-3 bg-dark bg-opacity-60 border border-white border-opacity-15 flex-shrink-0 w-100 min-w-0"
          style={{ maxWidth: '100%' }}
        >
          <div className="d-flex justify-content-between align-items-center mb-1">
            <span className="text-dim fs-8 text-uppercase fw-bold">Today's Allowance</span>
            <span className="mono-font fw-bold fs-7 text-light">
              {formatINR(spentToday)} / {formatINR(dailyTarget)}
            </span>
          </div>

          <div className="progress-modern mb-1.5" style={{ height: '7px', background: 'rgba(255,255,255,0.08)' }}>
            <div
              className="progress-bar-modern"
              style={{
                width: `${burnPercent}%`,
                backgroundColor: style.progressColor,
                height: '100%',
                borderRadius: '4px'
              }}
            />
          </div>

          <div className="d-flex justify-content-between align-items-center fs-8">
            <span className="text-dim">
              {burnPercent}% spent
            </span>
            <span
              className={`fw-bold mono-font ${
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
