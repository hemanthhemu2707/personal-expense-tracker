import React from 'react';
import {
  ActivityIndicator,
  View,
  ViewStyle,
  StyleProp,
} from 'react-native';
import { createStyleSheet, useStyles } from 'react-native-unistyles';
import { PressableScale } from './PressableScale';
import { AppText } from './AppText';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export interface AppButtonProps {
  label: string;
  variant?: ButtonVariant;
  isLoading?: boolean;
  disabled?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

export const AppButton: React.FC<AppButtonProps> = ({
  label,
  variant = 'primary',
  isLoading = false,
  disabled = false,
  leftIcon,
  rightIcon,
  onPress,
  style,
}) => {
  const { styles, theme } = useStyles(stylesheet, {
    variant,
  });

  const getTextColor = () => {
    switch (variant) {
      case 'primary':
        return 'inverse';
      case 'danger':
        return 'inverse';
      case 'secondary':
        return 'primary';
      case 'ghost':
        return 'accent';
      default:
        return 'inverse';
    }
  };

  const getSpinnerColor = () => {
    switch (variant) {
      case 'primary':
      case 'danger':
        return theme.colors.accentText;
      default:
        return theme.colors.accentPrimary;
    }
  };

  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || isLoading}
      style={[
        styles.button,
        (disabled || isLoading) && styles.disabled,
        style,
      ]}
    >
      {isLoading ? (
        <ActivityIndicator size="small" color={getSpinnerColor()} />
      ) : (
        <View style={styles.contentRow}>
          {leftIcon && <View style={styles.iconContainer}>{leftIcon}</View>}
          <AppText
            variant="body"
            bold
            color={getTextColor()}
            style={styles.label}
          >
            {label}
          </AppText>
          {rightIcon && <View style={styles.iconContainer}>{rightIcon}</View>}
        </View>
      )}
    </PressableScale>
  );
};

const stylesheet = createStyleSheet((theme) => ({
  button: {
    height: 48,
    borderRadius: theme.radii.md, // 14pt
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.md,

    variants: {
      variant: {
        primary: {
          backgroundColor: theme.colors.accentPrimary,
        },
        secondary: {
          backgroundColor: theme.colors.surfaceSubtle,
          borderWidth: 1,
          borderColor: theme.colors.borderHairline,
        },
        ghost: {
          backgroundColor: 'transparent',
        },
        danger: {
          backgroundColor: theme.colors.danger,
        },
      },
    },
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconContainer: {
    marginHorizontal: theme.spacing.xs,
  },
  label: {
    letterSpacing: -0.2,
  },
  disabled: {
    opacity: 0.5,
  },
}));
