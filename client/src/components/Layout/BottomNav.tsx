import React from 'react';
import { LayoutDashboard, ReceiptText, Landmark, Tag, User, BarChart2 } from 'lucide-react';

interface Props {
  currentTab: string;
  onTabChange: (tab: string) => void;
  onOpenProfile: () => void;
  onOpenCategories: () => void;
}

export const BottomNav: React.FC<Props> = ({
  currentTab,
  onTabChange,
  onOpenProfile,
  onOpenCategories
}) => {
  return (
    <div className="ios-floating-dock d-lg-none">
      <button
        className={`ios-dock-btn ${currentTab === 'dashboard' ? 'active' : ''}`}
        onClick={() => onTabChange('dashboard')}
      >
        <LayoutDashboard size={20} />
        <span>Today</span>
      </button>

      <button
        className={`ios-dock-btn ${currentTab === 'expenses' ? 'active' : ''}`}
        onClick={() => onTabChange('expenses')}
      >
        <ReceiptText size={20} />
        <span>Ledger</span>
      </button>

      <button
        className={`ios-dock-btn ${currentTab === 'debts' ? 'active' : ''}`}
        onClick={() => onTabChange('debts')}
      >
        <Landmark size={20} />
        <span>Debts</span>
      </button>

      <button
        className={`ios-dock-btn ${currentTab === 'categories' ? 'active' : ''}`}
        onClick={onOpenCategories}
      >
        <Tag size={20} />
        <span>Categories</span>
      </button>

      <button
        className={`ios-dock-btn ${currentTab === 'profile' ? 'active' : ''}`}
        onClick={onOpenProfile}
      >
        <User size={20} />
        <span>Profile</span>
      </button>
    </div>
  );
};
