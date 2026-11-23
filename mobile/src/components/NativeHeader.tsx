import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Shield, Sparkles, User as UserIcon } from 'lucide-react-native';
import { colors } from '../theme/colors';
import { haptics } from '../services/haptics';

interface Props {
  userEmail?: string;
  isPinEnabled: boolean;
  onOpenProfile: () => void;
  onOpenPinLock: () => void;
  isSyncing?: boolean;
}

export const NativeHeader: React.FC<Props> = ({
  userEmail,
  isPinEnabled,
  onOpenProfile,
  onOpenPinLock,
  isSyncing = false
}) => {
  return (
    <View style={styles.container}>
      <View style={styles.brandRow}>
        <View style={styles.logoBadge}>
          <Sparkles size={16} color="#FFFFFF" />
        </View>
        <View>
          <Text style={styles.title}>FinTracker Pro</Text>
          <View style={styles.syncRow}>
            <View style={[styles.syncDot, isSyncing ? styles.syncDotActive : null]} />
            <Text style={styles.syncText}>{isSyncing ? 'Syncing...' : 'Live Cloud'}</Text>
          </View>
        </View>
      </View>

      <View style={styles.actionsRow}>
        {isPinEnabled && (
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => {
              haptics.light();
              onOpenPinLock();
            }}
            activeOpacity={0.7}
          >
            <Shield size={18} color={colors.primary} />
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.iconButton}
          onPress={() => {
            haptics.light();
            onOpenProfile();
          }}
          activeOpacity={0.7}
        >
          <UserIcon size={18} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.cardBorder,
    backgroundColor: colors.background
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  logoBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 4
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.3
  },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2
  },
  syncDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary
  },
  syncDotActive: {
    backgroundColor: colors.warning
  },
  syncText: {
    fontSize: 10,
    color: colors.textMuted,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center'
  }
});
