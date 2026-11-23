import React from 'react';
import { View, ViewStyle, StyleProp } from 'react-native';
import { createStyleSheet, useStyles } from 'react-native-unistyles';
import { PressableScale } from './PressableScale';

export type BentoCardVariant = 'default' | 'elevated' | 'interactive';

export interface BentoCardProps {
  variant?: BentoCardVariant;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  children: React.ReactNode;
}

export const BentoCard: React.FC<BentoCardProps> = ({
  variant = 'default',
  style,
  onPress,
  children,
}) => {
  const { styles } = useStyles(stylesheet, {
    variant,
  });

  if (variant === 'interactive' || onPress) {
    return (
      <PressableScale onPress={onPress} style={[styles.card, style]}>
        {children}
      </PressableScale>
    );
  }

  return <View style={[styles.card, style]}>{children}</View>;
};

const stylesheet = createStyleSheet((theme) => ({
  card: {
    backgroundColor: theme.colors.surfaceCard,
    borderRadius: theme.radii.lg, // 20pt
    padding: theme.spacing.md, // 16pt
    borderWidth: 1,
    borderColor: theme.colors.borderHairline,
    overflow: 'hidden',

    variants: {
      variant: {
        default: {
          shadowColor: theme.isDark ? 'transparent' : theme.colors.shadowColor,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: theme.isDark ? 0 : 1,
          shadowRadius: 12,
          elevation: theme.isDark ? 0 : 2,
        },
        elevated: {
          backgroundColor: theme.isDark ? theme.colors.surfaceSubtle : theme.colors.surfaceCard,
          shadowColor: theme.isDark ? 'transparent' : 'rgba(15, 23, 42, 0.12)',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: theme.isDark ? 0 : 1,
          shadowRadius: 16,
          elevation: theme.isDark ? 0 : 4,
        },
        interactive: {
          shadowColor: theme.isDark ? 'transparent' : theme.colors.shadowColor,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: theme.isDark ? 0 : 1,
          shadowRadius: 12,
          elevation: theme.isDark ? 0 : 2,
        },
      },
    },
  },
}));
