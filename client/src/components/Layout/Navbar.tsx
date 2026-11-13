import React from 'react';
import { Plus, ShieldCheck, Wallet, RefreshCw, WifiOff, User as UserIcon, Tag, Bell, FolderLock } from 'lucide-react';
import { formatINR, User } from '@expense-tracker/shared';

interface Props {
  onOpenQuickAdd: () => void;
  dbStatus: any;
  user: User;
  onRefresh: () => void;
  isRefreshing: boolean;
  isOnline: boolean;
  offlineCount: number;
  onOpenProfile: () => void;
  onOpenCategories: () => void;
  onOpenEmailConfig?: () => void;
  onOpenDocuments?: () => void;
}

export const Navbar: React.FC<Props> = ({
  onOpenQuickAdd,
  dbStatus,
  user,
  onRefresh,
  isRefreshing,
  isOnline,
  offlineCount,
  onOpenProfile,
  onOpenCategories,
  onOpenEmailConfig,
  onOpenDocuments
}) => {
  return (
    <nav
      className="py-3 px-3 px-md-4 mb-3 border-bottom border-white border-opacity-10"
      style={{
        background: 'var(--ios-glass-nav, rgba(7, 10, 19, 0.85))',
        backdropFilter: 'blur(20px)',
        position: 'sticky',
        top: 0,
        zIndex: 1020
      }}
    >
      <div className="container-fluid px-0 d-flex justify-content-between align-items-center">
        {/* Brand & User Avatar */}
        <div className="d-flex align-items-center gap-2">
          <button
            className="d-flex align-items-center justify-content-center text-white fw-bold rounded-4 shadow-sm border-0"
            style={{
              width: '40px',
              height: '40px',
              background: 'linear-gradient(135deg, #30d158 0%, #249d42 100%)',
              cursor: 'pointer'
            }}
            onClick={onOpenProfile}
            title="Open Profile & Settings"
          >
            ₹
          </button>
          <div>
            <div className="d-flex align-items-center gap-2">
              <h5 className="text-white fw-bold mb-0" style={{ letterSpacing: '-0.02em', fontSize: '1.05rem' }}>
                FinTracker
              </h5>
              <button
                className="btn btn-sm btn-link p-0 text-dim"
                onClick={onOpenProfile}
                title="Profile Settings"
              >
                <UserIcon size={14} />
              </button>
            </div>
            <div className="d-flex align-items-center gap-1 flex-wrap">
              <span
                className="badge-soft badge-soft-success py-0 px-2"
                style={{ fontSize: '9px' }}
              >
                <ShieldCheck size={9} className="me-1 text-emerald" />
                Secure & Synced
              </span>

              {!isOnline && (
                <span className="badge-soft badge-soft-warning py-0 px-2" style={{ fontSize: '9px' }}>
                  <WifiOff size={9} className="me-1" /> Offline ({offlineCount})
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right Action Controls */}
        <div className="d-flex align-items-center gap-2">
          {/* Documents Vault shortcut */}
          {onOpenDocuments && (
            <button
              className="btn btn-sm btn-outline-secondary d-none d-sm-flex align-items-center gap-1 rounded-4 px-2 py-1 fs-8"
              onClick={onOpenDocuments}
              title="My Documents & Vault"
            >
              <FolderLock size={13} className="text-emerald" />
              <span>Docs</span>
            </button>
          )}

          {/* Quick Categories shortcut */}
          <button
            className="btn btn-sm btn-outline-secondary d-none d-sm-flex align-items-center gap-1 rounded-4 px-2 py-1 fs-8"
            onClick={onOpenCategories}
            title="Manage Categories"
          >
            <Tag size={13} />
            <span>Categories</span>
          </button>

          {/* Email Notifications Button */}
          {onOpenEmailConfig && (
            <button
              className="btn btn-sm btn-outline-secondary d-flex align-items-center justify-content-center rounded-circle"
              style={{ width: '34px', height: '34px' }}
              onClick={onOpenEmailConfig}
              title="Automated Email Alerts & Triggers"
            >
              <Bell size={14} className="text-warning" />
            </button>
          )}

          {/* Refresh Button */}
          <button
            className="btn btn-sm btn-outline-secondary d-flex align-items-center justify-content-center rounded-circle"
            style={{ width: '34px', height: '34px' }}
            onClick={onRefresh}
            disabled={isRefreshing}
            title="Refresh"
          >
            <RefreshCw size={14} className={isRefreshing ? 'spin-animation' : ''} />
          </button>

          {/* Profile / Account Button */}
          <button
            className="btn btn-sm btn-outline-light rounded-4 px-2 py-1 fs-8 d-flex align-items-center gap-1"
            onClick={onOpenProfile}
          >
            <UserIcon size={14} />
            <span className="d-none d-md-inline text-truncate" style={{ maxWidth: '110px' }}>
              {user.email.split('@')[0]}
            </span>
          </button>

          {/* Prominent + Log Expense Button (Desktop) */}
          <button
            className="btn btn-success fw-bold d-none d-sm-flex align-items-center gap-1 px-3 py-2 rounded-4"
            style={{
              background: 'linear-gradient(135deg, #30d158 0%, #249d42 100%)',
              border: 'none',
              boxShadow: '0 4px 14px rgba(48, 209, 88, 0.4)',
              fontSize: '13px'
            }}
            onClick={onOpenQuickAdd}
          >
            <Plus size={16} />
            <span>Expense</span>
          </button>
        </div>
      </div>
    </nav>
  );
};
