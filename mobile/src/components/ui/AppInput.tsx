import React, { useState } from 'react';
import {
  View,
  TextInput,
  TextInputProps,
  ViewStyle,
  StyleProp,
  NativeSyntheticEvent,
  TextInputFocusEventData,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  interpolateColor,
} from 'react-native-reanimated';
import { createStyleSheet, useStyles } from 'react-native-unistyles';
import { AppText } from './AppText';

export interface AppInputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  error?: string;
  leftElement?: React.ReactNode;
  rightElement?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
}

export const AppInput: React.FC<AppInputProps> = ({
  label,
  error,
  leftElement,
  rightElement,
  containerStyle,
  onFocus,
  onBlur,
  ...rest
}) => {
  const { styles, theme } = useStyles(stylesheet);
  const [isFocused, setIsFocused] = useState(false);
  const focusProgress = useSharedValue(0);

  const handleFocus = (e: NativeSyntheticEvent<TextInputFocusEventData>) => {
    setIsFocused(true);
    focusProgress.value = withTiming(1, { duration: 180 });
    onFocus?.(e);
  };

  const handleBlur = (e: NativeSyntheticEvent<TextInputFocusEventData>) => {
    setIsFocused(false);
    focusProgress.value = withTiming(0, { duration: 180 });
    onBlur?.(e);
  };

  const animatedBorderStyle = useAnimatedStyle(() => {
    if (error) {
      return {
        borderColor: theme.colors.danger,
      };
    }
    const borderColor = interpolateColor(
      focusProgress.value,
      [0, 1],
      [theme.colors.borderHairline, theme.colors.accentPrimary]
    );
    return {
      borderColor,
    };
  });

  return (
    <View style={[styles.wrapper, containerStyle]}>
      {label && (
        <AppText variant="caption" color={error ? 'danger' : isFocused ? 'accent' : 'secondary'} style={styles.label}>
          {label}
        </AppText>
      )}

      <Animated.View style={[styles.inputContainer, animatedBorderStyle]}>
        {leftElement && <View style={styles.adornment}>{leftElement}</View>}
        <TextInput
          placeholderTextColor={theme.colors.textMuted}
          style={styles.input}
          onFocus={handleFocus}
          onBlur={handleBlur}
          {...rest}
        />
        {rightElement && <View style={styles.adornment}>{rightElement}</View>}
      </Animated.View>

      {error ? (
        <AppText variant="caption" color="danger" style={styles.errorText}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
};

const stylesheet = createStyleSheet((theme) => ({
  wrapper: {
    marginBottom: theme.spacing.md,
  },
  label: {
    marginBottom: theme.spacing.xs,
    fontWeight: theme.typography.weights.medium,
  },
  inputContainer: {
    height: 52,
    borderRadius: theme.radii.md, // 14pt
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1.5,
    borderColor: theme.colors.borderHairline,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
  },
  input: {
    flex: 1,
    height: '100%',
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.base,
    fontFamily: undefined,
  },
  adornment: {
    marginHorizontal: theme.spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    marginTop: theme.spacing.xs,
    color: theme.colors.danger,
  },
}));
