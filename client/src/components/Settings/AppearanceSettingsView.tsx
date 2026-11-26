import React, { useState, useEffect } from 'react';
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
  CheckCircle2,
  Sparkles,
  Volume2,
  VolumeX,
  Smartphone,
  Lock,
  KeyRound
} from 'lucide-react';
import { SemanticTheme, ThemeName } from '../../theme/tokens';
import { User, TargetMetrics, BankAccount } from '@expense-tracker/shared';
import {
  getSavedBranding,
  saveBranding,
  resetBranding,
  AppBrandingConfig,
  BRANDING_COLORS,
  PRESET_SYMBOLS,
  PRESET_NAMES
} from '../../services/brandingService';
import {
  getSavedNotificationConfig,
  saveNotificationConfig,
  requestNotificationPermission,
  getNotificationPermissionStatus,
  sendTestNotification,
  registerServiceWorkerAndSyncPush,
  NotificationConfig
} from '../../services/notificationService';
import { haptics } from '../../utils/haptics';
import { playPhonePeChime } from '../../services/phonepeAudio';

interface Props {
  theme: SemanticTheme;
  themePreference: string;
  setThemePreference: (pref: any) => void;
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
  // 1. App Branding State
  const [branding, setBranding] = useState<AppBrandingConfig>(() => getSavedBranding());
  const [appNameInput, setAppNameInput] = useState(branding.name);
  const [appSymbolInput, setAppSymbolInput] = useState(branding.symbol);
  const [selectedColorKey, setSelectedColorKey] = useState(branding.colorKey);
  const [brandingSavedNotice, setBrandingSavedNotice] = useState<string | null>(null);

  // 2. Notifications State
  const [notifConfig, setNotifConfig] = useState<NotificationConfig>(() => getSavedNotificationConfig());
  const [permStatus, setPermStatus] = useState<NotificationPermission | 'unsupported'>(() => getNotificationPermissionStatus());
  const [customMinutesInput, setCustomMinutesInput] = useState<string>(() => notifConfig.intervalMinutes.toString());
  const [testNotifNotice, setTestNotifNotice] = useState<string | null>(null);

  // Listen for external branding changes
  useEffect(() => {
    const handleBrandingChange = (e: any) => {
      const cfg: AppBrandingConfig = e.detail;
      setBranding(cfg);
      setAppNameInput(cfg.name);
      setAppSymbolInput(cfg.symbol);
      setSelectedColorKey(cfg.colorKey);
    };
    window.addEventListener('fintracker_branding_changed', handleBrandingChange);
    return () => window.removeEventListener('fintracker_branding_changed', handleBrandingChange);
  }, []);

  const currentGradient = BRANDING_COLORS[selectedColorKey]?.gradient || BRANDING_COLORS.emerald.gradient;
  const currentShadow = BRANDING_COLORS[selectedColorKey]?.shadow || 'none';

  // Branding handlers
  const handleSaveBranding = () => {
    haptics.success();
    playPhonePeChime();
    const finalName = appNameInput.trim() || 'FinTracker';
    const finalSymbol = appSymbolInput.trim() || '₹';
    const newConfig: AppBrandingConfig = {
      name: finalName,
      symbol: finalSymbol,
      colorKey: selectedColorKey,
      gradient: currentGradient,
    };
    saveBranding(newConfig);
    setBranding(newConfig);
    setBrandingSavedNotice(`Branding saved! App renamed to "${finalName}" with "${finalSymbol}" icon.`);
    setTimeout(() => setBrandingSavedNotice(null), 3000);
  };

  const handleResetBranding = () => {
    haptics.medium();
    const def = resetBranding();
    setBranding(def);
    setAppNameInput(def.name);
    setAppSymbolInput(def.symbol);
    setSelectedColorKey(def.colorKey);
    setBrandingSavedNotice('Restored default FinTracker branding.');
    setTimeout(() => setBrandingSavedNotice(null), 3000);
  };

