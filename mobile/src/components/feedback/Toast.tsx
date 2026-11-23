import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createStyleSheet, useStyles } from 'react-native-unistyles';
import { AppText } from '../ui/AppText';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastProps {
  message: string;
  type?: ToastType;
  duration?: number;
  onDismiss: () => void;
}

export const Toast: React.FC<ToastProps> = ({
  message,
  type = 'success',
  duration = 2500,
  onDismiss,
}) => {
  const { styles, theme } = useStyles(stylesheet);
  const insets = useSafeAreaInsets();
  const translateY = useSharedValue(-80);
  const opacity = useSharedValue(0);

  useEffect(() => {
    translateY.value = withSpring(0, { damping: 14, stiffness: 200 });
    opacity.value = withTiming(1, { duration: 200 });

    const timer = setTimeout(() => {
      opacity.value = withTiming(0, { duration: 200 });
      translateY.value = withTiming(-80, { duration: 200 }, () => {
        runOnJS(onDismiss)();
      });
    }, duration);

    return () => clearTimeout(timer);
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  const getBadgeColor = () => {
    switch (type) {
      case 'success':
        return theme.colors.success;
      case 'error':
        return theme.colors.danger;
      default:
        return theme.colors.accentPrimary;
    }
  };

  return (
    <Animated.View
      style={[
        styles.toastWrapper,
        { top: Math.max(insets.top + 10, 20) },
        animatedStyle,
      ]}
      pointerEvents="none"
    >
      <View style={[styles.toastCard, { borderLeftColor: getBadgeColor() }]}>
        <AppText variant="caption" bold color="primary">
          {message}
        </AppText>
      </View>
    </Animated.View>
  );
};

const stylesheet = createStyleSheet((theme) => ({
  toastWrapper: {
    position: 'absolute',
    left: theme.spacing.md,
    right: theme.spacing.md,
    zIndex: 9999,
    alignItems: 'center',
  },
  toastCard: {
    backgroundColor: theme.colors.surfaceCard,
    borderRadius: theme.radii.md,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.borderHairline,
    borderLeftWidth: 4,
    shadowColor: theme.isDark ? 'transparent' : 'rgba(0,0,0,0.18)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: theme.isDark ? 0 : 1,
    shadowRadius: 10,
    elevation: 6,
    maxWidth: 400,
    width: '100%',
  },
}));
