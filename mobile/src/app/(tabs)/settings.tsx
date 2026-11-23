import React, { useState } from 'react';
import { View } from 'react-native';
import { Sun, Moon, Smartphone, ShieldCheck, User, Wallet, Check } from 'lucide-react-native';
import { createStyleSheet, useStyles } from 'react-native-unistyles';

import { ScreenContainer } from '../../components/ui/ScreenContainer';
import { AppText } from '../../components/ui/AppText';
import { BentoCard } from '../../components/ui/BentoCard';
import { PressableScale } from '../../components/ui/PressableScale';
import { AppInput } from '../../components/ui/AppInput';
import { AppButton } from '../../components/ui/AppButton';
import { Toast } from '../../components/feedback/Toast';
import { useAppStore, ThemePreference } from '../../store/useAppStore';

export default function SettingsScreen() {
  const { styles, theme } = useStyles(stylesheet);
  const user = useAppStore((s) => s.user);
  const themePreference = useAppStore((s) => s.themePreference);
  const setThemePreference = useAppStore((s) => s.setThemePreference);
  const updateUserIncome = useAppStore((s) => s.updateUserIncome);

  const [incomeVal, setIncomeVal] = useState(user?.monthlyIncome?.toString() || '75000');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const handleSelectTheme = (pref: ThemePreference) => {
    setThemePreference(pref);
    setToastMessage(`Theme updated to ${pref.toUpperCase()}`);
  };

  const handleSaveIncome = () => {
    const num = parseFloat(incomeVal);
    if (!isNaN(num) && num > 0) {
      updateUserIncome(num);
      setToastMessage(`Monthly income updated to ₹${num.toLocaleString('en-IN')}`);
    }
  };

  const themeOptions: { key: ThemePreference; label: string; icon: any }[] = [
    { key: 'light', label: 'Light', icon: Sun },
    { key: 'dark', label: 'Dark', icon: Moon },
    { key: 'system', label: 'System', icon: Smartphone },
  ];

  return (
    <ScreenContainer scrollable contentContainerStyle={styles.container}>
      {toastMessage && (
        <Toast
          message={toastMessage}
          type="info"
          onDismiss={() => setToastMessage(null)}
        />
      )}

      {/* Header */}
      <View style={styles.header}>
        <AppText variant="title" bold>
          App Preferences
        </AppText>
        <AppText variant="caption" color="muted">
          Zero-runtime theming & user settings
        </AppText>
      </View>

      {/* 1. Live Zero-Runtime Theme Switcher Bento Card */}
      <BentoCard style={styles.sectionCard}>
        <AppText variant="body" bold style={styles.cardTitle}>
          Interface Appearance
        </AppText>
        <AppText variant="caption" color="muted" style={styles.cardDesc}>
          Native Nitro C++ engine switches themes without React re-renders.
        </AppText>

        <View style={styles.themeOptionsRow}>
          {themeOptions.map((opt) => {
            const isSelected = themePreference === opt.key;
            const Icon = opt.icon;

            return (
              <PressableScale
                key={opt.key}
                onPress={() => handleSelectTheme(opt.key)}
                style={[
                  styles.themeOptionPill,
                  isSelected && styles.themeOptionPillActive,
                ]}
              >
                <Icon
                  size={18}
                  color={isSelected ? theme.colors.accentPrimary : theme.colors.textMuted}
                />
                <AppText
                  variant="caption"
                  bold={isSelected}
                  color={isSelected ? 'accent' : 'secondary'}
                  style={styles.themeOptionText}
                >
                  {opt.label}
                </AppText>
                {isSelected && (
                  <View style={styles.activeCheckDot}>
                    <Check size={12} color={theme.colors.accentPrimary} />
                  </View>
                )}
              </PressableScale>
            );
          })}
        </View>
      </BentoCard>

      {/* 2. Monthly Inflow & Budget Target Configuration */}
      <BentoCard style={styles.sectionCard}>
        <AppText variant="body" bold style={styles.cardTitle}>
          Monthly Salary & Inflow
        </AppText>
        <AppText variant="caption" color="muted" style={styles.cardDesc}>
          Powers your daily burn rate, safe-to-spend gauge, and runway calculations.
        </AppText>

        <AppInput
          label="Net Take-Home Salary (₹)"
          placeholder="75000"
          keyboardType="numeric"
          value={incomeVal}
          onChangeText={setIncomeVal}
          leftElement={
            <AppText variant="title" bold color="accent">
              ₹
            </AppText>
          }
        />

        <AppButton
          label="Save Inflow Target"
          variant="secondary"
          onPress={handleSaveIncome}
        />
      </BentoCard>

      {/* 3. Security & App Info */}
      <BentoCard style={styles.sectionCard}>
        <View style={styles.securityRow}>
          <ShieldCheck size={20} color={theme.colors.success} />
          <View style={styles.securityText}>
            <AppText variant="body" bold>
              Local-First & Offline Ready
            </AppText>
            <AppText variant="caption" color="muted">
              Persisted synchronously with MMKV high-speed engine. Zero startup lag.
            </AppText>
          </View>
        </View>
      </BentoCard>
    </ScreenContainer>
  );
}

const stylesheet = createStyleSheet((theme) => ({
  container: {
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.sm,
    paddingBottom: 100,
  },
  header: {
    marginBottom: theme.spacing.md,
  },
  sectionCard: {
    marginBottom: theme.spacing.md,
  },
  cardTitle: {
    marginBottom: 2,
  },
  cardDesc: {
    marginBottom: theme.spacing.md,
  },
  themeOptionsRow: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
  },
  themeOptionPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.xs,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.borderHairline,
  },
  themeOptionPillActive: {
    borderColor: theme.colors.accentPrimary,
    backgroundColor: theme.isDark ? 'rgba(99, 102, 241, 0.12)' : 'rgba(79, 70, 229, 0.08)',
  },
  themeOptionText: {
    marginLeft: 2,
  },
  activeCheckDot: {
    marginLeft: 2,
  },
  securityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  securityText: {
    flex: 1,
  },
}));
