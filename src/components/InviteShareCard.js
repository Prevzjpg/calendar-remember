import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Share, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { colors, fonts, fontWeights, spacing, borderRadius, shadows } from '../utils/theme';

export default function InviteShareCard({ code, language = 'en' }) {
  const inviteLink = `https://calendarremember.app/invite/${code}`;

  const handleShare = async () => {
    const message = language === 'fr'
      ? `Rejoins mon calendrier sur Calendar Remember ! ${inviteLink}`
      : `Join my calendar on Calendar Remember! ${inviteLink}`;

    try {
      await Share.share({ message });
    } catch (error) {
      console.error('Share error:', error);
    }
  };

  const handleCopy = async () => {
    await Clipboard.setStringAsync(inviteLink);
    Alert.alert('', language === 'fr' ? 'Lien copié !' : 'Link copied!');
  };

  return (
    <View style={styles.container}>
      <View style={styles.codeBox}>
        <Text style={styles.code}>{code}</Text>
      </View>

      <View style={styles.buttons}>
        <TouchableOpacity style={styles.shareButtonPrimary} onPress={handleShare}>
          <Ionicons name="share-social" size={22} color={colors.white} />
          <Text style={styles.shareButtonPrimaryText}>
            {language === 'fr' ? 'Partager' : 'Share'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.copyButton} onPress={handleCopy}>
          <Ionicons name="copy-outline" size={22} color={colors.primary} />
          <Text style={styles.copyButtonText}>
            {language === 'fr' ? 'Copier' : 'Copy'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    ...shadows.sm,
  },
  codeBox: {
    backgroundColor: colors.primaryLight,
    borderRadius: borderRadius.md,
    padding: spacing.lg,
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  code: {
    fontSize: fonts.xl,
    fontWeight: fontWeights.bold,
    color: colors.primary,
    letterSpacing: 4,
  },
  buttons: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  shareButtonPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  shareButtonPrimaryText: {
    fontSize: fonts.md,
    fontWeight: fontWeights.semibold,
    color: colors.white,
  },
  copyButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.primary,
    gap: spacing.sm,
  },
  copyButtonText: {
    fontSize: fonts.md,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
  },
});
