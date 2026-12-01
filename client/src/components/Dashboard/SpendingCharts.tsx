import React from 'react';
import 'chart.js/auto';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  BarController,
  LineController,
  DoughnutController
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { DailySpendingPoint, CategoryDistribution, formatINR } from '@expense-tracker/shared';
import { BarChart3, PieChart } from 'lucide-react';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  BarController,
  LineController,
  DoughnutController
);

interface Props {
  dailySpendingHistory?: DailySpendingPoint[];
  categoryDistribution?: CategoryDistribution[];
  debtRepaymentDistribution?: CategoryDistribution[];
  dailyTarget?: number;
}

export const SpendingCharts: React.FC<Props> = ({
  dailySpendingHistory = [],
  categoryDistribution = [],
  debtRepaymentDistribution = [],
  dailyTarget = 0
}) => {
  // 1. Bar Chart Data (Daily spend over last 14 days + Benchmark Target Line)
  const history = dailySpendingHistory.length > 0 ? dailySpendingHistory : [];

  const barData = {
    labels: history.map(p => p.displayDate || p.date),
    datasets: [
      {
        type: 'bar' as const,
        label: 'Daily Spend (₹)',
        data: history.map(p => p.amount || 0),
        backgroundColor: history.map(p =>
          (p.amount || 0) > dailyTarget && dailyTarget > 0
            ? 'rgba(239, 68, 68, 0.8)' // Crimson if breached
            : 'rgba(16, 185, 129, 0.8)' // Emerald if safe
        ),
        borderRadius: 6
      },
      {
        type: 'line' as const,
        label: 'Daily Target Cap',
        data: history.map(() => dailyTarget),
        borderColor: '#f59e0b',
        borderWidth: 2,
        borderDash: [5, 5],
        pointRadius: 0,
        fill: false
      }
    ]
  };

  const barOptions: any = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: {
          color: '#94a3b8',
          font: { family: 'Plus Jakarta Sans', size: 12 }
        }
      },
      tooltip: {
        callbacks: {
          label: (context: any) => `${context.dataset.label}: ${formatINR(context.raw)}`
        }
      }
    },
    scales: {
      x: {
        grid: { color: 'rgba(255, 255, 255, 0.05)' },
        ticks: { color: '#64748b', font: { family: 'Plus Jakarta Sans', size: 11 } }
      },
      y: {
        grid: { color: 'rgba(255, 255, 255, 0.05)' },
        ticks: {
          color: '#64748b',
          font: { family: 'JetBrains Mono', size: 11 },
          callback: (value: any) => '₹' + value
        }
      }
    }
  };

  // 2. Doughnut Chart Data (Category-wise distribution)
  const dist = categoryDistribution.length > 0 ? categoryDistribution : [];

  const doughnutData = {
    labels: dist.map(c => `${c.categoryIcon || '📦'} ${c.categoryName || 'Other'}`),
    datasets: [
      {
        data: dist.map(c => c.totalAmount || 0),
        backgroundColor: dist.map(c => c.color || '#10b981'),
        borderColor: '#0f172a',
        borderWidth: 2
      }
    ]
  };

  const isMobileScreen = typeof window !== 'undefined' && window.innerWidth < 768;

  const doughnutOptions: any = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: isMobileScreen ? ('bottom' as const) : ('right' as const),
        labels: {
          color: '#94a3b8',
          boxWidth: 10,
          padding: 8,
          font: { family: 'Plus Jakarta Sans', size: 10 }
        }
      },
      tooltip: {
        callbacks: {
          label: (context: any) => {
            const val = context.raw || 0;
            return ` ${formatINR(val)}`;
          }
        }
      }
    },
    cutout: '68%'
  };

  const totalDebtRepaid = debtRepaymentDistribution.reduce((sum, d) => sum + Number(d.totalAmount || 0), 0);

  const debtBarData = {
    labels: debtRepaymentDistribution.map(c => `${c.categoryIcon || '💳'} ${c.categoryName}`),
    datasets: [
      {
        label: 'Loan / Debt Repaid (₹)',
        data: debtRepaymentDistribution.map(c => c.totalAmount || 0),
        backgroundColor: debtRepaymentDistribution.map(c => c.color || '#8b5cf6'),
        borderRadius: 6,
        maxBarThickness: 48
      }
    ]
  };

  return (
    <>
    <div className="row g-3 mb-4">
      {/* 14-Day Trajectory Bar Chart */}
      <div className="col-12 col-lg-7">
        <div className="glass-card p-3 p-xl-4 h-100">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <div className="d-flex align-items-center gap-2">
              <BarChart3 size={18} className="text-emerald" />
              <span className="fw-bold fs-6 text-white">Daily Spending Trajectory</span>
            </div>
            <span className="badge-soft badge-soft-info mono-font">Last 14 Days (Excl. Debt)</span>
          </div>
          <div style={{ height: '260px' }}>
            {history.length > 0 ? (
              <Bar data={barData as any} options={barOptions} />
            ) : (
              <div className="d-flex align-items-center justify-content-center h-100 text-dim">
                No spending data recorded
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Category-wise Doughnut */}
      <div className="col-12 col-lg-5">
        <div className="glass-card p-3 p-xl-4 h-100">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <div className="d-flex align-items-center gap-2">
              <PieChart size={18} className="text-purple" />
              <span className="fw-bold fs-6 text-white">Daily Category Breakdown</span>
            </div>
            <span className="badge-soft badge-soft-primary mono-font">Variable Spends</span>
          </div>
          <div style={{ height: isMobileScreen ? '290px' : '260px', position: 'relative' }}>
            {dist.length > 0 ? (
              <Doughnut data={doughnutData} options={doughnutOptions} />
            ) : (
              <div className="d-flex align-items-center justify-content-center h-100 text-dim">
                No expense data recorded yet
              </div>
            )}
          </div>
        </div>
      </div>
    </div>

    {/* Loan & Debt Repayment Summary Graph & Breakdown */}
    <div
      className="glass-card p-3 p-xl-4 mb-4 rounded-4"
      style={{
        background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.08) 0%, rgba(17, 24, 39, 0.95) 100%)',
        border: '1px solid rgba(139, 92, 246, 0.3)'
      }}
    >
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <span className="fw-bold fs-6 text-white d-block">🏦 Loan &amp; Debt Repayment Breakdown</span>
          <span className="text-dim fs-8">Debited from bank accounts &amp; excluded from Daily Spend Split</span>
        </div>
        <span
          className="px-3 py-1 rounded-pill fs-8 fw-bold mono-font"
          style={{ backgroundColor: 'rgba(139, 92, 246, 0.2)', color: '#DDD6FE', border: '1px solid rgba(139, 92, 246, 0.35)' }}
        >
          Total Repaid: {formatINR(totalDebtRepaid)}
        </span>
      </div>

      {debtRepaymentDistribution.length > 0 ? (
        <div className="row g-3 align-items-center">
          <div className="col-12 col-lg-7">
            <div style={{ height: '210px' }}>
              <Bar
                data={debtBarData as any}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: { display: false },
                    tooltip: {
                      callbacks: {
                        label: (ctx: any) => `Repaid: ${formatINR(ctx.raw)}`
                      }
                    }
                  },
                  scales: {
                    x: { grid: { display: false }, ticks: { color: '#94a3b8', font: { size: 11 } } },
                    y: {
                      grid: { color: 'rgba(255, 255, 255, 0.05)' },
                      ticks: { color: '#94a3b8', callback: (v: any) => '₹' + v }
                    }
                  }
                }}
              />
            </div>
          </div>
          <div className="col-12 col-lg-5">
            <div className="d-flex flex-column gap-2">
              {debtRepaymentDistribution.map(cat => (
                <div key={cat.categoryId} className="p-2.5 rounded-3" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
                  <div className="d-flex justify-content-between align-items-center fs-8 mb-1">
                    <span className="text-white fw-semibold">
                      {cat.categoryIcon} {cat.categoryName}
                    </span>
                    <span className="mono-font fw-bold text-white">
                      {formatINR(cat.totalAmount)} <span className="text-dim fs-9">({cat.percentage}%)</span>
                    </span>
                  </div>
                  <div className="progress" style={{ height: '5px', background: 'rgba(255,255,255,0.06)' }}>
                    <div
                      className="progress-bar rounded-pill"
                      style={{ width: `${cat.percentage}%`, backgroundColor: cat.color || '#8b5cf6' }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="text-center py-3 text-dim fs-8">
          No expenses logged under Loan/Debt Repayment categories yet.
        </div>
      )}
    </div>
    </>
  );
};
