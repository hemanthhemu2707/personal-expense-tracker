import React, { useEffect } from 'react';
import { View, ViewStyle, StyleProp } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  interpolate,
} from 'react-native-reanimated';
import { createStyleSheet, useStyles } from 'react-native-unistyles';

export interface SkeletonCardProps {
  height?: number;
  style?: StyleProp<ViewStyle>;
}

export const SkeletonCard: React.FC<SkeletonCardProps> = ({
  height = 96,
  style,
}) => {
  const { styles } = useStyles(stylesheet);
  const opacity = useSharedValue(0.3);

  useEffect(() => {
    opacity.value = withRepeat(
      withTiming(0.75, { duration: 800 }),
      -1,
      true
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <View style={[styles.card, { height }, style]}>
      <Animated.View style={[styles.shimmer, animatedStyle]} />
    </View>
  );
};

const stylesheet = createStyleSheet((theme) => ({
  card: {
    backgroundColor: theme.colors.surfaceCard,
    borderRadius: theme.radii.lg, // 20pt Bento radius
    borderWidth: 1,
    borderColor: theme.colors.borderHairline,
    overflow: 'hidden',
    justifyContent: 'center',
    padding: theme.spacing.md,
  },
  shimmer: {
    flex: 1,
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: theme.radii.sm,
  },
}));
