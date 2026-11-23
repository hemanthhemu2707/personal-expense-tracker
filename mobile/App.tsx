import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { StatusBar } from 'expo-status-bar';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LayoutDashboard, Sliders } from 'lucide-react-native';
import { useStyles } from 'react-native-unistyles';
import { useSafeAreaInsets, SafeAreaProvider } from 'react-native-safe-area-context';

// 1. Initialize Unistyles 3.0 runtime before any component renders
import './src/theme/unistyles';

import { useAppStore } from './src/store/useAppStore';
import { PressableScale } from './src/components/ui/PressableScale';
import { AppText } from './src/components/ui/AppText';
import DashboardScreen from './src/app/(tabs)/index';
import SettingsScreen from './src/app/(tabs)/settings';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 1000 * 60 * 2,
    },
  },
});

function MainApp() {
  const { theme } = useStyles();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<'dashboard' | 'settings'>('dashboard');

  const themePreference = useAppStore((s) => s.themePreference);
  const setThemePreference = useAppStore((s) => s.setThemePreference);

  useEffect(() => {
    setThemePreference(themePreference);
  }, []);

  const handleTabSwitch = (tab: 'dashboard' | 'settings') => {
    if (tab !== activeTab) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setActiveTab(tab);
    }
  };

  return (
    <View style={[styles.appContainer, { backgroundColor: theme.colors.bgCanvas }]}>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />

      {/* Screen Content */}
      <View style={styles.screenContainer}>
        {activeTab === 'dashboard' ? <DashboardScreen /> : <SettingsScreen />}
      </View>

      {/* Custom Blurred Floating Bottom Tab Bar */}
      <View
        style={[
          styles.tabBarWrapper,
          {
            bottom: Math.max(insets.bottom, 12),
            backgroundColor: theme.isDark ? 'rgba(17, 24, 39, 0.88)' : 'rgba(255, 255, 255, 0.88)',
            borderColor: theme.colors.borderHairline,
            shadowColor: theme.isDark ? 'transparent' : 'rgba(0, 0, 0, 0.12)',
          },
        ]}
      >
        {Platform.OS === 'ios' && (
          <BlurView
            intensity={80}
            tint={theme.isDark ? 'dark' : 'light'}
            style={StyleSheet.absoluteFill}
          />
        )}

        <PressableScale
          onPress={() => handleTabSwitch('dashboard')}
          style={[styles.tabButton, activeTab === 'dashboard' && styles.tabButtonActive]}
        >
          <LayoutDashboard
            size={20}
            color={activeTab === 'dashboard' ? theme.colors.accentPrimary : theme.colors.textMuted}
          />
          <AppText
            variant="caption"
            bold={activeTab === 'dashboard'}
            color={activeTab === 'dashboard' ? 'accent' : 'muted'}
            style={styles.tabLabel}
          >
            Dashboard
          </AppText>
        </PressableScale>

        <PressableScale
          onPress={() => handleTabSwitch('settings')}
          style={[styles.tabButton, activeTab === 'settings' && styles.tabButtonActive]}
        >
          <Sliders
            size={20}
            color={activeTab === 'settings' ? theme.colors.accentPrimary : theme.colors.textMuted}
          />
          <AppText
            variant="caption"
            bold={activeTab === 'settings'}
            color={activeTab === 'settings' ? 'accent' : 'muted'}
            style={styles.tabLabel}
          >
            Settings
          </AppText>
        </PressableScale>
      </View>
    </View>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <BottomSheetModalProvider>
            <MainApp />
          </BottomSheetModalProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  appContainer: {
    flex: 1,
    position: 'relative',
  },
  screenContainer: {
    flex: 1,
  },
  tabBarWrapper: {
    position: 'absolute',
    left: 20,
    right: 20,
    height: 64,
    borderRadius: 28,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 12,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 8,
    overflow: 'hidden',
    zIndex: 1000,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: 20,
  },
  tabButtonActive: {
    backgroundColor: 'rgba(99, 102, 241, 0.08)',
  },
  tabLabel: {
    marginTop: 2,
    fontSize: 11,
  },
});
