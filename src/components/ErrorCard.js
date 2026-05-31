import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, fontWeights, spacing, borderRadius, shadows } from '../utils/theme';
import BigButton from './BigButton';
import { useLanguage } from '../context/LanguageContext';

/**
 * Friendly error display for seniors
 * Shows clear message with actionable button
 */
export default function ErrorCard({
  error,
  onRetry,
  onOpenSettings,
  onCancel,
}) {
  const { t } = useLanguage();

  if (!error) return null;

  const { title, message, retryable, action } = error;

  const handleAction = () => {
    if (action === 'openSettings') {
      onOpenSettings?.();
    } else if (action === 'retry' || retryable) {
      onRetry?.();
    }
  };

  const getActionButtonProps = () => {
    if (action === 'openSettings') {
      return {
        title: t('openSettings'),
        iconName: 'settings-outline',
      };
    }
    return {
      title: t('tryAgain'),
      iconName: 'refresh',
    };
  };

  // Get translated error messages based on error type
  const getTranslatedError = () => {
    // Map common error titles to translation keys
    if (title === "I Didn't Catch That") {
      return { title: t('didntCatchThat'), message: t('didntCatchThatMessage') };
    }
    if (title === "I Didn't Understand") {
      return { title: t('didntUnderstand'), message: t('didntUnderstandMessage') };
    }
    if (title === 'Connection Problem') {
      return { title: t('connectionProblem'), message: t('connectionProblemMessage') };
    }
    if (title === 'Microphone Access Needed') {
      return { title: t('microphoneAccessNeeded'), message: t('microphoneAccessMessage') };
    }
    if (title === 'Calendar Access Needed') {
      return { title: t('calendarAccessNeeded'), message: t('calendarAccessMessage') };
    }
    if (title === 'Could Not Save Event') {
      return { title: t('couldNotSaveEvent'), message: t('couldNotSaveEventMessage') };
    }
    if (title === 'Voice Not Available') {
      return { title: t('voiceNotAvailable'), message: t('voiceNotAvailableMessage') };
    }
    // Fallback to original
    return { title, message };
  };

  const translatedError = getTranslatedError();
  const actionProps = getActionButtonProps();

  return (
    <View style={styles.container}>
      {/* Icon */}
      <View style={styles.iconCircle}>
        <Ionicons name="alert-circle" size={56} color={colors.error} />
      </View>

      {/* Message */}
      <Text style={styles.title}>{translatedError.title || t('didntCatchThat')}</Text>
      <Text style={styles.message}>
        {translatedError.message || t('didntCatchThatMessage')}
      </Text>

      {/* Actions */}
      <View style={styles.buttons}>
        <BigButton
          title={actionProps.title}
          onPress={handleAction}
          iconName={actionProps.iconName}
          variant="primary"
        />

        {onCancel && (
          <BigButton
            title={t('cancel')}
            onPress={onCancel}
            iconName="close"
            variant="outline"
            size="medium"
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  iconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.errorLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
    ...shadows.md,
  },
  title: {
    fontSize: fonts.xl,
    fontWeight: fontWeights.bold,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  message: {
    fontSize: fonts.lg,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: fonts.lg * 1.5,
    marginBottom: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },
  buttons: {
    width: '100%',
    gap: spacing.md,
  },
});
