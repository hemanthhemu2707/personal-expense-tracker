import React, { useState, useEffect } from 'react';
import { Plus, ShieldCheck, Wallet, RefreshCw, WifiOff, User as UserIcon, Tag, Bell, FolderLock, Repeat, Users, Lock } from 'lucide-react';
import { formatINR, User } from '@expense-tracker/shared';
import { getSavedBranding, AppBrandingConfig } from '../../services/brandingService';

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
  onOpenSubscriptions?: () => void;
  onOpenSplitBill?: () => void;
  onLockApp?: () => void;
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
  onOpenDocuments,
  onOpenSubscriptions,
  onOpenSplitBill,
  onLockApp
}) => {
  const [branding, setBranding] = useState<AppBrandingConfig>(() => getSavedBranding());

  useEffect(() => {
    const handler = (e: any) => {
      setBranding(e.detail);
    };
    window.addEventListener('fintracker_branding_changed', handler);
    return () => window.removeEventListener('fintracker_branding_changed', handler);
  }, []);
  return (
    <nav
      className="ios-navbar mb-3 border-bottom border-white border-opacity-10"
      style={{
        background: 'var(--ios-glass-nav, rgba(7, 10, 19, 0.92))',
        backdropFilter: 'blur(25px) saturate(180%)',
        WebkitBackdropFilter: 'blur(25px) saturate(180%)',
        position: 'sticky',
        top: 0,
        zIndex: 1030
      }}
    >
      <div className="container-fluid px-0 d-flex justify-content-between align-items-center">
        {/* Brand & User Avatar */}
        <div className="d-flex align-items-center gap-2">
          <button
            type="button"
            className="d-flex align-items-center justify-content-center text-white fw-bold rounded-4 shadow-sm border-0 flex-shrink-0"
            style={{
              width: '42px',
              height: '42px',
              minWidth: '42px',
              minHeight: '42px',
              background: branding.gradient,
              cursor: 'pointer',
              touchAction: 'manipulation'
            }}
            onClick={onOpenProfile}
            title="Open Profile & Settings"
            aria-label="Open Profile & Settings"
          >
            {branding.symbol}
          </button>
          <div>
            <div className="d-flex align-items-center gap-2">
              <h5
                className="text-white fw-bold mb-0"
                style={{ letterSpacing: '-0.02em', fontSize: '1.05rem', cursor: 'pointer' }}
                onClick={onOpenProfile}
              >
                {branding.name}
              </h5>
              <button
                type="button"
                className="btn btn-sm btn-link p-1 text-dim d-flex align-items-center justify-content-center"
                style={{ minWidth: '32px', minHeight: '32px', touchAction: 'manipulation' }}
                onClick={onOpenProfile}
                title="Profile Settings"
                aria-label="Profile Settings"
              >
                <UserIcon size={15} />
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
              type="button"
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
            type="button"
            className="btn btn-sm btn-outline-secondary d-none d-sm-flex align-items-center gap-1 rounded-4 px-2 py-1 fs-8"
            onClick={onOpenCategories}
            title="Manage Categories"
          >
            <Tag size={13} />
            <span>Categories</span>
          </button>

          {/* Subscriptions shortcut */}
          {onOpenSubscriptions && (
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary d-none d-md-flex align-items-center gap-1 rounded-4 px-2 py-1 fs-8"
              onClick={onOpenSubscriptions}
              title="Subscriptions & Recurring Bills"
            >
              <Repeat size={13} className="text-info" />
              <span>Bills</span>
            </button>
          )}

          {/* Split Bill shortcut */}
          {onOpenSplitBill && (
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary d-none d-md-flex align-items-center gap-1 rounded-4 px-2 py-1 fs-8"
              onClick={onOpenSplitBill}
              title="Split Bill & UPI QR"
            >
              <Users size={13} className="text-emerald" />
              <span>Split</span>
            </button>
          )}

          {/* Lock App shortcut (Visible on tablet/desktop) */}
          {onLockApp && (
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary d-none d-sm-flex align-items-center justify-content-center rounded-circle"
              style={{ width: '38px', height: '38px', minWidth: '38px', minHeight: '38px', touchAction: 'manipulation' }}
              onClick={onLockApp}
              title="Lock App"
              aria-label="Lock App"
            >
              <Lock size={15} className="text-dim" />
            </button>
          )}

          {/* Email Notifications Button */}
          {onOpenEmailConfig && (
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary d-flex align-items-center justify-content-center rounded-circle"
              style={{ width: '38px', height: '38px', minWidth: '38px', minHeight: '38px', touchAction: 'manipulation' }}
              onClick={onOpenEmailConfig}
              title="Automated Email Alerts & Triggers"
              aria-label="Email Notifications"
            >
              <Bell size={16} className="text-warning" />
            </button>
          )}

          {/* Refresh Button with Smooth Spring Animation */}
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary d-flex align-items-center justify-content-center rounded-circle"
            style={{ width: '38px', height: '38px', minWidth: '38px', minHeight: '38px', touchAction: 'manipulation' }}
            onClick={onRefresh}
            disabled={isRefreshing}
            title="Refresh"
            aria-label="Refresh Data"
          >
            <RefreshCw size={16} className={isRefreshing ? 'spin-animation text-emerald' : 'text-dim'} />
          </button>

          {/* Profile / Account Button (Desktop & Tablet) */}
          <button
            type="button"
            className="btn btn-sm btn-outline-light rounded-4 px-2.5 py-1.5 fs-8 d-none d-sm-flex align-items-center gap-1.5"
            style={{
              minHeight: '38px',
              cursor: 'pointer',
              touchAction: 'manipulation'
            }}
            onClick={onOpenProfile}
            aria-label="Open Profile Settings"
          >
            <UserIcon size={16} />
            <span className="d-none d-md-inline text-truncate fw-semibold" style={{ maxWidth: '110px' }}>
              {user.name || user.email.split('@')[0]}
            </span>
          </button>

          {/* Prominent + Log Expense Button (Desktop) */}
          <button
            type="button"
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
