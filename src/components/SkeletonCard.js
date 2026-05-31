import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet } from 'react-native';
import { colors, spacing, borderRadius, shadows } from '../utils/theme';

export default function SkeletonCard() {
  const opacity = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.3,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [opacity]);

  return (
    <View style={styles.card}>
      <View style={styles.accent} />
      <View style={styles.content}>
        <Animated.View style={[styles.titleBar, { opacity }]} />
        <View style={styles.metaRow}>
          <Animated.View style={[styles.metaBar, { opacity }]} />
          <Animated.View style={[styles.metaBarShort, { opacity }]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    flexDirection: 'row',
    overflow: 'hidden',
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  accent: {
    width: 4,
    backgroundColor: colors.border,
  },
  content: {
    flex: 1,
    padding: spacing.lg,
  },
  titleBar: {
    height: 20,
    width: '70%',
    backgroundColor: colors.surfaceAlt,
    borderRadius: borderRadius.sm,
    marginBottom: spacing.md,
  },
  metaRow: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  metaBar: {
    height: 16,
    width: 80,
    backgroundColor: colors.surfaceAlt,
    borderRadius: borderRadius.sm,
  },
  metaBarShort: {
    height: 16,
    width: 60,
    backgroundColor: colors.surfaceAlt,
    borderRadius: borderRadius.sm,
  },
});
