import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { LayoutDashboard, ReceiptText, Plus, Landmark, PieChart } from 'lucide-react-native';
import { colors } from '../theme/colors';
import { haptics } from '../services/haptics';

export type TabType = 'dashboard' | 'ledger' | 'loans' | 'analytics';

interface Props {
  activeTab: TabType;
  onChangeTab: (tab: TabType) => void;
  onOpenQuickAdd: () => void;
}

export const BottomNavBar: React.FC<Props> = ({
  activeTab,
  onChangeTab,
  onOpenQuickAdd
}) => {
  return (
    <View style={styles.container}>
      <View style={styles.dock}>
        {/* Tab 1: Dashboard */}
        <TouchableOpacity
          style={styles.tabButton}
          activeOpacity={0.7}
          onPress={() => {
            haptics.light();
            onChangeTab('dashboard');
          }}
        >
          <LayoutDashboard
            size={20}
            color={activeTab === 'dashboard' ? colors.primary : colors.tabInactive}
          />
          <Text style={[styles.tabLabel, activeTab === 'dashboard' ? styles.tabLabelActive : null]}>
            Overview
          </Text>
        </TouchableOpacity>

        {/* Tab 2: Ledger */}
        <TouchableOpacity
          style={styles.tabButton}
          activeOpacity={0.7}
          onPress={() => {
            haptics.light();
            onChangeTab('ledger');
          }}
        >
          <ReceiptText
            size={20}
            color={activeTab === 'ledger' ? colors.primary : colors.tabInactive}
          />
          <Text style={[styles.tabLabel, activeTab === 'ledger' ? styles.tabLabelActive : null]}>
            Ledger
          </Text>
        </TouchableOpacity>

        {/* Center: Quick Add Button */}
        <View style={styles.centerFabWrap}>
          <TouchableOpacity
            style={styles.centerFab}
            activeOpacity={0.8}
            onPress={() => {
              haptics.medium();
              onOpenQuickAdd();
            }}
          >
            <Plus size={26} color="#FFFFFF" strokeWidth={2.8} />
          </TouchableOpacity>
        </View>

        {/* Tab 3: Loans / Debts */}
        <TouchableOpacity
          style={styles.tabButton}
          activeOpacity={0.7}
          onPress={() => {
            haptics.light();
            onChangeTab('loans');
          }}
        >
          <Landmark
            size={20}
            color={activeTab === 'loans' ? colors.primary : colors.tabInactive}
          />
          <Text style={[styles.tabLabel, activeTab === 'loans' ? styles.tabLabelActive : null]}>
            Debts
          </Text>
        </TouchableOpacity>

        {/* Tab 4: Insights */}
        <TouchableOpacity
          style={styles.tabButton}
          activeOpacity={0.7}
          onPress={() => {
            haptics.light();
            onChangeTab('analytics');
          }}
        >
          <PieChart
            size={20}
            color={activeTab === 'analytics' ? colors.primary : colors.tabInactive}
          />
          <Text style={[styles.tabLabel, activeTab === 'analytics' ? styles.tabLabelActive : null]}>
            Insights
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 24 : 14,
    left: 16,
    right: 16,
    alignItems: 'center'
  },
  dock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    maxWidth: 420,
    height: 62,
    backgroundColor: colors.tabBarBg,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: colors.tabBarBorder,
    paddingHorizontal: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 14,
    elevation: 8
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3
  },
  tabLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.tabInactive,
    letterSpacing: 0.2
  },
  tabLabelActive: {
    color: colors.primary
  },
  centerFabWrap: {
    width: 60,
    alignItems: 'center',
    justifyContent: 'center'
  },
  centerFab: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -22,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 6,
    borderWidth: 3,
    borderColor: colors.background
  }
});
