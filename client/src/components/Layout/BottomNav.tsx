import React from 'react';
import { LayoutDashboard, ReceiptText, Landmark, BarChart2 } from 'lucide-react';

interface Props {
  currentTab: string;
  onTabChange: (tab: string) => void;
}

export const BottomNav: React.FC<Props> = ({ currentTab, onTabChange }) => {
  return (
    <div className="bottom-nav d-lg-none">
      <button
        className={`nav-tab-btn ${currentTab === 'dashboard' ? 'active' : ''}`}
        onClick={() => onTabChange('dashboard')}
      >
        <LayoutDashboard size={20} />
        <span>Dashboard</span>
      </button>

      <button
        className={`nav-tab-btn ${currentTab === 'expenses' ? 'active' : ''}`}
        onClick={() => onTabChange('expenses')}
      >
        <ReceiptText size={20} />
        <span>Expenses</span>
      </button>

      <button
        className={`nav-tab-btn ${currentTab === 'debts' ? 'active' : ''}`}
        onClick={() => onTabChange('debts')}
      >
        <Landmark size={20} />
        <span>Debts & EMI</span>
      </button>

      <button
        className={`nav-tab-btn ${currentTab === 'analytics' ? 'active' : ''}`}
        onClick={() => onTabChange('analytics')}
      >
        <BarChart2 size={20} />
        <span>Analytics</span>
      </button>
    </div>
  );
};
