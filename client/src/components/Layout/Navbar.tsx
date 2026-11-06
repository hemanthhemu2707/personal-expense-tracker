import React from 'react';
import { Plus, Database, ShieldCheck, Wallet, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { formatINR } from '@expense-tracker/shared';

interface Props {
  onOpenQuickAdd: () => void;
  dbStatus: any;
  monthlyIncome: number;
  onRefresh: () => void;
  isRefreshing: boolean;
  isOnline: boolean;
  offlineCount: number;
}

export const Navbar: React.FC<Props> = ({
  onOpenQuickAdd,
  dbStatus,
  monthlyIncome,
  onRefresh,
  isRefreshing,
  isOnline,
  offlineCount
}) => {
  const isMssql = dbStatus?.connected;

  return (
    <nav className="navbar navbar-expand-lg navbar-dark py-3 px-3 px-md-4 mb-3 border-bottom border-white border-opacity-10" style={{ background: '#090d16' }}>
      <div className="container-fluid px-0 d-flex justify-content-between align-items-center">
        {/* Brand */}
        <div className="d-flex align-items-center gap-2">
          <div
            className="d-flex align-items-center justify-content-center text-white fw-bold rounded-3 shadow-sm"
            style={{
              width: '40px',
              height: '40px',
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
            }}
          >
            ₹
          </div>
          <div>
            <h5 className="text-white fw-bold mb-0" style={{ letterSpacing: '-0.02em' }}>
              FinTracker
            </h5>
            <div className="d-flex align-items-center gap-2">
              <span className="text-dim fs-8">Daily Expense & Debt Manager</span>
              {/* DB Indicator */}
              <span
                className={`badge-soft ${
                  isMssql ? 'badge-soft-success' : 'badge-soft-info'
                } py-0 px-2`}
                style={{ fontSize: '10px' }}
                title={dbStatus?.server ? `Server: ${dbStatus.server}` : ''}
              >
                <Database size={10} className="me-1" />
                {isMssql ? 'MSSQL Active' : 'Resilient DB'}
              </span>

              {/* Online/Offline Badge */}
              {!isOnline && (
                <span className="badge-soft badge-soft-warning py-0 px-2" style={{ fontSize: '10px' }}>
                  <WifiOff size={10} className="me-1" /> Offline ({offlineCount} queued)
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right Action Controls */}
        <div className="d-flex align-items-center gap-2">
          {/* Refresh Button */}
          <button
            className="btn btn-sm btn-outline-secondary d-none d-sm-flex align-items-center gap-1"
            onClick={onRefresh}
            disabled={isRefreshing}
            title="Refresh Data"
          >
            <RefreshCw size={14} className={isRefreshing ? 'spin-animation' : ''} />
          </button>

          {/* Prominent + Log Expense Button */}
          <button
            className="btn btn-success fw-bold d-flex align-items-center gap-2 px-3 py-2"
            style={{
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              border: 'none',
              borderRadius: '12px',
              boxShadow: '0 4px 14px rgba(16, 185, 129, 0.4)'
            }}
            onClick={onOpenQuickAdd}
          >
            <Plus size={18} />
            <span className="d-none d-sm-inline">Log Expense</span>
          </button>
        </div>
      </div>
    </nav>
  );
};
