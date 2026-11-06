import React, { useState } from 'react';
import { User, formatINR, formatDateIndian } from '@expense-tracker/shared';
import {
  X,
  User as UserIcon,
  Wallet,
  Settings,
  Database,
  LogOut,
  Tag,
  ShieldCheck,
  Check,
  KeyRound,
  Sliders,
  Bell
} from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  user: User;
  dbStatus: any;
  onUpdateIncome: (income: number) => Promise<void>;
  onOpenCategories: () => void;
  onOpenBudgetConfig?: () => void;
  onOpenEmailConfig?: () => void;
  onLogout: () => void;
}

const getOrdinalSuffix = (day: number) => {
  if (day >= 11 && day <= 13) return `${day}th`;
  switch (day % 10) {
    case 1: return `${day}st`;
    case 2: return `${day}nd`;
    case 3: return `${day}rd`;
    default: return `${day}th`;
  }
};

export const ProfileModal: React.FC<Props> = ({
  isOpen,
  onClose,
  user,
  dbStatus,
  onUpdateIncome,
  onOpenCategories,
  onOpenBudgetConfig,
  onOpenEmailConfig,
  onLogout
}) => {
  const [incomeVal, setIncomeVal] = useState(user.monthlyIncome.toString());
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSaveIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(incomeVal);
    if (isNaN(val) || val <= 0) return;

    setIsSaving(true);
    await onUpdateIncome(val);
    setIsSaving(false);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2000);
  };

  return (
    <div className="ios-modal-backdrop" onClick={onClose}>
      <div className="ios-modal-sheet" onClick={e => e.stopPropagation()}>
        <div className="ios-grab-handle" />

        {/* Header */}
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div className="d-flex align-items-center gap-2">
            <div
              className="d-flex align-items-center justify-content-center text-white fw-bold rounded-4 shadow-sm"
              style={{
                width: '40px',
                height: '40px',
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
              }}
            >
              <UserIcon size={20} />
            </div>
            <div>
              <h5 className="text-white fw-bold mb-0">{user.name || 'Hemanth G'}</h5>
              <span className="text-dim fs-8">{user.email || 'hemanthhemu2707@gmail.com'}</span>
            </div>
          </div>
          <button className="btn btn-sm btn-link text-dim p-0" onClick={onClose}>
            <X size={22} />
          </button>
        </div>

        {/* 1. Monthly Inflow Section */}
        <div className="glass-card p-3 mb-3">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <span className="fs-8 fw-bold text-uppercase text-dim">
              Monthly Inflow (Salary/Earnings)
            </span>
            {saveSuccess && (
              <span className="text-success fs-8 fw-bold d-flex align-items-center gap-1">
                <Check size={14} /> Saved!
              </span>
            )}
          </div>

          <form onSubmit={handleSaveIncome}>
            <div className="d-flex gap-2">
              <div className="ios-input-group flex-grow-1 d-flex align-items-center gap-2">
                <span className="mono-font fw-bold text-emerald">₹</span>
                <input
                  type="text"
                  inputMode="decimal"
                  pattern="[0-9]*\.?[0-9]*"
                  className="ios-input mono-font fs-5 fw-bold"
                  value={incomeVal}
                  onChange={e => {
                    const val = e.target.value;
                    if (val === '' || /^\d*\.?\d*$/.test(val)) {
                      setIncomeVal(val);
                    }
                  }}
                  required
                />
              </div>
              <button
                type="submit"
                className="btn btn-success fw-bold px-3 rounded-4"
                disabled={isSaving}
              >
                {isSaving ? '...' : 'Save'}
              </button>
            </div>
          </form>
          <span className="text-dim fs-8 mt-1 d-block">
            Used by the Dynamic Target Engine to calculate your daily variable budget cap.
          </span>
        </div>

        {/* 2. Quick Actions */}
        <div className="glass-card p-3 mb-3 d-flex flex-column gap-2">
          <span className="fs-8 fw-bold text-uppercase text-dim mb-1">Preferences</span>

          {/* Budget & Salary Config Button */}
          {onOpenBudgetConfig && (
            <button
              className="btn btn-outline-light w-100 text-start d-flex justify-content-between align-items-center p-3 rounded-4"
              style={{ background: 'rgba(255, 255, 255, 0.03)' }}
              onClick={() => {
                onClose();
                onOpenBudgetConfig();
              }}
            >
              <div className="d-flex align-items-center gap-2">
                <Sliders size={18} className="text-info" />
                <div>
                  <span className="fw-semibold text-white d-block">Budget & Salary Day Config</span>
                  <span className="text-dim fs-8">Salary Day: {getOrdinalSuffix(user.salaryDay || 2)} of month</span>
                </div>
              </div>
              <span className="text-dim fs-8">Configure ➔</span>
            </button>
          )}

          {/* Categories Button */}
          <button
            className="btn btn-outline-light w-100 text-start d-flex justify-content-between align-items-center p-3 rounded-4"
            style={{ background: 'rgba(255, 255, 255, 0.03)' }}
            onClick={() => {
              onClose();
              onOpenCategories();
            }}
          >
            <div className="d-flex align-items-center gap-2">
              <Tag size={18} className="text-emerald" />
              <span className="fw-semibold">Customize & Edit Categories</span>
            </div>
            <span className="text-dim fs-8">Configure ➔</span>
          </button>

          {/* Email Notifications Button */}
          {onOpenEmailConfig && (
            <button
              className="btn btn-outline-light w-100 text-start d-flex justify-content-between align-items-center p-3 rounded-4"
              style={{ background: 'rgba(255, 255, 255, 0.03)' }}
              onClick={() => {
                onClose();
                onOpenEmailConfig();
              }}
            >
              <div className="d-flex align-items-center gap-2">
                <Bell size={18} className="text-warning" />
                <div>
                  <span className="fw-semibold text-white d-block">Automated Email Alerts & Triggers</span>
                  <span className="text-dim fs-8">Daily digests, breach warnings & SMTP</span>
                </div>
              </div>
              <span className="text-dim fs-8">Configure ➔</span>
            </button>
          )}

          {/* Database Info */}
          <div
            className="p-3 rounded-4 d-flex justify-content-between align-items-center"
            style={{ background: 'rgba(255, 255, 255, 0.03)' }}
          >
            <div className="d-flex align-items-center gap-2">
              <Database size={18} className="text-primary" />
              <div>
                <span className="fw-semibold text-white d-block fs-7">Database Engine</span>
                <span className="text-dim fs-8">{dbStatus?.engine || 'Resilient High-Speed Store'}</span>
              </div>
            </div>
            <span className={`badge-soft ${dbStatus?.connected ? 'badge-soft-success' : 'badge-soft-info'}`}>
              {dbStatus?.connected ? 'MSSQL Active' : 'Resilient Cache'}
            </span>
          </div>
        </div>

        {/* 3. Account Meta & Sign Out */}
        <div className="glass-card p-3 mb-3">
          <div className="d-flex justify-content-between align-items-center text-dim fs-8 mb-2">
            <span>Account Created</span>
            <span className="mono-font">{formatDateIndian(user.createdAt)}</span>
          </div>

          <button
            type="button"
            className="btn btn-outline-danger w-100 py-2 rounded-4 fw-bold d-flex align-items-center justify-content-center gap-2"
            onClick={onLogout}
          >
            <LogOut size={16} /> Sign Out / Switch Account
          </button>
        </div>
      </div>
    </div>
  );
};
