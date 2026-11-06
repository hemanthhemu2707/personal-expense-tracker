import React from 'react';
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
  Legend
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
  Legend
);

interface Props {
  dailySpendingHistory: DailySpendingPoint[];
  categoryDistribution: CategoryDistribution[];
  dailyTarget: number;
}

export const SpendingCharts: React.FC<Props> = ({
  dailySpendingHistory,
  categoryDistribution,
  dailyTarget
}) => {
  // 1. Bar Chart Data (Daily spend over last 14 days + Benchmark Target Line)
  const barData = {
    labels: dailySpendingHistory.map(p => p.displayDate),
    datasets: [
      {
        type: 'bar' as const,
        label: 'Daily Spend (₹)',
        data: dailySpendingHistory.map(p => p.amount),
        backgroundColor: dailySpendingHistory.map(p =>
          p.amount > dailyTarget && dailyTarget > 0
            ? 'rgba(239, 68, 68, 0.8)' // Crimson if breached
            : 'rgba(16, 185, 129, 0.8)' // Emerald if safe
        ),
        borderRadius: 6
      },
      {
        type: 'line' as const,
        label: 'Daily Target Cap',
        data: dailySpendingHistory.map(() => dailyTarget),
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
  const doughnutData = {
    labels: categoryDistribution.map(c => `${c.categoryIcon} ${c.categoryName}`),
    datasets: [
      {
        data: categoryDistribution.map(c => c.totalAmount),
        backgroundColor: categoryDistribution.map(c => c.color),
        borderColor: '#0f172a',
        borderWidth: 2
      }
    ]
  };

  const doughnutOptions: any = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'right' as const,
        labels: {
          color: '#94a3b8',
          boxWidth: 12,
          font: { family: 'Plus Jakarta Sans', size: 11 }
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

  return (
    <div className="row g-3 mb-4">
      {/* 14-Day Trajectory Bar Chart */}
      <div className="col-12 col-lg-7">
        <div className="glass-card p-3 p-xl-4 h-100">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <div className="d-flex align-items-center gap-2">
              <BarChart3 size={18} className="text-emerald" />
              <span className="fw-bold fs-6 text-white">Daily Spending Trajectory</span>
            </div>
            <span className="badge-soft badge-soft-info mono-font">Last 14 Days</span>
          </div>
          <div style={{ height: '260px' }}>
            <Bar data={barData as any} options={barOptions} />
          </div>
        </div>
      </div>

      {/* Category-wise Doughnut */}
      <div className="col-12 col-lg-5">
        <div className="glass-card p-3 p-xl-4 h-100">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <div className="d-flex align-items-center gap-2">
              <PieChart size={18} className="text-purple" />
              <span className="fw-bold fs-6 text-white">Category Breakdown</span>
            </div>
            <span className="badge-soft badge-soft-primary mono-font">Variable Spends</span>
          </div>
          <div style={{ height: '260px', position: 'relative' }}>
            {categoryDistribution.length > 0 ? (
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
  );
};
