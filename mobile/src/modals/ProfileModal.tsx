import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  Switch,
  ScrollView,
  Alert
} from 'react-native';
import { X, Shield, DollarSign, Cloud, LogOut, Check } from 'lucide-react-native';
import { colors } from '../theme/colors';
import { formatINR } from '../services/currency';
import { haptics } from '../services/haptics';
import { storage, DEFAULT_API_URL } from '../services/storage';
import { api } from '../services/api';
import { User } from '../types';

interface Props {
  visible: boolean;
  user: User | null;
  onClose: () => void;
  isPinEnabled: boolean;
  onTogglePin: (enabled: boolean) => void;
  onRequestSetPin: () => void;
  onLogout: () => void;
  onRefreshData: () => void;
}

export const ProfileModal: React.FC<Props> = ({
  visible,
  user,
  onClose,
  isPinEnabled,
  onTogglePin,
  onRequestSetPin,
  onLogout,
  onRefreshData
}) => {
  const [monthlyIncome, setMonthlyIncome] = useState(user?.monthlyIncome?.toString() || '98000');
  const [apiUrl, setApiUrl] = useState(DEFAULT_API_URL);
  const [isSaving, setIsSaving] = useState(false);

  React.useEffect(() => {
    storage.getApiUrl().then(url => setApiUrl(url));
  }, []);

  const handleSaveIncome = async () => {
    const inc = parseFloat(monthlyIncome);
    if (isNaN(inc) || inc <= 0) return;
    setIsSaving(true);
    try {
      await api.updateMonthlyIncome(inc);
      haptics.success();
      onRefreshData();
      Alert.alert('Success', `Monthly income updated to ${formatINR(inc)}`);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not update income');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveApiUrl = async () => {
    await storage.setApiUrl(apiUrl.trim());
    haptics.success();
    Alert.alert('Server Endpoint', 'API URL updated. Refreshing data...');
    onRefreshData();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.dragHandle} />

          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Account & Settings</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            {/* User Info Card */}
            <View style={styles.card}>
              <Text style={styles.userEmail}>{user?.email || 'user@example.com'}</Text>
              <Text style={styles.userRole}>FinTracker Pro Account</Text>
            </View>

            {/* Security PIN Lock Section */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.cardHeaderLeft}>
                  <Shield size={18} color={colors.primary} />
                  <Text style={styles.cardTitle}>App Security PIN</Text>
                </View>
                <Switch
                  value={isPinEnabled}
                  onValueChange={val => {
                    haptics.light();
                    onTogglePin(val);
                  }}
                  trackColor={{ false: 'rgba(255,255,255,0.1)', true: colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <Text style={styles.cardDesc}>
                Require 4-digit PIN every time the app opens or resumes from background.
              </Text>

              {isPinEnabled && (
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => {
                    haptics.light();
                    onRequestSetPin();
                  }}
                >
                  <Text style={styles.actionBtnText}>Change 4-Digit PIN</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Monthly Income Budget */}
            <View style={styles.card}>
              <View style={styles.cardHeaderLeft}>
                <DollarSign size={18} color={colors.info} />
                <Text style={styles.cardTitle}>Monthly Income</Text>
              </View>
              <Text style={styles.cardDesc}>
                Base income used for dynamic daily and weekly spending budgets.
              </Text>

              <View style={styles.inputRow}>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={monthlyIncome}
                  onChangeText={setMonthlyIncome}
                  placeholder="98000"
                  placeholderTextColor={colors.textMuted}
                />
                <TouchableOpacity
                  style={styles.saveBtn}
                  onPress={handleSaveIncome}
                  disabled={isSaving}
                >
                  <Check size={16} color="#FFFFFF" />
                  <Text style={styles.saveBtnText}>{isSaving ? '...' : 'Save'}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Cloud Server URL */}
            <View style={styles.card}>
              <View style={styles.cardHeaderLeft}>
                <Cloud size={18} color={colors.warning} />
                <Text style={styles.cardTitle}>Server API Endpoint</Text>
              </View>
              <Text style={styles.cardDesc}>
                Points to cloud production or your local LAN backend.
              </Text>

              <View style={styles.inputCol}>
                <TextInput
                  style={styles.inputFull}
                  value={apiUrl}
                  onChangeText={setApiUrl}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <View style={styles.urlBtnRow}>
                  <TouchableOpacity
                    style={styles.presetBtn}
                    onPress={() => setApiUrl(DEFAULT_API_URL)}
                  >
                    <Text style={styles.presetBtnText}>Vercel Cloud</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.saveBtnSmall} onPress={handleSaveApiUrl}>
                    <Text style={styles.saveBtnText}>Update</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Logout */}
            <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
              <LogOut size={16} color={colors.danger} />
              <Text style={styles.logoutText}>Sign Out & Lock App</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'flex-end'
  },
  sheet: {
    backgroundColor: colors.backgroundElevated,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    maxHeight: '85%',
    paddingBottom: 24
  },
  dragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignSelf: 'center',
    marginTop: 8,
    marginBottom: 8
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 10
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text
  },
  closeBtn: {
    padding: 6
  },
  body: {
    paddingHorizontal: 16
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 12,
    marginBottom: 10,
    gap: 8
  },
  userEmail: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text
  },
  userRole: {
    fontSize: 11,
    color: colors.primaryLight,
    fontWeight: '600'
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  cardTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.text
  },
  cardDesc: {
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 16
  },
  actionBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
    marginTop: 4
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8
  },
  input: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: colors.text,
    fontWeight: '700'
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 16,
    justifyContent: 'center'
  },
  saveBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF'
  },
  inputCol: {
    gap: 8
  },
  inputFull: {
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12,
    color: colors.text
  },
  urlBtnRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  presetBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  presetBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary
  },
  saveBtnSmall: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 6
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.dangerGlow,
    borderRadius: 12,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    marginTop: 6,
    marginBottom: 20
  },
  logoutText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.dangerLight
  }
});