  // Notification handlers
  const handleToggleNotification = async () => {
    haptics.light();
    const nextEnabled = !notifConfig.enabled;

    if (nextEnabled && permStatus !== 'granted') {
      const granted = await requestNotificationPermission();
      setPermStatus(getNotificationPermissionStatus());
      if (!granted) {
        setTestNotifNotice('Note: In-App notifications will work. Allow browser permissions for OS lock screen push.');
        setTimeout(() => setTestNotifNotice(null), 4000);
      }
    }

    const updated: NotificationConfig = { ...notifConfig, enabled: nextEnabled };
    setNotifConfig(updated);
    saveNotificationConfig(updated);

    if (nextEnabled) {
      registerServiceWorkerAndSyncPush(appNameInput || 'FinTracker').catch(() => {});
    }
  };

  const handleSetInterval = (minutes: number) => {
    haptics.light();
    const updated: NotificationConfig = { ...notifConfig, intervalMinutes: minutes };
    setNotifConfig(updated);
    setCustomMinutesInput(minutes.toString());
    saveNotificationConfig(updated);
    registerServiceWorkerAndSyncPush(appNameInput || 'FinTracker').catch(() => {});
  };

  const handleToggleSound = () => {
    haptics.light();
    const updated: NotificationConfig = { ...notifConfig, soundEnabled: !notifConfig.soundEnabled };
    setNotifConfig(updated);
    saveNotificationConfig(updated);
  };

  const handleToggleVibrate = () => {
    haptics.light();
    const updated: NotificationConfig = { ...notifConfig, vibrateEnabled: !notifConfig.vibrateEnabled };
    setNotifConfig(updated);
    saveNotificationConfig(updated);
  };

  const handleRequestPermission = async () => {
    haptics.medium();
    const granted = await requestNotificationPermission();
    setPermStatus(getNotificationPermissionStatus());
    if (granted) {
      setTestNotifNotice('Push permissions granted successfully!');
    } else {
      setTestNotifNotice('Permission not granted. Ensure browser notifications are enabled in device settings.');
    }
    setTimeout(() => setTestNotifNotice(null), 3500);
  };

  const handleSendTestNotification = async () => {
    haptics.success();
    playPhonePeChime();
    setTestNotifNotice('Sending test notification...');
    await sendTestNotification(appNameInput || 'FinTracker');
    setTestNotifNotice('Notification dispatched! Check your notification tray / screen banner.');
    setTimeout(() => setTestNotifNotice(null), 3500);
  };

