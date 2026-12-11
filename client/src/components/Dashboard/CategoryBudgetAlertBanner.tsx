import React, { useState, useEffect } from 'react';
import { formatINR, CategoryDistribution, ExpenseCategory } from '@expense-tracker/shared';
import { AlertTriangle, AlertCircle, CheckCircle2, ChevronRight, X, Sliders } from 'lucide-react';
import { haptics } from '../../utils/haptics';

interface Props {
  categoryDistribution: CategoryDistribution[];
  categories: ExpenseCategory[];
  monthlyIncome: number;
}

export const CategoryBudgetAlertBanner: React.FC<Props> = ({
  categoryDistribution,
  categories,
  monthlyIncome
}) => {
  const [isDismissed, setIsDismissed] = useState(false);
  const [isConfiguring, setIsConfiguring] = useState(false);
  const [categoryCaps, setCategoryCaps] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem('finTracker_category_caps_v1');
      if (saved) return JSON.parse(saved);
    } catch {}

    // Default smart caps based on income percentages
    const base = monthlyIncome > 0 ? monthlyIncome : 50000;
    return {
      'Food': Math.round(base * 0.25),
      'Grocery': Math.round(base * 0.20),
      'Shopping': Math.round(base * 0.15),
      'Fuel': Math.round(base * 0.08),
      'Entertainment': Math.round(base * 0.10),
      'Utilities': Math.round(base * 0.10)
    };
  });

  const saveCaps = (newCaps: Record<string, number>) => {
    setCategoryCaps(newCaps);
    localStorage.setItem('finTracker_category_caps_v1', JSON.stringify(newCaps));
    haptics.light();
  };

  useEffect(() => {
    const syncFromStorage = () => {
      try {
        const saved = localStorage.getItem('finTracker_category_caps_v1');
        if (saved) setCategoryCaps(JSON.parse(saved));
      } catch {}
    };
    window.addEventListener('finTracker:categoryCapsUpdated', syncFromStorage);
    window.addEventListener('storage', syncFromStorage);
    return () => {
      window.removeEventListener('finTracker:categoryCapsUpdated', syncFromStorage);
      window.removeEventListener('storage', syncFromStorage);
    };
  }, []);

  if (isDismissed || categoryDistribution.length === 0) return null;

  // Identify categories exceeding >= 85% or >= 100%
  const alertedCategories = categoryDistribution
    .map(item => {
      const cap = categoryCaps[item.categoryName] || Math.round((monthlyIncome || 50000) * 0.15);
      const ratio = cap > 0 ? (item.totalAmount / cap) * 100 : 0;
      return {
        ...item,
        cap,
        ratio: Math.round(ratio),
        isExceeded: ratio >= 100,
        isWarning: ratio >= 85 && ratio < 100
      };
    })
    .filter(item => item.isWarning || item.isExceeded)
    .sort((a, b) => b.ratio - a.ratio);

  if (alertedCategories.length === 0 && !isConfiguring) return null;

  return (
    <div
      className="p-3 mb-3 rounded-4 shadow-sm animate-fadeIn position-relative overflow-hidden"
      style={{
        background: alertedCategories.some(c => c.isExceeded)
          ? 'linear-gradient(135deg, rgba(239, 68, 68, 0.12) 0%, rgba(15, 23, 42, 0.85) 100%)'
          : 'linear-gradient(135deg, rgba(245, 158, 11, 0.12) 0%, rgba(15, 23, 42, 0.85) 100%)',
        border: alertedCategories.some(c => c.isExceeded)
          ? '1px solid rgba(239, 68, 68, 0.35)'
          : '1px solid rgba(245, 158, 11, 0.35)',
        backdropFilter: 'blur(16px)'
      }}
    >
      <div className="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
        <div className="d-flex align-items-center gap-2">
          <div
            className="rounded-circle d-flex align-items-center justify-content-center text-white shadow-sm flex-shrink-0"
            style={{
              width: '28px',
              height: '28px',
              background: alertedCategories.some(c => c.isExceeded)
                ? 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)'
                : 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)'
            }}
          >
            <AlertTriangle size={14} />
          </div>
          <div>
            <div className="d-flex align-items-center gap-1.5 flex-wrap">
              <span className="text-white fw-bold fs-7">Category Budget Watch</span>
              <span
                className={`badge-soft ${
                  alertedCategories.some(c => c.isExceeded) ? 'badge-soft-danger' : 'badge-soft-warning'
                } py-0 px-1.5 fs-9 fw-bold`}
              >
                {alertedCategories.filter(c => c.isExceeded).length > 0
                  ? `${alertedCategories.filter(c => c.isExceeded).length} Exceeded Limit`
                  : `${alertedCategories.length} Near Limit (≥85%)`}
              </span>
            </div>
            <span className="text-dim fs-9">Monitor and preserve category spending caps</span>
          </div>
        </div>

        <div className="d-flex align-items-center gap-1.5">
          <button
            type="button"
            className="btn btn-sm btn-link text-dim p-0 text-decoration-none fs-8 d-flex align-items-center gap-1"
            onClick={() => setIsConfiguring(!isConfiguring)}
          >
            <Sliders size={12} /> {isConfiguring ? 'Done' : 'Adjust Caps'}
          </button>
          <button
            type="button"
            className="btn btn-sm btn-link text-dim p-0 ms-1"
            onClick={() => setIsDismissed(true)}
            title="Dismiss for this session"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Alerted Categories Progress List */}
      <div className="d-flex flex-column gap-2 mb-1">
        {alertedCategories.map(cat => (
          <div
            key={cat.categoryId}
            className="p-2 rounded-3 bg-white bg-opacity-5 border border-white border-opacity-10"
          >
            <div className="d-flex justify-content-between align-items-center mb-1 fs-8">
              <div className="d-flex align-items-center gap-1.5 min-w-0 flex-grow-1 text-truncate">
                <span className="flex-shrink-0">{cat.categoryIcon || '📁'}</span>
                <span className="text-white fw-semibold text-truncate">{cat.categoryName}</span>
                <span
                  className={`badge-soft ${
                    cat.isExceeded ? 'badge-soft-danger' : 'badge-soft-warning'
                  } py-0 px-1 flex-shrink-0`}
                  style={{ fontSize: '9px' }}
                >
                  {cat.ratio}%
                </span>
              </div>
              <div className="mono-font fs-9 flex-shrink-0 ms-2 text-end">
                <span className={cat.isExceeded ? 'text-danger fw-bold' : 'text-warning fw-semibold'}>
                  {formatINR(cat.totalAmount)}
                </span>
                <span className="text-dim"> / {formatINR(cat.cap)}</span>
              </div>
            </div>

            {/* Progress Bar */}
            <div
              className="w-100 rounded-pill overflow-hidden"
              style={{ height: '5px', background: 'rgba(255, 255, 255, 0.1)' }}
            >
              <div
                className="h-100 rounded-pill transition-all"
                style={{
                  width: `${Math.min(100, cat.ratio)}%`,
                  background: cat.isExceeded
                    ? 'linear-gradient(90deg, #ef4444, #dc2626)'
                    : 'linear-gradient(90deg, #f59e0b, #d97706)'
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* In-place Cap Configuration drawer */}
      {isConfiguring && (
        <div className="p-2.5 mt-2 rounded-3 bg-black bg-opacity-40 border border-white border-opacity-10 animate-fadeIn">
          <span className="fs-8 fw-bold text-white d-block mb-1.5">Customize Monthly Category Spending Limits (₹)</span>
          <div className="row g-2">
            {categories.slice(0, 6).map(c => {
              const currentCap = categoryCaps[c.name] || Math.round((monthlyIncome || 50000) * 0.15);
              return (
                <div key={c.id} className="col-6 col-sm-4">
                  <div className="p-1.5 rounded-2 bg-white bg-opacity-5">
                    <span className="fs-9 text-dim d-block text-truncate mb-0.5">
                      {c.icon} {c.name}
                    </span>
                    <input
                      type="number"
                      className="form-control form-control-sm form-control-custom mono-font fs-8 py-0.5"
                      value={currentCap}
                      onChange={e => {
                        const val = parseInt(e.target.value) || 0;
                        saveCaps({ ...categoryCaps, [c.name]: val });
                      }}
                      step={500}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
