import React from 'react';
import { Expense, CategoryDistribution, formatINR, isDebtRepaymentExpense } from '@expense-tracker/shared';
import { TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight, Sparkles, CheckCircle2 } from 'lucide-react';

interface Props {
  expenses: Expense[];
  categoryDistribution?: CategoryDistribution[];
}

export const MonthOverMonthVarianceCard: React.FC<Props> = ({ expenses = [], categoryDistribution = [] }) => {
  // 1. Separate expenses into Current Month and Previous Month
  const now = new Date();
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonthStr = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`;

  const currentMonthName = now.toLocaleString('default', { month: 'short' });
  const prevMonthName = prevMonthDate.toLocaleString('default', { month: 'short' });

  // Map category spends
  const currentCatSpend = new Map<string, number>();
  const prevCatSpend = new Map<string, number>();

  let currentTotal = 0;
  let prevTotal = 0;

  for (const exp of expenses) {
    if (!exp.expenseDate || isDebtRepaymentExpense(exp)) continue;
    const datePrefix = exp.expenseDate.slice(0, 7);
    const catName = exp.categoryName || 'Other';
    const amount = Number(exp.amount || 0);

    if (datePrefix === currentMonthStr) {
      currentTotal += amount;
      currentCatSpend.set(catName, (currentCatSpend.get(catName) || 0) + amount);
    } else if (datePrefix === prevMonthStr) {
      prevTotal += amount;
      prevCatSpend.set(catName, (prevCatSpend.get(catName) || 0) + amount);
    }
  }

  // Combine categories
  const allCatNames = Array.from(new Set([...currentCatSpend.keys(), ...prevCatSpend.keys()]));
  const comparisonList = allCatNames.map(name => {
    const cur = currentCatSpend.get(name) || 0;
    const prev = prevCatSpend.get(name) || 0;
    const diff = cur - prev;
    const pct = prev > 0 ? ((cur - prev) / prev) * 100 : (cur > 0 ? 100 : 0);
    return { name, current: cur, previous: prev, diff, pct };
  }).sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));

  const surging = comparisonList.filter(c => c.diff > 200).slice(0, 3);
  const savers = comparisonList.filter(c => c.diff < -200).slice(0, 3);

  const totalDiff = currentTotal - prevTotal;
  const totalPct = prevTotal > 0 ? ((currentTotal - prevTotal) / prevTotal) * 100 : 0;

  return (
    <div
      className="glass-card p-3 p-md-3.5 mb-3 rounded-4 animate-fadeIn"
      style={{
        background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.7) 0%, rgba(15, 23, 42, 0.9) 100%)',
        border: '1px solid rgba(255, 255, 255, 0.1)'
      }}
    >
      <div className="d-flex align-items-center justify-content-between mb-3">
        <div className="d-flex align-items-center gap-2">
          <div
            className="rounded-3 d-flex align-items-center justify-content-center text-white"
            style={{ width: '32px', height: '32px', background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)' }}
          >
            <TrendingUp size={16} />
          </div>
          <div>
            <h6 className="fw-bold text-white mb-0 fs-7">Month-over-Month Category Variance</h6>
            <span className="text-dim fs-8">{currentMonthName} vs {prevMonthName} spending pace</span>
          </div>
        </div>

        <div className="text-end">
          <span className="text-dim fs-9 d-block">MoM Variance</span>
          <span className={`fw-bold fs-7 mono-font ${totalDiff <= 0 ? 'text-emerald' : 'text-danger'}`}>
            {totalDiff > 0 ? `+${formatINR(totalDiff)}` : `-${formatINR(Math.abs(totalDiff))}`}
            {prevTotal > 0 && ` (${totalPct > 0 ? '+' : ''}${totalPct.toFixed(0)}%)`}
          </span>
        </div>
      </div>

      {/* Surging vs Savers Highlights */}
      <div className="row g-2 mb-3">
        <div className="col-12 col-md-6">
          <div className="p-2.5 rounded-3 h-100" style={{ background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
            <span className="text-danger fw-bold fs-8 d-flex align-items-center gap-1 mb-1.5">
              <ArrowUpRight size={14} /> Surging Spends ({currentMonthName})
            </span>
            {surging.length === 0 ? (
              <span className="text-dim fs-9">No surging categories! Great control.</span>
            ) : (
              surging.map(s => (
                <div key={s.name} className="d-flex justify-content-between align-items-center py-0.5 fs-8">
                  <span className="text-white">{s.name}</span>
                  <div className="d-flex align-items-center gap-1">
                    <span className="text-danger fw-bold mono-font">+{formatINR(s.diff)}</span>
                    <span className="text-dim fs-9">({formatINR(s.current)})</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="col-12 col-md-6">
          <div className="p-2.5 rounded-3 h-100" style={{ background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
            <span className="text-emerald fw-bold fs-8 d-flex align-items-center gap-1 mb-1.5">
              <ArrowDownRight size={14} /> Savings Heroes (Reduced Spend)
            </span>
            {savers.length === 0 ? (
              <span className="text-dim fs-9">Keep logging to see monthly savings trends!</span>
            ) : (
              savers.map(s => (
                <div key={s.name} className="d-flex justify-content-between align-items-center py-0.5 fs-8">
                  <span className="text-white">{s.name}</span>
                  <div className="d-flex align-items-center gap-1">
                    <span className="text-emerald fw-bold mono-font">-{formatINR(Math.abs(s.diff))}</span>
                    <span className="text-dim fs-9">({formatINR(s.current)})</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Mini Detailed Table for Top 5 Categories */}
      {comparisonList.length > 0 && (
        <div className="pt-2 border-top border-white border-opacity-10">
          <span className="text-dim fs-9 fw-bold text-uppercase d-block mb-1.5">Top Category Breakdown</span>
          <div className="d-flex flex-column gap-1.5">
            {comparisonList.slice(0, 5).map(cat => (
              <div key={cat.name} className="d-flex justify-content-between align-items-center fs-8">
                <span className="text-light">{cat.name}</span>
                <div className="d-flex align-items-center gap-2">
                  <span className="text-dim fs-9 mono-font">{prevMonthName}: {formatINR(cat.previous)}</span>
                  <span className="text-white fw-bold mono-font">{currentMonthName}: {formatINR(cat.current)}</span>
                  <span
                    className={`badge-soft ${cat.diff <= 0 ? 'badge-soft-success' : 'badge-soft-danger'} py-0 px-1 fs-9`}
                  >
                    {cat.diff > 0 ? `+${cat.pct.toFixed(0)}%` : `${cat.pct.toFixed(0)}%`}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