  // 4-Digit Security PIN State
  const [isPinEnabled, setIsPinEnabled] = useState(() => {
    return localStorage.getItem('finTracker_app_lock_enabled') === 'true';
  });
  const [pinValue, setPinValue] = useState<string | null>(() => {
    return localStorage.getItem('finTracker_app_lock_pin');
  });
  const [isEditingPin, setIsEditingPin] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinNotice, setPinNotice] = useState<string | null>(null);

  const handleTogglePinSwitch = () => {
    haptics.light();
    if (!pinValue) {
      setIsEditingPin(true);
      return;
    }
    const nextState = !isPinEnabled;
    setIsPinEnabled(nextState);
    localStorage.setItem('finTracker_app_lock_enabled', nextState ? 'true' : 'false');
    setPinNotice(nextState ? 'PIN Lock Enabled' : 'PIN Lock Disabled');
    setTimeout(() => setPinNotice(null), 2500);
  };

  const handleSavePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.length === 4) {
      haptics.success();
      localStorage.setItem('finTracker_app_lock_pin', pinInput);
      localStorage.setItem('finTracker_app_lock_enabled', 'true');
      setPinValue(pinInput);
      setIsPinEnabled(true);
      setIsEditingPin(false);
      setPinInput('');
      setPinNotice('4-Digit PIN Saved!');
      setTimeout(() => setPinNotice(null), 3000);
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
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
              {user?.name || `${branding.name} User`}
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
            fontSize: '11px',
            fontWeight: 600,
            padding: '4px 10px',
            borderRadius: '9999px',
            backgroundColor: `${theme.statusSuccess}20`,
            color: theme.statusSuccess,
            border: `1px solid ${theme.statusSuccess}40`,
            flexShrink: 0,
            whiteSpace: 'nowrap',
          }}
        >
          Active
        </span>
      </div>

      {/* 1. BRANDING & APP ICON CUSTOMIZER CARD */}
      <div
        style={{
          backgroundColor: theme.surfaceCard,
          border: `1px solid ${theme.borderHairline}`,
          borderRadius: '24px',
          padding: '18px 16px',
          boxShadow: theme.cardShadow,
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        <div className="d-flex align-items-center justify-content-between gap-2">
          <div className="min-w-0 flex-1">
            <div style={{ fontSize: '14px', fontWeight: 700, color: theme.textPrimary, lineHeight: '20px' }}>
              Application Identity &amp; App Icon
            </div>
            <div style={{ fontSize: '12px', color: theme.textSecondary, marginTop: '2px', lineHeight: '16px' }}>
              Custom name, icon &amp; branding colors
            </div>
          </div>
          <span
            className="flex-shrink-0"
            style={{
              fontSize: '11px',
              fontWeight: 600,
              padding: '4px 10px',
              borderRadius: '9999px',
              backgroundColor: theme.name === 'light' ? `${theme.accentPrimary}18` : `${theme.accentPrimary}35`,
              border: `1px solid ${theme.accentPrimary}60`,
              color: theme.name === 'light' ? theme.accentPrimary : '#FFFFFF',
              whiteSpace: 'nowrap',
            }}
          >
            Live Customizer
          </span>
        </div>

        {/* Live App Icon & Header Preview Box */}
        <div
          style={{
            backgroundColor: theme.surfaceSubtle,
            border: `1px solid ${theme.borderHairline}`,
            borderRadius: '16px',
            padding: '12px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '14px',
                background: currentGradient,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#FFFFFF',
                fontSize: '22px',
                fontWeight: 700,
                boxShadow: currentShadow,
                transition: 'all 0.2s ease',
                flexShrink: 0,
              }}
            >
              {appSymbolInput}
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: '15px',
                  fontWeight: 700,
                  color: theme.textPrimary,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {appNameInput || 'FinTracker'}
              </div>
              <div style={{ fontSize: '11px', color: theme.statusSuccess, fontWeight: 500 }}>
                ● Active Mobile Branding
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetBranding}
            style={{
              border: 'none',
              background: 'transparent',
              fontSize: '11px',
              color: theme.textMuted,
              cursor: 'pointer',
              textDecoration: 'underline',
              flexShrink: 0,
            }}
          >
            Reset Default
          </button>
        </div>

        {/* 1. App Name Input */}
        <div>
          <label style={{ fontSize: '11px', fontWeight: 600, color: theme.textSecondary, marginBottom: '6px', display: 'block' }}>
            Application Name
          </label>
          <input
            type="text"
            className="form-control"
            value={appNameInput}
            onChange={(e) => setAppNameInput(e.target.value)}
            placeholder="FinTracker"
            style={{
              height: '46px',
              borderRadius: '12px',
              backgroundColor: theme.surfaceSubtle,
              borderColor: theme.borderHairline,
              color: theme.textPrimary,
              fontSize: '14px',
              fontWeight: 600,
            }}
          />
          {/* Quick preset chips */}
          <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', marginTop: '8px' }} className="no-scrollbar">
            {PRESET_NAMES.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => {
                  setAppNameInput(name);
                  haptics.light();
                }}
                style={{
                  padding: '4px 10px',
                  borderRadius: '9999px',
                  border: `1px solid ${appNameInput === name ? theme.accentPrimary : theme.borderHairline}`,
                  backgroundColor: appNameInput === name ? `${theme.accentPrimary}20` : theme.surfaceSubtle,
                  color: appNameInput === name ? theme.accentPrimary : theme.textSecondary,
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {name}
              </button>
            ))}
          </div>
        </div>

        {/* 2. App Icon Symbol Picker */}
        <div>
          <label style={{ fontSize: '11px', fontWeight: 600, color: theme.textSecondary, marginBottom: '6px', display: 'block' }}>
            App Icon Symbol / Glyph
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(36px, 1fr))', gap: '6px' }}>
            {PRESET_SYMBOLS.map((sym) => (
              <button
                key={sym}
                type="button"
                onClick={() => {
                  setAppSymbolInput(sym);
                  haptics.light();
                }}
                style={{
                  height: '38px',
                  borderRadius: '12px',
                  border: `1.5px solid ${appSymbolInput === sym ? theme.accentPrimary : theme.borderHairline}`,
                  backgroundColor: appSymbolInput === sym ? `${theme.accentPrimary}25` : theme.surfaceSubtle,
                  color: theme.textPrimary,
                  fontSize: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'transform 0.15s ease',
                }}
              >
                {sym}
              </button>
            ))}
          </div>
          {/* Custom symbol input */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '10px' }}>
            <span style={{ fontSize: '11px', color: theme.textMuted }}>Or type custom symbol/emoji:</span>
            <input
              type="text"
              maxLength={3}
              value={appSymbolInput}
              onChange={(e) => setAppSymbolInput(e.target.value || '₹')}
              placeholder="e.g. 🦁 or ₹"
              style={{
                width: '80px',
                height: '40px',
                textAlign: 'center',
                borderRadius: '10px',
                backgroundColor: theme.surfaceSubtle,
                border: `1px solid ${theme.borderHairline}`,
                color: theme.textPrimary,
                fontSize: '16px',
                fontWeight: 700,
              }}
            />
          </div>
        </div>

        {/* 3. App Icon Color Gradient */}
        <div>
          <label style={{ fontSize: '11px', fontWeight: 600, color: theme.textSecondary, marginBottom: '6px', display: 'block' }}>
            App Icon Gradient Theme
          </label>
          <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', padding: '4px 0' }} className="no-scrollbar">
            {Object.entries(BRANDING_COLORS).map(([key, item]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setSelectedColorKey(key as any);
                  haptics.light();
                }}
                title={item.label}
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  background: item.gradient,
                  border: selectedColorKey === key ? `3px solid ${theme.textPrimary}` : '2px solid transparent',
                  boxShadow: selectedColorKey === key ? item.shadow : 'none',
                  cursor: 'pointer',
                  flexShrink: 0,
                  transform: selectedColorKey === key ? 'scale(1.12)' : 'scale(1)',
                  transition: 'all 0.18s ease',
                }}
              />
            ))}
          </div>
        </div>

        {/* Save Branding Action Button */}
        <button
          type="button"
          onClick={handleSaveBranding}
          style={{
            height: '46px',
            borderRadius: '14px',
            backgroundColor: theme.accentPrimary,
            color: '#FFFFFF',
            border: 'none',
            fontSize: '13px',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            marginTop: '4px',
            boxShadow: `0 4px 14px ${theme.accentPrimary}40`,
            transition: 'all 0.18s ease',
          }}
        >
          <CheckCircle2 size={16} />
          <span>Save &amp; Apply App Branding</span>
        </button>

        {brandingSavedNotice && (
          <div
            style={{
              fontSize: '11px',
              fontWeight: 600,
              color: theme.statusSuccess,
              textAlign: 'center',
            }}
          >
            ✓ {brandingSavedNotice}
          </div>
        )}
      </div>

      {/* 2. CONFIGURABLE PUSH & IN-APP NOTIFICATIONS CARD */}
      <div
        style={{
          backgroundColor: theme.surfaceCard,
          border: `1px solid ${theme.borderHairline}`,
          borderRadius: '24px',
          padding: '18px 16px',
          boxShadow: theme.cardShadow,
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        <div className="d-flex align-items-center justify-content-between">
          <div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: theme.textPrimary }}>
              Push &amp; In-App Notifications
            </div>
            <div style={{ fontSize: '11px', color: theme.textMuted }}>
              Automated reminders, spending velocity &amp; daily cap alerts
            </div>
          </div>

          {/* Master Toggle */}
          <div
            onClick={handleToggleNotification}
            style={{
              width: '48px',
              height: '28px',
              borderRadius: '14px',
              backgroundColor: notifConfig.enabled ? theme.statusSuccess : theme.surfaceSubtle,
              border: `1px solid ${theme.borderHairline}`,
              position: 'relative',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              flexShrink: 0,
            }}
          >
            <div
              style={{
                width: '22px',
                height: '22px',
                borderRadius: '50%',
                backgroundColor: '#FFFFFF',
                position: 'absolute',
                top: '2px',
                left: notifConfig.enabled ? '23px' : '2px',
                transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
              }}
            />
          </div>
        </div>

        {/* Permission Status Banner */}
        <div
          style={{
            padding: '11px 14px',
            borderRadius: '14px',
            backgroundColor: theme.surfaceSubtle,
            border: `1px solid ${theme.borderHairline}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <Bell size={18} style={{ color: notifConfig.enabled ? theme.statusSuccess : theme.textMuted, flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '12px', fontWeight: 600, color: theme.textPrimary }}>
                {permStatus === 'granted'
                  ? 'Push Permission Active'
                  : permStatus === 'denied'
                  ? 'Notifications Blocked in Browser'
                  : 'Push Permission Required'}
              </div>
              <div style={{ fontSize: '10px', color: theme.textMuted }}>
                {permStatus === 'granted'
                  ? 'Delivers lock screen push & dynamic banners'
                  : 'Tap to grant OS notification permissions'}
              </div>
            </div>
          </div>

          {permStatus !== 'granted' && (
            <button
              type="button"
              onClick={handleRequestPermission}
              style={{
                padding: '6px 12px',
                borderRadius: '10px',
                backgroundColor: theme.accentPrimary,
                color: '#FFFFFF',
                fontSize: '11px',
                fontWeight: 600,
                border: 'none',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              Grant
            </button>
          )}
        </div>

        {/* Real Mobile Background Delivery & iPhone PWA Notice */}
        <div
          style={{
            padding: '10px 12px',
            borderRadius: '12px',
            backgroundColor: `${theme.accentPrimary}10`,
            border: `1px solid ${theme.accentPrimary}30`,
            fontSize: '11px',
            lineHeight: '1.45',
            color: theme.textSecondary,
          }}
        >
          <div style={{ fontWeight: 700, color: theme.accentPrimary, marginBottom: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span>☁️ Server-Synced &amp; Background Web Push</span>
          </div>
          <div>
            Reminders are stored in device storage &amp; synced with the backend Push Manager. To receive alerts on iPhone while the app is closed, open Safari, tap Share [↑] &amp; select <strong>&quot;Add to Home Screen&quot;</strong>.
          </div>
        </div>

        {/* Notification Frequency / Interval Selector */}
        <div>
          <div className="d-flex align-items-center justify-content-between mb-2">
            <label style={{ fontSize: '11px', fontWeight: 600, color: theme.textSecondary }}>
              Reminder Interval
            </label>
            <span style={{ fontSize: '11px', fontWeight: 700, color: theme.accentPrimary }}>
              Every {notifConfig.intervalMinutes} min
            </span>
          </div>

          {/* Preset Buttons: 5 min, 10 min, 15 min, 30 min, 1 hr, 3 hr */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginBottom: '8px' }}>
            {[
              { label: '5 min', val: 5 },
              { label: '10 min', val: 10 },
              { label: '15 min', val: 15 },
              { label: '30 min', val: 30 },
              { label: '1 hour', val: 60 },
              { label: '3 hours', val: 180 },
            ].map((p) => {
              const isSelected = notifConfig.intervalMinutes === p.val;
              return (
                <button
                  key={p.val}
                  type="button"
                  onClick={() => handleSetInterval(p.val)}
                  style={{
                    padding: '8px 10px',
                    borderRadius: '10px',
                    fontSize: '12px',
                    fontWeight: 600,
                    border: `1px solid ${isSelected ? theme.accentPrimary : theme.borderHairline}`,
                    backgroundColor: isSelected ? `${theme.accentPrimary}20` : theme.surfaceSubtle,
                    color: isSelected ? theme.accentPrimary : theme.textSecondary,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {/* Custom Minutes Input */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 12px',
              borderRadius: '12px',
              backgroundColor: theme.surfaceSubtle,
              border: `1px solid ${theme.borderHairline}`,
            }}
          >
            <span style={{ fontSize: '11px', color: theme.textSecondary }}>Or set custom interval:</span>
            <input
              type="number"
              min={1}
              max={1440}
              value={customMinutesInput}
              onChange={(e) => {
                setCustomMinutesInput(e.target.value);
                const n = parseInt(e.target.value, 10);
                if (n > 0) handleSetInterval(n);
              }}
              style={{
                width: '64px',
                height: '32px',
                borderRadius: '8px',
                backgroundColor: theme.surfaceCard,
                border: `1px solid ${theme.borderHairline}`,
                color: theme.textPrimary,
                fontSize: '13px',
                fontWeight: 700,
                textAlign: 'center',
              }}
            />
            <span style={{ fontSize: '11px', color: theme.textMuted }}>minutes</span>
          </div>
        </div>

        {/* Audio Chime and Device Haptic Toggles */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
          <button
            type="button"
            onClick={handleToggleSound}
            style={{
              padding: '10px 12px',
              borderRadius: '12px',
              backgroundColor: notifConfig.soundEnabled ? `${theme.accentPrimary}15` : theme.surfaceSubtle,
              border: `1px solid ${notifConfig.soundEnabled ? theme.accentPrimary : theme.borderHairline}`,
              color: notifConfig.soundEnabled ? theme.accentPrimary : theme.textSecondary,
              fontSize: '11px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              cursor: 'pointer',
            }}
          >
            {notifConfig.soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            <span>Sound ({notifConfig.soundEnabled ? 'ON' : 'OFF'})</span>
          </button>

          <button
            type="button"
            onClick={handleToggleVibrate}
            style={{
              padding: '10px 12px',
              borderRadius: '12px',
              backgroundColor: notifConfig.vibrateEnabled ? `${theme.accentPrimary}15` : theme.surfaceSubtle,
              border: `1px solid ${notifConfig.vibrateEnabled ? theme.accentPrimary : theme.borderHairline}`,
              color: notifConfig.vibrateEnabled ? theme.accentPrimary : theme.textSecondary,
              fontSize: '11px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              cursor: 'pointer',
            }}
          >
            <Smartphone size={14} />
            <span>Haptics ({notifConfig.vibrateEnabled ? 'ON' : 'OFF'})</span>
          </button>
        </div>

        {/* "Send Test Notification Now" Instant Action */}
        <button
          type="button"
          onClick={handleSendTestNotification}
          style={{
            height: '46px',
            borderRadius: '14px',
            backgroundColor: `${theme.statusSuccess}18`,
            border: `1px solid ${theme.statusSuccess}40`,
            color: theme.statusSuccess,
            fontSize: '13px',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            transition: 'all 0.18s ease',
          }}
        >
          <Bell size={16} />
          <span>🚀 Send Test Notification Now</span>
        </button>

        {testNotifNotice && (
          <div
            style={{
              fontSize: '11px',
              fontWeight: 600,
              color: theme.statusSuccess,
              textAlign: 'center',
              padding: '4px',
            }}
          >
            ✓ {testNotifNotice}
          </div>
        )}
      </div>

      {/* 3. ACTIVE THEME SWITCHER */}
      <div
        style={{
          backgroundColor: theme.surfaceCard,
          border: `1px solid ${theme.borderHairline}`,
          borderRadius: '24px',
          padding: '18px 16px',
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
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: '6px',
            padding: '4px',
            borderRadius: '14px',
            backgroundColor: theme.surfaceSubtle,
            width: '100%',
          }}
        >
          {[
            { id: 'phonepe', label: 'PhonePe', icon: Sparkles },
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
                onClick={() => {
                  haptics.light();
                  setThemePreference(opt.id as any);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '5px',
                  padding: '9px 6px',
                  borderRadius: '10px',
                  fontSize: '11.5px',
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
                <Icon size={13} />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. APP SECURITY & 4-DIGIT PIN LOCK */}
      <div
        style={{
          backgroundColor: theme.surfaceCard,
          border: `1px solid ${theme.borderHairline}`,
          borderRadius: '24px',
          padding: '18px 16px',
          boxShadow: theme.cardShadow,
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          width: '100%',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '10px',
                backgroundColor: theme.accentSoft,
                color: theme.accentPrimary,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Lock size={16} />
            </div>
            <div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: theme.textPrimary }}>
                App Security &amp; PIN Lock
              </div>
              <div style={{ fontSize: '11px', color: theme.textMuted }}>
                {isPinEnabled ? '4-Digit PIN protection active' : 'PIN protection currently disabled'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {pinNotice && (
              <span style={{ fontSize: '11px', fontWeight: 600, color: theme.statusSuccess }}>
                {pinNotice}
              </span>
            )}
            <div className="form-check form-switch m-0 p-0" style={{ minHeight: 'auto' }}>
              <input
                className="form-check-input ms-0"
                type="checkbox"
                role="switch"
                checked={isPinEnabled}
                onChange={handleTogglePinSwitch}
                style={{ cursor: 'pointer', width: '2.5em', height: '1.3em' }}
                title="Toggle PIN Lock"
              />
            </div>
          </div>
        </div>

        {/* Action row: Set/Change PIN & Lock App Now */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
          <button
            type="button"
            onClick={() => {
              haptics.light();
              setIsEditingPin(true);
            }}
            style={{
              padding: '10px 12px',
              borderRadius: '12px',
              backgroundColor: theme.surfaceSubtle,
              border: `1px solid ${theme.borderHairline}`,
              color: theme.textPrimary,
              fontSize: '11.5px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              cursor: 'pointer',
            }}
          >
            <KeyRound size={14} style={{ color: theme.accentPrimary }} />
            <span>{pinValue ? 'Change PIN' : 'Set 4-Digit PIN'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              haptics.medium();
              onLockApp();
            }}
            style={{
              padding: '10px 12px',
              borderRadius: '12px',
              backgroundColor: theme.accentSoft,
              border: `1px solid ${theme.accentPrimary}40`,
              color: theme.accentPrimary,
              fontSize: '11.5px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              cursor: 'pointer',
            }}
          >
            <Lock size={14} />
            <span>Lock App Now</span>
          </button>
        </div>

        {isEditingPin && (
          <form
            onSubmit={handleSavePin}
            style={{
              padding: '12px',
              borderRadius: '14px',
              backgroundColor: theme.surfaceSubtle,
              border: `1px solid ${theme.borderHairline}`,
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: theme.textPrimary }}>
                Enter New 4-Digit Security PIN
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsEditingPin(false);
                  setPinInput('');
                }}
                style={{
                  background: 'transparent',
                  border: 'none',
                  fontSize: '11px',
                  color: theme.textMuted,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                placeholder="••••"
                value={pinInput}
                onChange={e => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                autoFocus
                style={{
                  flex: 1,
                  height: '42px',
                  borderRadius: '10px',
                  border: `1px solid ${theme.borderHairline}`,
                  backgroundColor: theme.surfaceCard,
                  color: theme.textPrimary,
                  fontSize: '18px',
                  textAlign: 'center',
                  letterSpacing: '8px',
                  outline: 'none',
                }}
              />
              <button
                type="submit"
                disabled={pinInput.length !== 4}
                style={{
                  padding: '0 16px',
                  height: '42px',
                  borderRadius: '10px',
                  backgroundColor: pinInput.length === 4 ? theme.accentPrimary : theme.surfaceSubtle,
                  border: 'none',
                  color: pinInput.length === 4 ? '#FFFFFF' : theme.textMuted,
                  fontWeight: 600,
                  fontSize: '12px',
                  cursor: pinInput.length === 4 ? 'pointer' : 'not-allowed',
                }}
              >
                Save PIN
              </button>
            </div>
          </form>
        )}
      </div>

      {/* 5. FINANCIAL & APP CONFIGURATION MENU ROWS */}
      <div
        style={{
          backgroundColor: theme.surfaceCard,
          border: `1px solid ${theme.borderHairline}`,
          borderRadius: '24px',
          padding: '18px 16px',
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
