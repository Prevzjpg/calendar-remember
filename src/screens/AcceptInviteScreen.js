import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '../context/LanguageContext';
import { useCalendar } from '../context/CalendarContext';
import { FirestoreService } from '../services/firestoreService';
import { colors, fonts, fontWeights, spacing, borderRadius, shadows } from '../utils/theme';

export default function AcceptInviteScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { language } = useLanguage();
  const { acceptInvite } = useCalendar();

  const prefilledCode = route?.params?.code || '';
  const [code, setCode] = useState(prefilledCode);
  const [inviteInfo, setInviteInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  // Auto-lookup when code is complete (8 chars)
  useEffect(() => {
    if (code.length === 8) {
      lookupInvite(code);
    } else {
      setInviteInfo(null);
      setError('');
    }
  }, [code]);

  const lookupInvite = async (inviteCode) => {
    setLookupLoading(true);
    setError('');
    try {
      const invite = await FirestoreService.getInvite(inviteCode.toUpperCase());
      if (!invite) {
        setError(language === 'fr' ? 'Code introuvable' : 'Code not found');
        setInviteInfo(null);
      } else if (invite.used) {
        setError(language === 'fr' ? 'Code déjà utilisé' : 'Code already used');
        setInviteInfo(null);
      } else if ((invite.expiresAt?.toDate?.() ?? invite.expiresAt) < new Date()) {
        setError(language === 'fr' ? 'Code expiré' : 'Code expired');
        setInviteInfo(null);
      } else {
        // Get calendar owner name — non-critical, don't block if it fails
        let calendarOwnerName = '';
        try {
          const calendar = await FirestoreService.getOwnedCalendar(invite.createdBy);
          calendarOwnerName = calendar?.ownerName || '';
        } catch {
          // Firestore rules may restrict this read — proceed with empty name
        }
        setInviteInfo({ ...invite, calendarOwnerName });
      }
    } catch (err) {
      console.error('Error looking up invite:', err);
      setError(language === 'fr' ? 'Erreur de recherche' : 'Lookup error');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleAccept = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await acceptInvite(code.toUpperCase());
      if (result.error) {
        setError(result.error);
      } else {
        setSuccess(true);
        setTimeout(() => {
          navigation.goBack();
        }, 1500);
      }
    } catch (err) {
      setError(language === 'fr' ? 'Erreur. Réessayez.' : 'Error. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const roleLabel = (role) => {
    const labels = {
      viewer: language === 'fr' ? 'Lecteur' : 'Viewer',
      editor: language === 'fr' ? 'Éditeur' : 'Editor',
    };
    return labels[role] || role;
  };

  const roleDescription = (role) => {
    if (role === 'viewer') {
      return language === 'fr'
        ? 'Vous pourrez voir les événements de ce calendrier'
        : 'You will be able to see events on this calendar';
    }
    return language === 'fr'
      ? 'Vous pourrez voir et ajouter des événements'
      : 'You will be able to view and add events';
  };

  if (success) {
    return (
      <View style={[styles.container, styles.centerContent, { paddingTop: insets.top }]}>
        <View style={[styles.iconCircle, { backgroundColor: colors.successLight }]}>
          <Ionicons name="checkmark" size={48} color={colors.success} />
        </View>
        <Text style={styles.successText}>
          {language === 'fr' ? 'Calendrier rejoint !' : 'Calendar joined!'}
        </Text>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top + spacing.lg,
          paddingBottom: insets.bottom + spacing.xl,
          paddingHorizontal: spacing.lg,
        },
      ]}
    >
      {/* Header */}
      <TouchableOpacity style={styles.closeButton} onPress={() => navigation.goBack()}>
        <Ionicons name="close" size={28} color={colors.text} />
      </TouchableOpacity>

      <View style={styles.header}>
        <View style={styles.iconCircle}>
          <Ionicons name="people-outline" size={40} color={colors.primary} />
        </View>
        <Text style={styles.title}>
          {language === 'fr' ? 'Rejoindre un calendrier' : 'Join a Calendar'}
        </Text>
        <Text style={styles.subtitle}>
          {language === 'fr'
            ? 'Entrez le code d\'invitation'
            : 'Enter the invite code'}
        </Text>
      </View>

      {/* Code input */}
      <View style={styles.codeInputContainer}>
        <TextInput
          style={styles.codeInput}
          value={code}
          onChangeText={(text) => { setCode(text); setError(''); }}
          placeholder="ABCD1234"
          placeholderTextColor={colors.textMuted}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={8}
          textAlign="center"
          autoFocus={!prefilledCode}
        />
        {lookupLoading && (
          <ActivityIndicator
            size="small"
            color={colors.primary}
            style={styles.lookupSpinner}
          />
        )}
      </View>

      {/* Invite info */}
      {inviteInfo && (
        <View style={styles.inviteInfoCard}>
          <View style={styles.inviteInfoRow}>
            <Text style={styles.inviteInfoLabel}>
              {language === 'fr' ? 'Calendrier de' : 'Calendar by'}
            </Text>
            <Text style={styles.inviteInfoValue}>
              {inviteInfo.calendarOwnerName || '—'}
            </Text>
          </View>
          <View style={styles.inviteInfoRow}>
            <Text style={styles.inviteInfoLabel}>
              {language === 'fr' ? 'Rôle' : 'Role'}
            </Text>
            <Text style={styles.inviteInfoValue}>{roleLabel(inviteInfo.role)}</Text>
          </View>
          <Text style={styles.roleDescription}>
            {roleDescription(inviteInfo.role)}
          </Text>
        </View>
      )}

      {/* Error */}
      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {/* Accept button */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.acceptButton, !inviteInfo && styles.acceptButtonDisabled]}
          onPress={handleAccept}
          disabled={!inviteInfo || loading}
        >
          {loading ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.acceptButtonText}>
              {language === 'fr' ? 'Rejoindre' : 'Join Calendar'}
            </Text>
          )}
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
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButton: {
    alignSelf: 'flex-end',
    padding: spacing.sm,
  },
  header: {
    alignItems: 'center',
    marginTop: spacing.xl,
    marginBottom: spacing.xxl,
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  title: {
    fontSize: fonts.xxl,
    fontWeight: fontWeights.bold,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: fonts.md,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  codeInputContainer: {
    marginBottom: spacing.xl,
  },
  codeInput: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    fontSize: fonts.xl,
    fontWeight: fontWeights.bold,
    color: colors.text,
    letterSpacing: 4,
    borderWidth: 2,
    borderColor: colors.primary,
    ...shadows.sm,
  },
  lookupSpinner: {
    position: 'absolute',
    right: spacing.lg,
    top: '50%',
    marginTop: -10,
  },
  inviteInfoCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...shadows.sm,
  },
  inviteInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  inviteInfoLabel: {
    fontSize: fonts.md,
    color: colors.textSecondary,
  },
  inviteInfoValue: {
    fontSize: fonts.md,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  roleDescription: {
    fontSize: fonts.sm,
    color: colors.textMuted,
    marginTop: spacing.sm,
    fontStyle: 'italic',
  },
  errorBox: {
    backgroundColor: colors.errorLight,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  errorText: {
    fontSize: fonts.sm,
    color: colors.error,
    textAlign: 'center',
  },
  successText: {
    fontSize: fonts.xl,
    fontWeight: fontWeights.bold,
    color: colors.success,
    marginTop: spacing.xl,
  },
  footer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  acceptButton: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    ...shadows.md,
  },
  acceptButtonDisabled: {
    backgroundColor: colors.border,
  },
  acceptButtonText: {
    fontSize: fonts.lg,
    fontWeight: fontWeights.semibold,
    color: colors.white,
  },
});
