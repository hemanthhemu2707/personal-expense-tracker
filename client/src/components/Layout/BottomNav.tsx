import React from 'react';
import { LayoutDashboard, ReceiptText, Landmark, BarChart2, Plus, FolderLock } from 'lucide-react';
import { haptics } from '../../utils/haptics';

interface Props {
  currentTab: string;
  onTabChange: (tab: string) => void;
  onOpenQuickAdd: () => void;
  onOpenProfile: () => void;
  onOpenCategories: () => void;
}

export const BottomNav: React.FC<Props> = ({
  currentTab,
  onTabChange,
  onOpenQuickAdd
}) => {
  const handleTabClick = (tab: string) => {
    if (tab !== currentTab) {
      haptics.light();
    }
    onTabChange(tab);
  };

  return (
    <div className="ios-floating-dock d-lg-none">
      {/* 1. Today (Dashboard) */}
      <button
        className={`ios-dock-btn ${currentTab === 'dashboard' ? 'active' : ''}`}
        onClick={() => handleTabClick('dashboard')}
      >
        <LayoutDashboard size={18} />
        <span>Today</span>
      </button>

      {/* 2. Ledger (Expenses) */}
      <button
        className={`ios-dock-btn ${currentTab === 'expenses' ? 'active' : ''}`}
        onClick={() => handleTabClick('expenses')}
      >
        <ReceiptText size={18} />
        <span>Ledger</span>
      </button>

      {/* 3. CENTER HERO ACTION BUTTON (+) with pulse glow */}
      <button
        className="ios-dock-center-fab animate-pulse-glow"
        onClick={() => {
          haptics.medium();
          onOpenQuickAdd();
        }}
        title="Quick Log Daily Expense"
        aria-label="Quick Add Expense"
      >
        <Plus size={26} strokeWidth={3} />
      </button>

      {/* 4. Debts */}
      <button
        className={`ios-dock-btn ${currentTab === 'debts' ? 'active' : ''}`}
        onClick={() => handleTabClick('debts')}
      >
        <Landmark size={18} />
        <span>Debts</span>
      </button>

      {/* 5. Documents & Vault */}
      <button
        className={`ios-dock-btn ${currentTab === 'documents' ? 'active' : ''}`}
        onClick={() => handleTabClick('documents')}
      >
        <FolderLock size={18} />
        <span>Docs</span>
      </button>

      {/* 6. Analytics & Reports */}
      <button
        className={`ios-dock-btn ${currentTab === 'analytics' ? 'active' : ''}`}
        onClick={() => handleTabClick('analytics')}
      >
        <BarChart2 size={18} />
        <span>Charts</span>
      </button>
    </div>
  );
};
