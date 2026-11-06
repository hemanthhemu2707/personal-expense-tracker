import React, { useState, useEffect, useCallback } from 'react';
import {
  DashboardPayload,
  CreateExpenseDTO,
  formatINR,
  formatDateIndian
} from '@expense-tracker/shared';
import { api } from './services/api';
import { getOfflineQueue } from './services/offlineSync';
import { Navbar } from './components/Layout/Navbar';
import { BottomNav } from './components/Layout/BottomNav';
import { EmotionalVibeBanner } from './components/Dashboard/EmotionalVibeBanner';
import { MetricsGrid } from './components/Dashboard/MetricsGrid';
import { SpendingCharts } from './components/Dashboard/SpendingCharts';
import { QuickExpenseModal } from './components/Expenses/QuickExpenseModal';
import { LoanListView } from './components/Loans/LoanListView';
import { TransactionHistoryView } from './components/Expenses/TransactionHistoryView';
import {
  Plus,
  LayoutDashboard,
  ReceiptText,
  Landmark,
  BarChart2,
  Trash2,
  ArrowRight,
  TrendingDown
} from 'lucide-react';

export const App: React.FC = () => {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'expenses' | 'debts' | 'analytics'>('dashboard');
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [offlineCount, setOfflineCount] = useState(getOfflineQueue().length);

  // Fetch all dashboard data
  const loadData = useCallback(async (isInitial = false) => {
    if (isInitial) setLoading(true);
    else setRefreshing(true);

    try {
      // Sync any offline items first if online
      if (navigator.onLine) {
        const synced = await api.flushOffline();
        if (synced > 0) {
          console.log(`Synced ${synced} offline expenses.`);
        }
      }

      const res = await api.getDashboard();
      setData(res);
      setOfflineCount(getOfflineQueue().length);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData(true);

    // Online / Offline Listeners
    const handleOnline = () => {
      setIsOnline(true);
      api.flushOffline().then(() => loadData(false));
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [loadData]);

  // Handle Quick Add Expense
  const handleQuickAdd = async (dto: CreateExpenseDTO): Promise<boolean> => {
    try {
      const res = await api.createExpense(dto);
      // Optimistic update
      await loadData(false);
      setOfflineCount(getOfflineQueue().length);
      return true;
    } catch (err: any) {
      alert(err.message || 'Failed to add expense');
      return false;
    }
  };

  // Handle Delete Expense
  const handleDeleteExpense = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this expense?')) return;
    try {
      await api.deleteExpense(id);
      await loadData(false);
    } catch (err: any) {
      alert(err.message || 'Failed to delete expense');
    }
  };

  // Handle Income Update
  const handleUpdateIncome = async (newIncome: number) => {
    try {
      await api.updateMonthlyIncome(newIncome);
      await loadData(false);
    } catch (err: any) {
      alert(err.message || 'Failed to update income');
    }
  };

  if (loading || !data) {
    return (
      <div className="d-flex flex-column align-items-center justify-content-center min-vh-100 bg-primary text-light">
        <div className="spinner-border text-emerald mb-3" role="status" style={{ width: '3rem', height: '3rem' }}>
          <span className="visually-hidden">Loading...</span>
        </div>
        <h5 className="fw-bold">Loading Financial Dashboard...</h5>
        <span className="text-dim fs-8">Connecting to MSSQL / Resilient Store</span>
      </div>
    );
  }

  return (
    <div>
      {/* Navbar */}
      <Navbar
        onOpenQuickAdd={() => setIsQuickAddOpen(true)}
        dbStatus={(data as any).dbStatus}
        monthlyIncome={data.user.monthlyIncome}
        onRefresh={() => loadData(false)}
        isRefreshing={refreshing}
        isOnline={isOnline}
        offlineCount={offlineCount}
      />

      <div className="container-fluid px-3 px-md-4">
        {/* Desktop Tab Selector Pills */}
        <div className="d-none d-lg-flex align-items-center gap-2 mb-4">
          <button
            className={`btn btn-sm ${
              activeTab === 'dashboard'
                ? 'btn-success text-white fw-bold'
                : 'btn-outline-secondary text-light'
            } px-3 py-2 rounded-3`}
            style={activeTab === 'dashboard' ? { background: '#10b981', borderColor: '#10b981' } : {}}
            onClick={() => setActiveTab('dashboard')}
          >
            <LayoutDashboard size={16} className="me-1" /> Dashboard
          </button>
          <button
            className={`btn btn-sm ${
              activeTab === 'expenses'
                ? 'btn-success text-white fw-bold'
                : 'btn-outline-secondary text-light'
            } px-3 py-2 rounded-3`}
            style={activeTab === 'expenses' ? { background: '#10b981', borderColor: '#10b981' } : {}}
            onClick={() => setActiveTab('expenses')}
          >
            <ReceiptText size={16} className="me-1" /> Expenses & Ledger
          </button>
          <button
            className={`btn btn-sm ${
              activeTab === 'debts'
                ? 'btn-success text-white fw-bold'
                : 'btn-outline-secondary text-light'
            } px-3 py-2 rounded-3`}
            style={activeTab === 'debts' ? { background: '#10b981', borderColor: '#10b981' } : {}}
            onClick={() => setActiveTab('debts')}
          >
            <Landmark size={16} className="me-1" /> Debts & Loans ({data.loans.length})
          </button>
          <button
            className={`btn btn-sm ${
              activeTab === 'analytics'
                ? 'btn-success text-white fw-bold'
                : 'btn-outline-secondary text-light'
            } px-3 py-2 rounded-3`}
            style={activeTab === 'analytics' ? { background: '#10b981', borderColor: '#10b981' } : {}}
            onClick={() => setActiveTab('analytics')}
          >
            <BarChart2 size={16} className="me-1" /> Analytics & Reports
          </button>
        </div>

        {/* ==================================================================== */}
        {/* TAB 1: DASHBOARD VIEW                                                */}
        {/* ==================================================================== */}
        {activeTab === 'dashboard' && (
          <div>
            {/* Dynamic Emotional Vibe Banner */}
            <EmotionalVibeBanner metrics={data.metrics} />

            {/* Core Metric Grid */}
            <MetricsGrid metrics={data.metrics} onUpdateIncome={handleUpdateIncome} />

            {/* Spending Trajectory & Category Doughnut */}
            <SpendingCharts
              dailySpendingHistory={data.dailySpendingHistory}
              categoryDistribution={data.categoryDistribution}
              dailyTarget={data.metrics.dailyTarget}
            />

            {/* Recent Expenses Fast Snapshot */}
            <div className="glass-card p-3 p-xl-4 mb-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <div className="d-flex align-items-center gap-2">
                  <ReceiptText size={18} className="text-emerald" />
                  <h6 className="fw-bold text-white mb-0">Recent Daily Expenses</h6>
                </div>
                <button
                  className="btn btn-sm btn-link text-emerald text-decoration-none fw-bold p-0 d-flex align-items-center gap-1"
                  onClick={() => setActiveTab('expenses')}
                >
                  View Full Ledger <ArrowRight size={14} />
                </button>
              </div>

              <div className="table-responsive">
                <table className="table table-dark table-hover align-middle mb-0" style={{ background: 'transparent' }}>
                  <thead>
                    <tr className="text-dim fs-8 text-uppercase">
                      <th>Date</th>
                      <th>Category</th>
                      <th>Payment Mode</th>
                      <th>Description</th>
                      <th className="text-end">Amount</th>
                      <th className="text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recentExpenses.length > 0 ? (
                      data.recentExpenses.map(exp => (
                        <tr key={exp.id}>
                          <td className="mono-font fs-8 text-light">{formatDateIndian(exp.expenseDate)}</td>
                          <td>
                            <span className="badge-soft badge-soft-info">
                              {exp.categoryIcon || '📦'} {exp.categoryName || 'Other'}
                            </span>
                          </td>
                          <td className="text-dim fs-8">{exp.paymentMethodName || 'UPI'}</td>
                          <td className="text-light fs-8">{exp.description || '—'}</td>
                          <td className="text-end mono-font fw-bold fs-7 text-white">
                            {formatINR(exp.amount)}
                          </td>
                          <td className="text-center">
                            <button
                              className="btn btn-sm btn-link text-dim text-hover-danger p-0"
                              onClick={() => handleDeleteExpense(exp.id)}
                              title="Delete"
                            >
                              <Trash2 size={15} />
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="text-center py-4 text-dim">
                          No expenses logged yet. Tap '+' to record your first transaction!
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* TAB 2: EXPENSES & FULL LEDGER                                        */}
        {/* ==================================================================== */}
        {activeTab === 'expenses' && (
          <TransactionHistoryView
            expenses={data.recentExpenses}
            categories={data.categories}
            paymentMethods={data.paymentMethods}
            onDelete={handleDeleteExpense}
            onRefresh={() => loadData(false)}
          />
        )}

        {/* ==================================================================== */}
        {/* TAB 3: LOANS & DEBT TRACKER MODULE                                  */}
        {/* ==================================================================== */}
        {activeTab === 'debts' && (
          <LoanListView loans={data.loans} onRefresh={() => loadData(false)} />
        )}

        {/* ==================================================================== */}
        {/* TAB 4: ANALYTICS & REPORTS                                           */}
        {/* ==================================================================== */}
        {activeTab === 'analytics' && (
          <div>
            <SpendingCharts
              dailySpendingHistory={data.dailySpendingHistory}
              categoryDistribution={data.categoryDistribution}
              dailyTarget={data.metrics.dailyTarget}
            />
            <TransactionHistoryView
              expenses={data.recentExpenses}
              categories={data.categories}
              paymentMethods={data.paymentMethods}
              onDelete={handleDeleteExpense}
              onRefresh={() => loadData(false)}
            />
          </div>
        )}
      </div>

      {/* Floating Action Button (FAB) for <5s Fast Add */}
      <button
        className="fab-btn"
        onClick={() => setIsQuickAddOpen(true)}
        title="Quick Add Expense (<5 seconds)"
      >
        <Plus size={32} />
      </button>

      {/* Ultra-Fast Quick Expense Modal (<5-10 Seconds) */}
      <QuickExpenseModal
        isOpen={isQuickAddOpen}
        onClose={() => setIsQuickAddOpen(false)}
        categories={data.categories}
        paymentMethods={data.paymentMethods}
        onSubmit={handleQuickAdd}
        dailyTarget={data.metrics.dailyTarget}
        spentToday={data.metrics.spentToday}
      />

      {/* Mobile Bottom Navigation Bar */}
      <BottomNav currentTab={activeTab} onTabChange={tab => setActiveTab(tab as any)} />
    </div>
  );
};
