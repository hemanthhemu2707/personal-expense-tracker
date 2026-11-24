import React from 'react';
import {
  Sun,
  Moon,
  Monitor,
  Palette,
  Shield,
  Tag,
  Landmark,
  Sliders,
  Bell,
  LogOut,
  FolderLock,
  ChevronRight,
  User as UserIcon,
  CheckCircle2
} from 'lucide-react';
import { SemanticTheme, ThemeName } from '../../theme/tokens';
import { User, TargetMetrics, BankAccount } from '@expense-tracker/shared';

interface Props {
  theme: SemanticTheme;
  themePreference: 'light' | 'dark' | 'system';
  setThemePreference: (pref: 'light' | 'dark' | 'system') => void;
  user: User;
  metrics: TargetMetrics;
  bankAccounts: BankAccount[];
  onOpenCategories: () => void;
  onOpenBudgetConfig: () => void;
  onOpenEmailConfig: () => void;
  onOpenDocuments: () => void;
  onLockApp: () => void;
  onLogout: () => void;
}

export const AppearanceSettingsView: React.FC<Props> = ({
  theme,
  themePreference,
  setThemePreference,
  user,
  metrics,
  bankAccounts,
  onOpenCategories,
  onOpenBudgetConfig,
  onOpenEmailConfig,
  onOpenDocuments,
  onLockApp,
  onLogout,
}) => {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
        paddingBottom: '120px',
        width: '100%',
      }}
    >
      {/* View Header */}
      <div>
        <p
          style={{
            fontSize: '11px',
            fontWeight: 500,
            color: theme.textSecondary,
            margin: '0 0 2px 0',
          }}
        >
          Persisted Preferences
        </p>
        <h2
          style={{
            fontSize: '20px',
            fontWeight: 700,
            letterSpacing: '-0.02em',
            color: theme.textPrimary,
            margin: 0,
          }}
        >
          Appearance &amp; Settings
        </h2>
      </div>

      {/* User Account Profile Card */}
      <div
        style={{
          backgroundColor: theme.surfaceCard,
          border: `1px solid ${theme.borderHairline}`,
          borderRadius: '20px',
          padding: '14px 16px',
          boxShadow: theme.cardShadow,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '50%',
              backgroundColor: theme.accentSoft,
              color: theme.accentPrimary,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              fontSize: '15px',
              flexShrink: 0,
            }}
          >
            {user?.name ? user.name.slice(0, 2).toUpperCase() : 'FT'}
          </div>
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontSize: '14px',
                fontWeight: 700,
                color: theme.textPrimary,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {user?.name || 'FinTracker User'}
            </div>
            <div
              style={{
                fontSize: '11px',
                color: theme.textMuted,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {user?.email} • {(bankAccounts || []).length} Accounts
            </div>
          </div>
        </div>

        <span
          style={{
            fontSize: '10px',
            fontWeight: 600,
            padding: '3px 8px',
            borderRadius: '9999px',
            backgroundColor: `${theme.statusSuccess}18`,
            color: theme.statusSuccess,
            border: `1px solid ${theme.statusSuccess}33`,
            flexShrink: 0,
          }}
        >
          Active
        </span>
      </div>

      {/* 1. Active Theme Switcher */}
      <div
        style={{
          backgroundColor: theme.surfaceCard,
          border: `1px solid ${theme.borderHairline}`,
          borderRadius: '20px',
          padding: '16px',
          boxShadow: theme.cardShadow,
          width: '100%',
        }}
      >
        <div
          style={{
            fontSize: '12px',
            fontWeight: 600,
            color: theme.textPrimary,
            marginBottom: '10px',
          }}
        >
          Active Theme Mode
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '6px',
            padding: '4px',
            borderRadius: '14px',
            backgroundColor: theme.surfaceSubtle,
            width: '100%',
          }}
        >
          {[
            { id: 'light', label: 'Light', icon: Sun },
            { id: 'dark', label: 'Dark', icon: Moon },
            { id: 'system', label: 'System', icon: Monitor },
          ].map((opt) => {
            const Icon = opt.icon;
            const active = themePreference === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setThemePreference(opt.id as any)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '9px 12px',
                  borderRadius: '10px',
                  fontSize: '12px',
                  fontWeight: 600,
                  border: 'none',
                  cursor: 'pointer',
                  transition: 'all 0.18s ease',
                  backgroundColor: active ? theme.surfaceCard : 'transparent',
                  color: active ? theme.accentPrimary : theme.textSecondary,
                  boxShadow: active ? theme.cardShadow : 'none',
                  width: '100%',
                }}
              >
                <Icon size={14} />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Resolved Semantic Tokens Swatch Table */}
      <div
        style={{
          backgroundColor: theme.surfaceCard,
          border: `1px solid ${theme.borderHairline}`,
          borderRadius: '20px',
          padding: '16px',
          boxShadow: theme.cardShadow,
          width: '100%',
        }}
      >
        <div
          style={{
            fontSize: '12px',
            fontWeight: 600,
            color: theme.textPrimary,
            marginBottom: '12px',
          }}
        >
          Resolved Semantic Tokens
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%' }}>
          {[
            { token: 'bgCanvas', hex: theme.bgCanvas },
            { token: 'surfaceCard', hex: theme.surfaceCard },
            { token: 'surfaceSubtle', hex: theme.surfaceSubtle },
            { token: 'borderHairline', hex: theme.borderHairline },
            { token: 'accentPrimary', hex: theme.accentPrimary },
          ].map((item, idx, arr) => (
            <div
              key={item.token}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingBottom: idx === arr.length - 1 ? 0 : '8px',
                borderBottom: idx === arr.length - 1 ? 'none' : `1px solid ${theme.borderHairline}`,
                width: '100%',
              }}
            >
              <span
                style={{
                  fontFamily: 'var(--ios-mono)',
                  fontSize: '12px',
                  color: theme.textSecondary,
                  fontWeight: 500,
                }}
              >
                {item.token}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  style={{
                    fontFamily: 'var(--ios-mono)',
                    fontSize: '11px',
                    color: theme.textMuted,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {item.hex}
                </span>
                <span
                  style={{
                    width: '18px',
                    height: '18px',
                    borderRadius: '5px',
                    backgroundColor: item.hex,
                    border: `1px solid ${theme.borderHairline}`,
                    display: 'inline-block',
                    flexShrink: 0,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Financial & App Configuration Menu Rows */}
      <div
        style={{
          backgroundColor: theme.surfaceCard,
          border: `1px solid ${theme.borderHairline}`,
          borderRadius: '20px',
          padding: '16px',
          boxShadow: theme.cardShadow,
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          width: '100%',
        }}
      >
        <div
          style={{
            fontSize: '12px',
            fontWeight: 600,
            color: theme.textPrimary,
            marginBottom: '4px',
          }}
        >
          Financial Configuration
        </div>

        {[
          {
            label: 'Budget & Payday Cycle',
            desc: 'Cycle dates, targets & runway',
            icon: Sliders,
            action: onOpenBudgetConfig,
          },
          {
            label: 'Categories Management',
            desc: 'Custom tags, budgets & colors',
            icon: Tag,
            action: onOpenCategories,
          },
          {
            label: 'Document Vault & Receipts',
            desc: 'Encrypted bills & statements',
            icon: FolderLock,
            action: onOpenDocuments,
          },
          {
            label: 'Automated Email Alerts',
            desc: 'Scheduled digest & breach alerts',
            icon: Bell,
            action: onOpenEmailConfig,
          },
          {
            label: 'Lock App (PIN Protection)',
            desc: 'Security code on device resume',
            icon: Shield,
            action: onLockApp,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.action}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                width: '100%',
                padding: '11px 14px',
                borderRadius: '14px',
                backgroundColor: theme.surfaceSubtle,
                border: `1px solid ${theme.borderHairline}`,
                cursor: 'pointer',
                textAlign: 'left',
                transition: 'all 0.18s ease',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  minWidth: 0,
                  flex: 1,
                }}
              >
                <div
                  style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: '10px',
                    backgroundColor: theme.accentSoft,
                    color: theme.accentPrimary,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Icon size={16} />
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      fontSize: '13px',
                      fontWeight: 600,
                      color: theme.textPrimary,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {item.label}
                  </div>
                  <div
                    style={{
                      fontSize: '11px',
                      color: theme.textMuted,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {item.desc}
                  </div>
                </div>
              </div>

              <ChevronRight
                size={16}
                style={{ color: theme.textMuted, flexShrink: 0, marginLeft: '8px' }}
              />
            </button>
          );
        })}

        {/* Sign Out Button */}
        <button
          type="button"
          onClick={onLogout}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            width: '100%',
            minHeight: '46px',
            marginTop: '6px',
            padding: '12px 16px',
            borderRadius: '14px',
            border: `1px solid ${theme.statusDanger}40`,
            backgroundColor: `${theme.statusDanger}15`,
            color: theme.statusDanger,
            fontSize: '12px',
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'all 0.18s ease',
          }}
        >
          <LogOut size={15} />
          <span>Sign Out ({user?.email})</span>
        </button>
      </div>
    </div>
  );
};
