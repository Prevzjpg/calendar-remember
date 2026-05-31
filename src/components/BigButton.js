import React from 'react';
import { TouchableOpacity, Text, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, fontWeights, spacing, borderRadius, shadows } from '../utils/theme';

export default function BigButton({
  title,
  onPress,
  variant = 'primary', // 'primary' | 'secondary' | 'success' | 'outline'
  icon,
  iconName, // Ionicons name (preferred over emoji)
  style,
  disabled = false,
  size = 'large', // 'medium' | 'large'
}) {
  const getVariantStyles = () => {
    switch (variant) {
      case 'secondary':
        return {
          button: styles.secondaryButton,
          text: styles.secondaryText,
          iconColor: colors.primary,
        };
      case 'success':
        return {
          button: styles.successButton,
          text: styles.primaryText,
          iconColor: colors.white,
        };
      case 'outline':
        return {
          button: styles.outlineButton,
          text: styles.outlineText,
          iconColor: colors.textSecondary,
        };
      case 'primary':
      default:
        return {
          button: styles.primaryButton,
          text: styles.primaryText,
          iconColor: colors.white,
        };
    }
  };

  const variantStyles = getVariantStyles();
  const sizeStyles = size === 'medium' ? styles.mediumSize : styles.largeSize;

  return (
    <TouchableOpacity
      style={[
        styles.button,
        sizeStyles,
        variantStyles.button,
        disabled && styles.disabledButton,
        style,
      ]}
      onPress={onPress}
      activeOpacity={0.8}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled }}
    >
      {iconName ? (
        <Ionicons
          name={iconName}
          size={size === 'medium' ? 22 : 26}
          color={disabled ? colors.textMuted : variantStyles.iconColor}
          style={styles.iconSpacing}
        />
      ) : icon ? (
        <Text style={[styles.emoji, size === 'medium' && styles.emojiMedium]}>{icon}</Text>
      ) : null}
      <Text
        style={[
          styles.text,
          size === 'medium' && styles.textMedium,
          variantStyles.text,
          disabled && styles.disabledText,
        ]}
      >
        {title}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    ...shadows.md,
  },
  largeSize: {
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.xxl,
    minHeight: 72,
  },
  mediumSize: {
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xl,
    minHeight: 56,
  },
  primaryButton: {
    backgroundColor: colors.primary,
  },
  secondaryButton: {
    backgroundColor: colors.primaryLight,
  },
  successButton: {
    backgroundColor: colors.success,
  },
  outlineButton: {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.border,
    ...shadows.sm,
  },
  disabledButton: {
    backgroundColor: colors.surfaceAlt,
    opacity: 0.7,
    ...shadows.sm,
  },
  text: {
    fontSize: fonts.lg,
    fontWeight: fontWeights.semibold,
  },
  textMedium: {
    fontSize: fonts.md,
  },
  primaryText: {
    color: colors.textOnPrimary,
  },
  secondaryText: {
    color: colors.primaryDark,
  },
  outlineText: {
    color: colors.text,
  },
  disabledText: {
    color: colors.textMuted,
  },
  iconSpacing: {
    marginRight: spacing.sm,
  },
  emoji: {
    fontSize: 26,
    marginRight: spacing.sm,
  },
  emojiMedium: {
    fontSize: 22,
  },
});
