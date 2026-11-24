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
  FolderLock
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
    <div className="space-y-4 pb-24">
      <div>
        <p className="text-xs mb-0.5" style={{ color: theme.textSecondary }}>
          Persisted Preferences
        </p>
        <h2 className="text-xl font-bold mb-0" style={{ color: theme.textPrimary }}>
          Appearance &amp; Settings
        </h2>
      </div>

      {/* 1. Active Theme Switcher */}
      <div
        className="p-4 rounded-2xl border"
        style={{
          backgroundColor: theme.surfaceCard,
          borderColor: theme.borderHairline,
          boxShadow: theme.cardShadow,
        }}
      >
        <div className="text-xs font-semibold mb-2.5" style={{ color: theme.textPrimary }}>
          Active Theme Mode
        </div>

        <div
          className="grid grid-cols-3 p-1 rounded-xl gap-1"
          style={{ backgroundColor: theme.surfaceSubtle }}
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
                className="py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition border-0 cursor-pointer"
                style={{
                  backgroundColor: active ? theme.surfaceCard : 'transparent',
                  color: active ? theme.accentPrimary : theme.textSecondary,
                  boxShadow: active ? theme.cardShadow : 'none',
                }}
              >
                <Icon size={14} />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Resolved Semantic Tokens */}
      <div
        className="p-4 rounded-2xl border"
        style={{
          backgroundColor: theme.surfaceCard,
          borderColor: theme.borderHairline,
          boxShadow: theme.cardShadow,
        }}
      >
        <div className="text-xs font-semibold mb-3" style={{ color: theme.textPrimary }}>
          Resolved Semantic Tokens
        </div>

        <div className="space-y-2.5">
          {[
            { token: 'bgCanvas', hex: theme.bgCanvas },
            { token: 'surfaceCard', hex: theme.surfaceCard },
            { token: 'surfaceSubtle', hex: theme.surfaceSubtle },
            { token: 'borderHairline', hex: theme.borderHairline },
            { token: 'accentPrimary', hex: theme.accentPrimary },
          ].map((item) => (
            <div key={item.token} className="flex items-center justify-between text-xs">
              <span className="font-mono" style={{ color: theme.textSecondary }}>
                {item.token}
              </span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px]" style={{ color: theme.textMuted }}>
                  {item.hex}
                </span>
                <span
                  className="w-4 h-4 rounded-md border"
                  style={{
                    backgroundColor: item.hex,
                    borderColor: theme.borderHairline,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Financial & App Controls */}
      <div
        className="p-4 rounded-2xl border space-y-2"
        style={{
          backgroundColor: theme.surfaceCard,
          borderColor: theme.borderHairline,
          boxShadow: theme.cardShadow,
        }}
      >
        <div className="text-xs font-semibold mb-2" style={{ color: theme.textPrimary }}>
          Financial Configuration
        </div>

        {[
          { label: 'Budget & Payday Cycle', icon: Sliders, action: onOpenBudgetConfig },
          { label: 'Categories Management', icon: Tag, action: onOpenCategories },
          { label: 'Document Vault & Receipts', icon: FolderLock, action: onOpenDocuments },
          { label: 'Automated Email Alerts', icon: Bell, action: onOpenEmailConfig },
          { label: 'Lock App (PIN Protection)', icon: Shield, action: onLockApp },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.action}
              className="w-full p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition active:scale-[0.99]"
              style={{
                backgroundColor: theme.surfaceSubtle,
                borderColor: theme.borderHairline,
                color: theme.textPrimary,
              }}
            >
              <div className="flex items-center gap-2.5 text-xs font-medium">
                <Icon size={15} style={{ color: theme.accentPrimary }} />
                <span>{item.label}</span>
              </div>
              <span style={{ color: theme.textMuted }}>›</span>
            </button>
          );
        })}

        {/* Sign Out Button */}
        <button
          type="button"
          onClick={onLogout}
          className="w-full mt-2 p-2.5 rounded-xl border flex items-center justify-center gap-2 text-xs font-semibold cursor-pointer transition active:scale-[0.99]"
          style={{
            backgroundColor: `${theme.statusDanger}15`,
            borderColor: `${theme.statusDanger}40`,
            color: theme.statusDanger,
          }}
        >
          <LogOut size={14} />
          <span>Sign Out ({user?.email})</span>
        </button>
      </div>
    </div>
  );
};
