import React, { useState } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity } from 'react-native';
import { Shield, Delete, X } from 'lucide-react-native';
import { colors } from '../theme/colors';
import { haptics } from '../services/haptics';

interface Props {
  visible: boolean;
  correctPin: string;
  onSuccess: () => void;
  onCancel?: () => void;
  isSetupMode?: boolean;
  onSetNewPin?: (newPin: string) => void;
}

export const PinLockModal: React.FC<Props> = ({
  visible,
  correctPin,
  onSuccess,
  onCancel,
  isSetupMode = false,
  onSetNewPin
}) => {
  const [enteredPin, setEnteredPin] = useState('');
  const [errorShake, setErrorShake] = useState(false);

  const handleKeyPress = (num: string) => {
    if (enteredPin.length >= 4) return;
    haptics.light();
    const nextPin = enteredPin + num;
    setEnteredPin(nextPin);

    if (nextPin.length === 4) {
      if (isSetupMode) {
        haptics.success();
        onSetNewPin?.(nextPin);
        setEnteredPin('');
      } else if (nextPin === correctPin) {
        haptics.success();
        setEnteredPin('');
        onSuccess();
      } else {
        haptics.error();
        setErrorShake(true);
        setTimeout(() => {
          setEnteredPin('');
          setErrorShake(false);
        }, 600);
      }
    }
  };

  const handleDelete = () => {
    if (enteredPin.length > 0) {
      haptics.light();
      setEnteredPin(prev => prev.slice(0, -1));
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent>
      <View style={styles.backdrop}>
        <View style={styles.container}>
          {onCancel && (
            <TouchableOpacity style={styles.closeBtn} onPress={onCancel}>
              <X size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          )}

          <View style={styles.iconWrap}>
            <Shield size={32} color={colors.primary} />
          </View>

          <Text style={styles.title}>
            {isSetupMode ? 'Create 4-Digit Security PIN' : 'FinTracker App Lock'}
          </Text>
          <Text style={styles.subtitle}>
            {isSetupMode ? 'Enter a 4-digit PIN for biometric / app lock' : 'Enter your 4-digit PIN to unlock ledger'}
          </Text>

          {/* Dots */}
          <View style={[styles.dotsRow, errorShake ? styles.dotsRowError : null]}>
            {[0, 1, 2, 3].map(idx => (
              <View
                key={idx}
                style={[
                  styles.dot,
                  enteredPin.length > idx ? styles.dotFilled : null,
                  errorShake ? styles.dotError : null
                ]}
              />
            ))}
          </View>

          {/* Keypad */}
          <View style={styles.keypad}>
            {[
              ['1', '2', '3'],
              ['4', '5', '6'],
              ['7', '8', '9'],
              ['', '0', 'del']
            ].map((row, rIdx) => (
              <View key={rIdx} style={styles.keyRow}>
                {row.map((item, cIdx) => {
                  if (item === '') {
                    return <View key={cIdx} style={styles.keyEmpty} />;
                  }
                  if (item === 'del') {
                    return (
                      <TouchableOpacity
                        key={cIdx}
                        style={styles.keyButton}
                        activeOpacity={0.7}
                        onPress={handleDelete}
                      >
                        <Delete size={22} color={colors.textSecondary} />
                      </TouchableOpacity>
                    );
                  }
                  return (
                    <TouchableOpacity
                      key={cIdx}
                      style={styles.keyButton}
                      activeOpacity={0.7}
                      onPress={() => handleKeyPress(item)}
                    >
                      <Text style={styles.keyText}>{item}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  container: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center'
  },
  closeBtn: {
    alignSelf: 'flex-end',
    padding: 8
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primaryGlow,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 6
  },
  subtitle: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    marginBottom: 24
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 36
  },
  dotsRowError: {
    transform: [{ translateX: -4 }]
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    backgroundColor: 'transparent'
  },
  dotFilled: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  dotError: {
    backgroundColor: colors.danger,
    borderColor: colors.danger
  },
  keypad: {
    width: '100%',
    gap: 14
  },
  keyRow: {
    flexDirection: 'row',
    justifyContent: 'space-around'
  },
  keyButton: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center'
  },
  keyEmpty: {
    width: 68,
    height: 68
  },
  keyText: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text
  }
});
