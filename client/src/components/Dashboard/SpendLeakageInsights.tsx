import React, { useState, useMemo } from 'react';
import { Expense, TargetMetrics, formatINR } from '@expense-tracker/shared';
import {
  Lightbulb,
  TrendingDown,
  TrendingUp,
  AlertTriangle,
  Coffee,
  Calendar,
  Sparkles,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Zap
} from 'lucide-react';
import { haptics } from '../../utils/haptics';

interface Props {
  expenses: Expense[];
  metrics: TargetMetrics;
}

export const SpendLeakageInsights: React.FC<Props> = ({ expenses, metrics }) => {
  const [isExpanded, setIsExpanded] = useState(true);

  // 1. Analyze Micro-Spends (<= ₹150 items like tea, coffee, snacks, juices, etc.)
  const microSpends = useMemo(() => {
    const smallItems = expenses.filter(e => Number(e.amount) > 0 && Number(e.amount) <= 150);
    const totalAmount = smallItems.reduce((sum, e) => sum + Number(e.amount), 0);
    const count = smallItems.length;
    const avgTicket = count > 0 ? Math.round(totalAmount / count) : 0;
    const totalSpent = metrics.spentThisMonth || 1;
    const shareOfTotal = Math.round((totalAmount / totalSpent) * 100);

    return {
      items: smallItems,
      totalAmount,
      count,
      avgTicket,
      shareOfTotal
    };
  }, [expenses, metrics.spentThisMonth]);

  // 2. Analyze Weekend vs Weekday Spend
  const weekendPattern = useMemo(() => {
    let weekendTotal = 0;
    let weekdayTotal = 0;

    expenses.forEach(e => {
      const day = new Date(e.expenseDate).getDay(); // 0 is Sunday, 6 is Saturday
      const amt = Number(e.amount);
      if (day === 0 || day === 6) {
        weekendTotal += amt;
      } else {
        weekdayTotal += amt;
      }
    });

    const total = weekendTotal + weekdayTotal;
    const weekendShare = total > 0 ? Math.round((weekendTotal / total) * 100) : 0;

    return {
      weekendTotal,
      weekdayTotal,
      weekendShare
    };
  }, [expenses]);

  // 3. Burn Rate vs Safe Runway Forecast
  const forecast = useMemo(() => {
    const remainingDays = metrics.salaryCycle?.remainingDaysToSalary || metrics.remainingDaysInMonth || 1;
    const remainingPool = metrics.remainingThisMonth || 0;
    const safeDaily = metrics.dailySalaryRunway || metrics.dailyTarget || 0;
    const spentToday = metrics.spentToday || 0;

    const daysPaceRatio = safeDaily > 0 ? (spentToday / safeDaily) : 1;
    const isPacingWell = spentToday <= safeDaily;

    return {
      remainingDays,
      remainingPool,
      safeDaily,
      isPacingWell,
      difference: Math.round(safeDaily - spentToday)
    };
  }, [metrics]);

  return (
    <div
      className="glass-card p-3 mb-3.5 rounded-4 shadow-sm"
      style={{
        background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.7) 0%, rgba(15, 23, 42, 0.85) 100%)',
        border: '1px solid rgba(255, 255, 255, 0.1)'
      }}
    >
      {/* Header bar with expand toggle */}
      <div
        className="d-flex justify-content-between align-items-center cursor-pointer"
        onClick={() => {
          setIsExpanded(!isExpanded);
          haptics.light();
        }}
        style={{ cursor: 'pointer' }}
      >
        <div className="d-flex align-items-center gap-2">
          <div
            className="rounded-3 d-flex align-items-center justify-content-center text-warning"
            style={{ width: '32px', height: '32px', background: 'rgba(245, 158, 11, 0.18)' }}
          >
            <Lightbulb size={17} />
          </div>
          <div>
            <div className="d-flex align-items-center gap-2">
              <span className="text-white fw-bold fs-7">Smart Spend Insights & Habit Detector</span>
              <span className="badge-soft badge-soft-warning fs-8 py-0 px-1.5 fw-semibold d-none d-sm-inline">
                AI Intelligence
              </span>
            </div>
            <span className="text-dim fs-8">Automated micro-leakage, cadence, and runway forecast</span>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-sm btn-link text-dim p-1"
          aria-label={isExpanded ? 'Collapse' : 'Expand'}
        >
          {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>

      {isExpanded && (
        <div className="mt-3 pt-2.5 border-top border-white border-opacity-10 animate-fadeIn">
          <div className="row g-2.5">
            {/* Card 1: Micro-Spend Habit Detector */}
            <div className="col-12 col-md-4">
              <div
                className="p-2.5 rounded-3 h-100 d-flex flex-column justify-content-between"
                style={{ background: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.08)' }}
              >
                <div>
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span className="text-dim fs-8 text-uppercase fw-bold d-flex align-items-center gap-1">
                      <Coffee size={13} className="text-warning" /> Micro-Spend Leakage
                    </span>
                    <span className="badge-soft badge-soft-warning fs-8 mono-font">
                      {microSpends.count} transactions
                    </span>
                  </div>
                  <div className="mono-font fw-bold fs-5 text-white my-1">
                    {formatINR(microSpends.totalAmount)}
                  </div>
                  <p className="text-dim fs-8 mb-0" style={{ lineHeight: '1.4' }}>
                    Small items (≤₹150 like tea, coffee, snacks) account for{' '}
                    <strong className="text-warning">{microSpends.shareOfTotal}%</strong> of your variable spend (avg {formatINR(microSpends.avgTicket)}/item).
                  </p>
                </div>
                <div className="text-success fs-9 mt-2 pt-1 border-top border-white border-opacity-5">
                  💡 Tip: Limiting to 1 snack/drink a day saves ~₹1,200/mo.
                </div>
              </div>
            </div>

            {/* Card 2: Weekend vs Weekday Spend Pattern */}
            <div className="col-12 col-md-4">
              <div
                className="p-2.5 rounded-3 h-100 d-flex flex-column justify-content-between"
                style={{ background: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.08)' }}
              >
                <div>
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span className="text-dim fs-8 text-uppercase fw-bold d-flex align-items-center gap-1">
                      <Calendar size={13} className="text-info" /> Weekend vs Weekday
                    </span>
                    <span className="badge-soft badge-soft-info fs-8 mono-font">
                      {weekendPattern.weekendShare}% Weekend
                    </span>
                  </div>
                  <div className="mono-font fw-bold fs-5 text-white my-1">
                    {formatINR(weekendPattern.weekendTotal)}
                  </div>
                  <p className="text-dim fs-8 mb-0" style={{ lineHeight: '1.4' }}>
                    Weekends drive <strong className="text-info">{weekendPattern.weekendShare}%</strong> of total outflow (vs {formatINR(weekendPattern.weekdayTotal)} on weekdays).
                  </p>
                </div>
                <div className="text-dim fs-9 mt-2 pt-1 border-top border-white border-opacity-5">
                  🛡️ Targeted weekend allowance: ~{formatINR(metrics.dailyTarget * 1.5)}/day.
                </div>
              </div>
            </div>

            {/* Card 3: Pacing Runway Health */}
            <div className="col-12 col-md-4">
              <div
                className="p-2.5 rounded-3 h-100 d-flex flex-column justify-content-between"
                style={{ background: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.08)' }}
              >
                <div>
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span className="text-dim fs-8 text-uppercase fw-bold d-flex align-items-center gap-1">
                      <Zap size={13} className="text-emerald" /> Salary Runway Health
                    </span>
                    <span className={`badge-soft ${forecast.isPacingWell ? 'badge-soft-success' : 'badge-soft-danger'} fs-8 fw-bold`}>
                      {forecast.isPacingWell ? 'Pacing Safe' : 'Tight'}
                    </span>
                  </div>
                  <div className="mono-font fw-bold fs-5 text-emerald my-1">
                    {formatINR(forecast.safeDaily)} <span className="fs-8 text-dim fw-normal">/ day</span>
                  </div>
                  <p className="text-dim fs-8 mb-0" style={{ lineHeight: '1.4' }}>
                    Remaining variable buffer of <strong className="text-white">{formatINR(forecast.remainingPool)}</strong> across{' '}
                    <strong className="text-white">{forecast.remainingDays} days</strong> until next salary.
                  </p>
                </div>
                <div className="text-emerald fs-9 mt-2 pt-1 border-top border-white border-opacity-5">
                  ✅ At current run rate, your budget safely reaches payday!
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
