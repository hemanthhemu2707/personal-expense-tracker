import React from 'react';
import { View, ViewStyle, StyleProp } from 'react-native';
import { FlashList, FlashListProps } from '@shopify/flash-list';
import { createStyleSheet, useStyles } from 'react-native-unistyles';
import { AppText } from './AppText';

export interface SmartListProps<T> extends Omit<FlashListProps<T>, 'ItemSeparatorComponent'> {
  isLoading?: boolean;
  skeletonCount?: number;
  renderSkeleton?: () => React.ReactElement;
  emptyTitle?: string;
  emptySubtitle?: string;
  emptyIcon?: React.ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
}

export function SmartList<T>({
  data,
  renderItem,
  isLoading = false,
  skeletonCount = 4,
  renderSkeleton,
  emptyTitle = 'No records found',
  emptySubtitle = 'Transactions and records will appear here.',
  emptyIcon,
  estimatedItemSize = 72,
  contentContainerStyle,
  ...rest
}: SmartListProps<T>) {
  const { styles } = useStyles(stylesheet);

  const Separator = () => <View style={styles.separator} />;

  if (isLoading && renderSkeleton) {
    return (
      <View style={[styles.skeletonContainer, contentContainerStyle]}>
        {Array.from({ length: skeletonCount }).map((_, index) => (
          <React.Fragment key={`skeleton-${index}`}>
            {renderSkeleton()}
            {index < skeletonCount - 1 && <Separator />}
          </React.Fragment>
        ))}
      </View>
    );
  }

  const renderEmptyComponent = () => {
    return (
      <View style={styles.emptyContainer}>
        {emptyIcon && <View style={styles.emptyIconWrapper}>{emptyIcon}</View>}
        <AppText variant="title" bold style={styles.emptyTitle}>
          {emptyTitle}
        </AppText>
        <AppText variant="caption" color="muted" style={styles.emptySubtitle}>
          {emptySubtitle}
        </AppText>
      </View>
    );
  };

  return (
    <FlashList
      data={data}
      renderItem={renderItem}
      estimatedItemSize={estimatedItemSize}
      ItemSeparatorComponent={Separator}
      ListEmptyComponent={!isLoading ? renderEmptyComponent : undefined}
      contentContainerStyle={contentContainerStyle}
      showsVerticalScrollIndicator={false}
      {...rest}
    />
  );
}

const stylesheet = createStyleSheet((theme) => ({
  separator: {
    height: theme.spacing.md, // 16pt item separator
  },
  skeletonContainer: {
    paddingVertical: theme.spacing.sm,
  },
  emptyContainer: {
    paddingVertical: theme.spacing.xxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIconWrapper: {
    marginBottom: theme.spacing.sm,
    opacity: 0.8,
  },
  emptyTitle: {
    marginBottom: theme.spacing.xs,
    textAlign: 'center',
  },
  emptySubtitle: {
    textAlign: 'center',
    maxWidth: 240,
  },
}));
