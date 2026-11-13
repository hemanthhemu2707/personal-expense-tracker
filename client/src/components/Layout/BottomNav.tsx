import React from 'react';
import { LayoutDashboard, ReceiptText, Landmark, BarChart2, Plus, FolderLock } from 'lucide-react';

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
  onOpenQuickAdd,
  onOpenProfile
}) => {
  return (
    <div className="ios-floating-dock d-lg-none">
      {/* 1. Today (Dashboard) */}
      <button
        className={`ios-dock-btn ${currentTab === 'dashboard' ? 'active' : ''}`}
        onClick={() => onTabChange('dashboard')}
      >
        <LayoutDashboard size={19} />
        <span>Today</span>
      </button>

      {/* 2. Ledger (Expenses) */}
      <button
        className={`ios-dock-btn ${currentTab === 'expenses' ? 'active' : ''}`}
        onClick={() => onTabChange('expenses')}
      >
        <ReceiptText size={19} />
        <span>Ledger</span>
      </button>

      {/* 3. CENTER HERO ACTION BUTTON (+) */}
      <button
        className="ios-dock-center-fab"
        onClick={onOpenQuickAdd}
        title="Quick Log Daily Expense"
        aria-label="Quick Add Expense"
      >
        <Plus size={28} strokeWidth={2.8} />
      </button>

      {/* 4. Debts */}
      <button
        className={`ios-dock-btn ${currentTab === 'debts' ? 'active' : ''}`}
        onClick={() => onTabChange('debts')}
      >
        <Landmark size={18} />
        <span>Debts</span>
      </button>

      {/* 5. Documents & Vault */}
      <button
        className={`ios-dock-btn ${currentTab === 'documents' ? 'active' : ''}`}
        onClick={() => onTabChange('documents')}
      >
        <FolderLock size={18} />
        <span>Docs</span>
      </button>

      {/* 6. Analytics & Reports */}
      <button
        className={`ios-dock-btn ${currentTab === 'analytics' ? 'active' : ''}`}
        onClick={() => onTabChange('analytics')}
      >
        <BarChart2 size={18} />
        <span>Charts</span>
      </button>
    </div>
  );
};
