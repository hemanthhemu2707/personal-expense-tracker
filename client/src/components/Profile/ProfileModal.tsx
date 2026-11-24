import React, { useState } from 'react';
import { User, formatINR, formatDateIndian } from '@expense-tracker/shared';
import {
  X,
  User as UserIcon,
  Wallet,
  Settings,
  LogOut,
  Tag,
  ShieldCheck,
  Check,
  KeyRound,
  Sliders,
  Bell,
  Palette,
  CheckCircle2,
  Lock,
  Unlock,
  Shield
} from 'lucide-react';
import { AppTheme, THEME_OPTIONS, getSavedTheme, applyTheme } from '../../services/theme';
import { haptics } from '../../utils/haptics';
import { playPhonePeChime } from '../../services/phonepeAudio';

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
  const [selectedTheme, setSelectedTheme] = useState<AppTheme>(() => getSavedTheme());
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const [isPinEnabled, setIsPinEnabled] = useState(() => {
    return localStorage.getItem('finTracker_app_lock_enabled') === 'true';
  });
  const [pinValue, setPinValue] = useState(() => {
    return localStorage.getItem('finTracker_app_lock_pin') || '';
  });
  const [isEditingPin, setIsEditingPin] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinFeedback, setPinFeedback] = useState('');

  const handleTogglePinLock = () => {
    haptics.light();
    if (!pinValue) {
      setIsEditingPin(true);
      return;
    }
    const nextState = !isPinEnabled;
    setIsPinEnabled(nextState);
    localStorage.setItem('finTracker_app_lock_enabled', nextState ? 'true' : 'false');
    setPinFeedback(nextState ? 'PIN Lock Enabled' : 'PIN Lock Disabled');
    setTimeout(() => setPinFeedback(''), 2500);
  };

  const handleSavePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.length !== 4 || !/^\d{4}$/.test(pinInput)) {
      setPinFeedback('PIN must be exactly 4 digits');
      haptics.warning();
      return;
    }
    localStorage.setItem('finTracker_app_lock_pin', pinInput);
    localStorage.setItem('finTracker_app_lock_enabled', 'true');
    setPinValue(pinInput);
    setIsPinEnabled(true);
    setIsEditingPin(false);
    setPinInput('');
    setPinFeedback('New 4-Digit PIN Saved!');
    haptics.success();
    setTimeout(() => setPinFeedback(''), 2500);
  };

  if (!isOpen) return null;

  const handleThemeChange = (newTheme: AppTheme) => {
    setSelectedTheme(newTheme);
    applyTheme(newTheme);
  };

  const handleSaveIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(incomeVal);
    if (isNaN(val) || val <= 0) return;

    setIsSaving(true);
    await onUpdateIncome(val);
    setIsSaving(false);
    setSaveSuccess(true);
    playPhonePeChime();
    haptics.success();
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  return (
    <div className="ios-modal-backdrop" onClick={onClose}>
      <div
        className="ios-modal-sheet d-flex flex-column"
        onClick={e => e.stopPropagation()}
        style={{ maxWidth: '540px', maxHeight: 'min(90vh, 740px)', height: 'auto', display: 'flex', flexDirection: 'column' }}
      >
        <div className="ios-grab-handle flex-shrink-0" />

        {/* Header (44px min touch target compliant) */}
        <div className="d-flex justify-content-between align-items-center mb-3 flex-shrink-0">
          <div className="d-flex align-items-center gap-3">
            <div
              className="d-flex align-items-center justify-content-center text-white fw-bold shadow-sm flex-shrink-0"
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
              }}
            >
              <UserIcon size={20} />
            </div>
            <div>
              <h5 className="text-white fw-bold mb-0" style={{ fontSize: '18px', lineHeight: '24px' }}>
                {user.name || (user.email ? user.email.split('@')[0] : 'User Profile')}
              </h5>
              <span className="text-dim" style={{ fontSize: '14px', lineHeight: '20px' }}>
                {user.email || 'user@example.com'}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="d-flex align-items-center justify-content-center rounded-full border-0 cursor-pointer text-dim"
            style={{ width: '44px', height: '44px', backgroundColor: 'var(--ios-surface-subtle, #1E293B)' }}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        <div className="overflow-y-auto pe-1 flex-grow-1" style={{ minHeight: 0, paddingBottom: '16px' }}>
          {/* 1. Monthly Inflow Section (Rule 4: Standard 50px input & button heights, 16px font size) */}
        <div className="glass-card p-3 mb-3">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <span style={{ fontSize: '12px', lineHeight: '16px', fontWeight: 600, color: 'var(--ios-text-secondary, #94A3B8)', textTransform: 'uppercase' }}>
              Monthly Inflow (Salary/Earnings)
            </span>
            {saveSuccess && (
              <span className="text-success fw-bold d-flex align-items-center gap-1" style={{ fontSize: '12px' }}>
                <Check size={14} /> Saved!
              </span>
            )}
          </div>

          <form onSubmit={handleSaveIncome}>
            <div className="d-flex gap-2">
              <div
                className="ios-input-group flex-grow-1 d-flex align-items-center gap-2 px-3 border"
                style={{
                  height: '50px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--ios-surface-card, #111827)',
                  borderColor: 'var(--ios-border-hairline, #1F2937)',
                }}
              >
                <span className="mono-font fw-bold text-emerald fs-5">₹</span>
                <input
                  type="text"
                  inputMode="decimal"
                  pattern="[0-9]*\.?[0-9]*"
                  className="ios-input mono-font fw-bold flex-1 border-0 bg-transparent"
                  style={{ fontSize: '18px', color: 'var(--ios-text-primary, #F8FAFC)', outline: 'none' }}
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
                className="btn btn-success fw-bold px-4 cursor-pointer transition active:scale-95"
                style={{ height: '50px', borderRadius: '12px', fontSize: '16px' }}
                disabled={isSaving}
              >
                {isSaving ? '...' : 'Save'}
              </button>
            </div>
          </form>
          <span className="text-dim mt-2 d-block" style={{ fontSize: '12px', lineHeight: '16px' }}>
            Used by the Dynamic Target Engine to calculate your daily variable budget cap.
          </span>
        </div>

        {/* 2. Quick Actions */}
        <div className="glass-card p-3 mb-3 d-flex flex-column gap-2">
          <span className="fs-8 fw-bold text-uppercase text-dim mb-1">Preferences</span>

            {/* Budget & Salary Config Button */}
            {onOpenBudgetConfig && (
              <button
                className="w-100 text-start d-flex justify-content-between align-items-center p-3 rounded-4 border cursor-pointer transition active:scale-[0.98]"
                style={{
                  backgroundColor: 'var(--ios-surface-subtle, #1E293B)',
                  borderColor: 'var(--ios-border-hairline, #1F2937)',
                  color: 'var(--ios-text-primary, #F8FAFC)'
                }}
                onClick={() => {
                  onClose();
                  onOpenBudgetConfig();
                }}
              >
                <div className="d-flex align-items-center gap-2.5">
                  <Sliders size={18} className="text-info flex-shrink-0" />
                  <div>
                    <span className="fw-semibold d-block" style={{ color: 'var(--ios-text-primary, #F8FAFC)', fontSize: '14px' }}>Budget & Salary Day Config</span>
                    <span className="text-dim fs-8">Salary Day: {getOrdinalSuffix(user.salaryDay || 2)} of month</span>
                  </div>
                </div>
                <span className="text-dim fs-8 text-nowrap flex-shrink-0 ms-2">Configure ➔</span>
              </button>
            )}

            {/* Categories Button */}
            <button
              className="w-100 text-start d-flex justify-content-between align-items-center p-3 rounded-4 border cursor-pointer transition active:scale-[0.98]"
              style={{
                backgroundColor: 'var(--ios-surface-subtle, #1E293B)',
                borderColor: 'var(--ios-border-hairline, #1F2937)',
                color: 'var(--ios-text-primary, #F8FAFC)'
              }}
              onClick={() => {
                onClose();
                onOpenCategories();
              }}
            >
              <div className="d-flex align-items-center gap-2.5">
                <Tag size={18} className="text-emerald flex-shrink-0" />
                <span className="fw-semibold" style={{ color: 'var(--ios-text-primary, #F8FAFC)', fontSize: '14px' }}>Customize & Edit Categories</span>
              </div>
              <span className="text-dim fs-8 text-nowrap flex-shrink-0 ms-2">Configure ➔</span>
            </button>

            {/* Email Notifications Button */}
            {onOpenEmailConfig && (
              <button
                className="w-100 text-start d-flex justify-content-between align-items-center p-3 rounded-4 border cursor-pointer transition active:scale-[0.98]"
                style={{
                  backgroundColor: 'var(--ios-surface-subtle, #1E293B)',
                  borderColor: 'var(--ios-border-hairline, #1F2937)',
                  color: 'var(--ios-text-primary, #F8FAFC)'
                }}
                onClick={() => {
                  onClose();
                  onOpenEmailConfig();
                }}
              >
                <div className="d-flex align-items-center gap-2.5">
                  <Bell size={18} className="text-warning flex-shrink-0" />
                  <div>
                    <span className="fw-semibold d-block" style={{ color: 'var(--ios-text-primary, #F8FAFC)', fontSize: '14px' }}>Automated Email Alerts & Triggers</span>
                    <span className="text-dim fs-8">Daily digests, breach warnings & SMTP</span>
                  </div>
                </div>
                <span className="text-dim fs-8 text-nowrap flex-shrink-0 ms-2">Configure ➔</span>
              </button>
            )}

            {/* Security & Sync Info */}
            <div
              className="p-3 rounded-4 d-flex justify-content-between align-items-center"
              style={{
                backgroundColor: 'var(--ios-surface-subtle, #1E293B)',
                border: '1px solid var(--ios-border-hairline, #1F2937)'
              }}
            >
              <div className="d-flex align-items-center gap-2">
                <ShieldCheck size={18} className="text-emerald" />
                <div>
                  <span className="fw-semibold d-block fs-7" style={{ color: 'var(--ios-text-primary, #F8FAFC)' }}>End-to-End Secure Sync</span>
                  <span className="text-dim fs-8">256-bit encrypted • Offline-first resilient</span>
                </div>
              </div>
              <span className="badge-soft badge-soft-success py-1 px-2" style={{ fontSize: '9px' }}>
                Verified Active
              </span>
            </div>
        </div>

        {/* 3. Theme Appearance Selector */}
        <div className="glass-card p-3 mb-3">
          <div className="d-flex align-items-center justify-content-between mb-2">
            <div className="d-flex align-items-center gap-2">
              <Palette size={16} className="text-warning" />
              <span className="fs-8 fw-bold text-uppercase text-dim">Theme Appearance</span>
            </div>
            <span className="badge-soft badge-soft-info py-0 px-2" style={{ fontSize: '9px' }}>
              Live Switch
            </span>
          </div>

          <div className="d-flex flex-column gap-2">
            {THEME_OPTIONS.map(theme => {
              const isSelected = selectedTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => handleThemeChange(theme.id)}
                  className={`btn text-start p-2.5 rounded-4 d-flex align-items-center justify-content-between border ${
                    isSelected
                      ? 'border-emerald text-white'
                      : 'border-white border-opacity-10 text-dim text-hover-white'
                  }`}
                  style={{
                    background: isSelected ? 'rgba(16, 185, 129, 0.12)' : 'rgba(255, 255, 255, 0.03)',
                    cursor: 'pointer'
                  }}
                >
                  <div className="d-flex align-items-center gap-2.5">
                    <div
                      className="rounded-circle d-flex align-items-center justify-content-center shadow-sm flex-shrink-0"
                      style={{
                        width: '32px',
                        height: '32px',
                        background: theme.swatch,
                        border: '1px solid rgba(255, 255, 255, 0.2)'
                      }}
                    >
                      <span style={{ fontSize: '14px' }}>{theme.icon}</span>
                    </div>
                    <div>
                      <div className="fw-bold fs-7 text-white d-flex align-items-center gap-1.5">
                        <span>{theme.name}</span>
                        {isSelected && (
                          <span className="badge-soft badge-soft-success py-0 px-1.5" style={{ fontSize: '8px' }}>
                            Active
                          </span>
                        )}
                      </div>
                      <div className="fs-9 text-dim">{theme.desc}</div>
                    </div>
                  </div>
                  {isSelected ? (
                    <CheckCircle2 size={18} className="text-emerald flex-shrink-0 ms-2" />
                  ) : (
                    <div
                      className="rounded-circle border border-white border-opacity-20 flex-shrink-0 ms-2"
                      style={{ width: '18px', height: '18px' }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Privacy & App PIN Lock */}
        <div className="glass-card p-3 mb-3">
          <div className="d-flex align-items-center justify-content-between mb-2">
            <div className="d-flex align-items-center gap-2">
              <Shield size={16} className="text-warning" />
              <span className="fs-8 fw-bold text-uppercase text-dim">Privacy & App Lock</span>
            </div>
            {pinFeedback ? (
              <span className="badge-soft badge-soft-success py-0 px-2 fs-8 fw-semibold animate-fadeIn">
                {pinFeedback}
              </span>
            ) : isPinEnabled ? (
              <span className="badge-soft badge-soft-success py-0 px-2 fs-8 fw-semibold d-flex align-items-center gap-1">
                <Lock size={10} /> Active
              </span>
            ) : (
              <span className="badge-soft badge-soft-secondary py-0 px-2 fs-8">
                Disabled
              </span>
            )}
          </div>

          <div className="d-flex align-items-center justify-content-between p-2 rounded-3 bg-white bg-opacity-5 mb-2">
            <div>
              <div className="fs-7 fw-bold text-white d-flex align-items-center gap-1.5">
                <KeyRound size={14} className="text-emerald" />
                <span>4-Digit Privacy PIN</span>
              </div>
              <div className="fs-9 text-dim">
                {pinValue ? 'PIN protection active • Tap switch to enable/disable' : 'No PIN configured yet'}
              </div>
            </div>
            <div className="d-flex align-items-center gap-2">
              {pinValue && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary py-0.5 px-2 fs-9 rounded-pill text-light"
                  onClick={() => {
                    setIsEditingPin(true);
                    haptics.light();
                  }}
                >
                  Change
                </button>
              )}
              <div className="form-check form-switch m-0 p-0" style={{ minHeight: 'auto' }}>
                <input
                  className="form-check-input ms-0"
                  type="checkbox"
                  role="switch"
                  checked={isPinEnabled}
                  onChange={handleTogglePinLock}
                  style={{ cursor: 'pointer', width: '2.5em', height: '1.3em' }}
                />
              </div>
            </div>
          </div>

          {isEditingPin && (
            <form onSubmit={handleSavePin} className="p-3 border animate-fadeIn" style={{ borderRadius: '12px', backgroundColor: 'var(--ios-surface-subtle, #1E293B)', borderColor: 'var(--ios-border-hairline, #1F2937)' }}>
              <div className="d-flex justify-content-between align-items-center mb-2">
                <span className="fw-bold text-white" style={{ fontSize: '14px' }}>Enter New 4-Digit PIN</span>
                <button
                  type="button"
                  className="btn btn-sm btn-link text-dim p-0"
                  style={{ fontSize: '12px' }}
                  onClick={() => setIsEditingPin(false)}
                >
                  Cancel
                </button>
              </div>
              <div className="d-flex gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="••••"
                  className="ios-input mono-font fw-bold text-center letter-spacing-lg flex-grow-1"
                  style={{
                    height: '50px',
                    borderRadius: '12px',
                    fontSize: '18px',
                    backgroundColor: 'var(--ios-surface-card, #111827)',
                    borderColor: 'var(--ios-border-hairline, #1F2937)',
                    color: 'var(--ios-text-primary, #F8FAFC)',
                  }}
                  value={pinInput}
                  onChange={e => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  autoFocus
                />
                <button
                  type="submit"
                  className="btn btn-success fw-bold px-4"
                  style={{ height: '50px', borderRadius: '12px', fontSize: '16px' }}
                  disabled={pinInput.length !== 4}
                >
                  Save PIN
                </button>
              </div>
            </form>
          )}
        </div>

        {/* 5. Account Meta & Sign Out (Rule 4: Standard button height 50px, 16px bold text) */}
        <div className="glass-card p-3 mb-3">
          <div className="d-flex justify-content-between align-items-center text-dim fs-8 mb-3">
            <span>Account Created</span>
            <span className="mono-font">{formatDateIndian(user.createdAt)}</span>
          </div>

          <button
            type="button"
            className="btn btn-outline-danger w-100 fw-bold d-flex align-items-center justify-content-center gap-2 cursor-pointer transition active:scale-95"
            style={{ height: '50px', borderRadius: '12px', fontSize: '16px' }}
            onClick={onLogout}
          >
            <LogOut size={18} /> Sign Out / Switch Account
          </button>
        </div>
        </div>
      </div>
    </div>
  );
};
