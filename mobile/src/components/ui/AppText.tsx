import React from 'react';
import { Text, TextProps, TextStyle } from 'react-native';
import { createStyleSheet, useStyles } from 'react-native-unistyles';

export type TextVariant = 'display' | 'title' | 'body' | 'caption' | 'metric';
export type TextColor = 'primary' | 'secondary' | 'muted' | 'accent' | 'success' | 'danger' | 'warning' | 'inverse';

export interface AppTextProps extends TextProps {
  variant?: TextVariant;
  color?: TextColor;
  numeric?: boolean;
  bold?: boolean;
  style?: TextStyle | TextStyle[];
  children: React.ReactNode;
}

export const AppText: React.FC<AppTextProps> = ({
  variant = 'body',
  color = 'primary',
  numeric = false,
  bold = false,
  style,
  children,
  ...rest
}) => {
  const { styles } = useStyles(stylesheet, {
    variant,
    color,
  });

  const isNumeric = numeric || variant === 'metric';

  return (
    <Text
      style={[
        styles.text,
        isNumeric && styles.tabularNums,
        bold && styles.bold,
        style,
      ]}
      {...rest}
    >
      {children}
    </Text>
  );
};

const stylesheet = createStyleSheet((theme) => ({
  text: {
    variants: {
      variant: {
        display: {
          fontSize: theme.typography.sizes.display,
          lineHeight: theme.typography.lineHeights.display,
          fontWeight: theme.typography.weights.bold,
          letterSpacing: -0.5,
        },
        title: {
          fontSize: theme.typography.sizes.lg,
          lineHeight: theme.typography.lineHeights.lg,
          fontWeight: theme.typography.weights.semibold,
          letterSpacing: -0.2,
        },
        body: {
          fontSize: theme.typography.sizes.base,
          lineHeight: theme.typography.lineHeights.base,
          fontWeight: theme.typography.weights.regular,
        },
        caption: {
          fontSize: theme.typography.sizes.xs,
          lineHeight: theme.typography.lineHeights.xs,
          fontWeight: theme.typography.weights.medium,
        },
        metric: {
          fontSize: theme.typography.sizes.xl,
          lineHeight: theme.typography.lineHeights.xl,
          fontWeight: theme.typography.weights.bold,
          letterSpacing: -0.3,
        },
      },
      color: {
        primary: {
          color: theme.colors.textPrimary,
        },
        secondary: {
          color: theme.colors.textSecondary,
        },
        muted: {
          color: theme.colors.textMuted,
        },
        accent: {
          color: theme.colors.accentPrimary,
        },
        success: {
          color: theme.colors.success,
        },
        danger: {
          color: theme.colors.danger,
        },
        warning: {
          color: theme.colors.warning,
        },
        inverse: {
          color: theme.colors.accentText,
        },
      },
    },
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  bold: {
    fontWeight: theme.typography.weights.bold,
  },
}));
