import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, fontWeights, spacing, borderRadius, shadows } from '../utils/theme';
import { useLanguage } from '../context/LanguageContext';
import { LANGUAGES } from '../utils/translations';

/**
 * Language Selection Screen
 * Shown on first launch to let user choose their language
 */
export default function LanguageSelectScreen() {
  const insets = useSafeAreaInsets();
  const { setLanguage, t } = useLanguage();
  const [selectedLang, setSelectedLang] = useState(null);

  const handleContinue = () => {
    if (selectedLang) {
      setLanguage(selectedLang);
    }
  };

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top + spacing.xxl,
          paddingBottom: insets.bottom + spacing.xl,
          paddingLeft: insets.left + spacing.lg,
          paddingRight: insets.right + spacing.lg,
        },
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        <Ionicons name="globe-outline" size={64} color={colors.primary} />
        <Text style={styles.title}>Select Your Language</Text>
        <Text style={styles.subtitle}>Choisissez Votre Langue</Text>
      </View>

      {/* Language Options */}
      <View style={styles.languageList}>
        {Object.entries(LANGUAGES).map(([key, lang]) => (
          <TouchableOpacity
            key={key}
            style={[
              styles.languageOption,
              selectedLang === key && styles.languageOptionSelected,
            ]}
            onPress={() => setSelectedLang(key)}
            activeOpacity={0.7}
          >
            <View style={styles.langLabel}>
              <Text style={styles.langLabelText}>{lang.label}</Text>
            </View>
            <Text
              style={[
                styles.languageName,
                selectedLang === key && styles.languageNameSelected,
              ]}
            >
              {lang.name}
            </Text>
            {selectedLang === key && (
              <Ionicons
                name="checkmark-circle"
                size={32}
                color={colors.primary}
                style={styles.checkIcon}
              />
            )}
          </TouchableOpacity>
        ))}
      </View>

      {/* Continue Button */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[
            styles.continueButton,
            !selectedLang && styles.continueButtonDisabled,
          ]}
          onPress={handleContinue}
          disabled={!selectedLang}
          activeOpacity={0.8}
        >
          <Text style={styles.continueText}>
            {selectedLang === 'fr' ? 'Continuer' : 'Continue'}
          </Text>
          <Ionicons name="arrow-forward" size={24} color={colors.white} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  title: {
    fontSize: fonts.xxl,
    fontWeight: fontWeights.bold,
    color: colors.text,
    marginTop: spacing.lg,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: fonts.lg,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  languageList: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.lg,
  },
  languageOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    borderWidth: 3,
    borderColor: 'transparent',
    ...shadows.md,
  },
  languageOptionSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  langLabel: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.lg,
  },
  langLabelText: {
    fontSize: fonts.lg,
    fontWeight: fontWeights.bold,
    color: colors.primary,
  },
  languageName: {
    fontSize: fonts.xxl,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    flex: 1,
  },
  languageNameSelected: {
    color: colors.primary,
  },
  checkIcon: {
    marginLeft: spacing.md,
  },
  footer: {
    marginTop: spacing.xl,
  },
  continueButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: borderRadius.xl,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xxl,
    ...shadows.lg,
  },
  continueButtonDisabled: {
    backgroundColor: colors.textMuted,
  },
  continueText: {
    fontSize: fonts.xl,
    fontWeight: fontWeights.bold,
    color: colors.white,
    marginRight: spacing.md,
  },
});
