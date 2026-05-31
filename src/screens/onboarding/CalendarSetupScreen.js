import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { useCalendar } from '../../context/CalendarContext';
import InviteShareCard from '../../components/InviteShareCard';
import { colors, fonts, fontWeights, spacing, borderRadius, shadows } from '../../utils/theme';

export default function CalendarSetupScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { language } = useLanguage();
  const { user, userProfile } = useAuth();
  const { createInvite, acceptInvite, refreshCalendars, activeCalendar } = useCalendar();

  const [mode, setMode] = useState(null); // null | 'create' | 'join'
  const [loading, setLoading] = useState(false);
  const [inviteCode, setInviteCode] = useState(null);
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');

  const handleCreateCalendar = async () => {
    setLoading(true);
    setError('');
    try {
      await refreshCalendars();
      // Calendar is auto-created in CalendarContext.loadCalendars if none exists
      setMode('created');
    } catch (err) {
      console.error('Error creating calendar:', err);
      setError(language === 'fr' ? 'Erreur. Veuillez réessayer.' : 'Error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateInvite = async (role) => {
    setLoading(true);
    try {
      const code = await createInvite(role);
      setInviteCode(code);
    } catch (err) {
      console.error('Error creating invite:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleJoinCalendar = async () => {
    if (!joinCode.trim()) return;

    setLoading(true);
    setError('');
    try {
      const result = await acceptInvite(joinCode.trim().toUpperCase());
      if (result.error) {
        setError(result.error);
      } else {
        navigation?.goBack?.();
      }
    } catch (err) {
      setError(language === 'fr' ? 'Code invalide' : 'Invalid code');
    } finally {
      setLoading(false);
    }
  };

  const handleDone = () => {
    navigation?.goBack?.();
  };

  // Main choice screen
  const renderChoices = () => (
    <View style={styles.choicesContainer}>
      <View style={styles.header}>
        <View style={styles.iconCircle}>
          <Ionicons name="calendar-outline" size={40} color={colors.primary} />
        </View>
        <Text style={styles.title}>
          {language === 'fr' ? 'Votre calendrier' : 'Your Calendar'}
        </Text>
        <Text style={styles.subtitle}>
          {language === 'fr'
            ? 'Créez votre calendrier ou rejoignez celui d\'un proche'
            : 'Create your calendar or join a family member\'s'}
        </Text>
      </View>

      <View style={styles.cards}>
        <TouchableOpacity
          style={styles.choiceCard}
          onPress={handleCreateCalendar}
          disabled={loading}
        >
          <View style={styles.choiceIconCircle}>
            <Ionicons name="add-circle-outline" size={36} color={colors.primary} />
          </View>
          <Text style={styles.choiceTitle}>
            {language === 'fr' ? 'Créer mon calendrier' : 'Create My Calendar'}
          </Text>
          <Text style={styles.choiceDescription}>
            {language === 'fr'
              ? 'Commencez à ajouter vos événements'
              : 'Start adding your events'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.choiceCard}
          onPress={() => setMode('join')}
          disabled={loading}
        >
          <View style={styles.choiceIconCircle}>
            <Ionicons name="people-outline" size={36} color={colors.primary} />
          </View>
          <Text style={styles.choiceTitle}>
            {language === 'fr' ? 'Rejoindre un calendrier' : 'Join a Calendar'}
          </Text>
          <Text style={styles.choiceDescription}>
            {language === 'fr'
              ? 'Entrez un code d\'invitation'
              : 'Enter an invite code'}
          </Text>
        </TouchableOpacity>
      </View>

      {loading && (
        <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
      )}
    </View>
  );

  // Join calendar screen
  const renderJoin = () => (
    <View style={styles.joinContainer}>
      <TouchableOpacity style={styles.backButton} onPress={() => { setMode(null); setError(''); }}>
        <Ionicons name="arrow-back" size={24} color={colors.text} />
        <Text style={styles.backText}>
          {language === 'fr' ? 'Retour' : 'Back'}
        </Text>
      </TouchableOpacity>

      <Text style={styles.title}>
        {language === 'fr' ? 'Rejoindre un calendrier' : 'Join a Calendar'}
      </Text>
      <Text style={styles.subtitle}>
        {language === 'fr'
          ? 'Entrez le code d\'invitation reçu'
          : 'Enter the invite code you received'}
      </Text>

      <View style={styles.codeInputContainer}>
        <TextInput
          style={styles.codeInput}
          value={joinCode}
          onChangeText={(text) => { setJoinCode(text); setError(''); }}
          placeholder="ABCD1234"
          placeholderTextColor={colors.textMuted}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={8}
          textAlign="center"
        />
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <TouchableOpacity
        style={[styles.joinButton, !joinCode.trim() && styles.joinButtonDisabled]}
        onPress={handleJoinCalendar}
        disabled={!joinCode.trim() || loading}
      >
        {loading ? (
          <ActivityIndicator color={colors.white} />
        ) : (
          <Text style={styles.joinButtonText}>
            {language === 'fr' ? 'Rejoindre' : 'Join'}
          </Text>
        )}
      </TouchableOpacity>
    </View>
  );

  // Calendar created — offer to share
  const renderCreated = () => (
    <View style={styles.createdContainer}>
      <View style={styles.header}>
        <View style={[styles.iconCircle, { backgroundColor: colors.successLight }]}>
          <Ionicons name="checkmark" size={40} color={colors.success} />
        </View>
        <Text style={styles.title}>
          {language === 'fr' ? 'Calendrier créé' : 'Calendar Created'}
        </Text>
        <Text style={styles.subtitle}>
          {language === 'fr'
            ? 'Partagez-le avec votre famille pour qu\'ils puissent suivre vos événements'
            : 'Share it with your family so they can follow your events'}
        </Text>
      </View>

      {inviteCode ? (
        <InviteShareCard code={inviteCode} language={language} />
      ) : (
        <View style={styles.shareButtons}>
          <TouchableOpacity
            style={styles.shareButton}
            onPress={() => handleGenerateInvite('viewer')}
            disabled={loading}
          >
            <Ionicons name="eye-outline" size={24} color={colors.white} />
            <Text style={styles.shareButtonText}>
              {language === 'fr' ? 'Inviter en lecture' : 'Invite as Viewer'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.shareButton, styles.shareButtonEditor]}
            onPress={() => handleGenerateInvite('editor')}
            disabled={loading}
          >
            <Ionicons name="pencil-outline" size={24} color={colors.primary} />
            <Text style={[styles.shareButtonText, styles.shareButtonTextEditor]}>
              {language === 'fr' ? 'Inviter en écriture' : 'Invite as Editor'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      <TouchableOpacity style={styles.skipButton} onPress={handleDone}>
        <Text style={styles.skipText}>
          {inviteCode
            ? (language === 'fr' ? 'Terminé' : 'Done')
            : (language === 'fr' ? 'Plus tard' : 'Later')}
        </Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top + spacing.xl,
          paddingBottom: insets.bottom + spacing.xl,
          paddingHorizontal: spacing.lg,
        },
      ]}
    >
      {mode === 'join' ? renderJoin() :
       mode === 'created' ? renderCreated() :
       renderChoices()}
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
    lineHeight: fonts.md * 1.5,
    paddingHorizontal: spacing.lg,
  },

  // Choices
  choicesContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  cards: {
    gap: spacing.lg,
  },
  choiceCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    ...shadows.md,
  },
  choiceIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  choiceTitle: {
    fontSize: fonts.lg,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  choiceDescription: {
    fontSize: fonts.sm,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  loader: {
    marginTop: spacing.xl,
  },

  // Join
  joinContainer: {
    flex: 1,
    paddingTop: spacing.xl,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xxl,
  },
  backText: {
    fontSize: fonts.md,
    color: colors.text,
  },
  codeInputContainer: {
    marginTop: spacing.xxl,
    marginBottom: spacing.lg,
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
  joinButton: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    ...shadows.md,
  },
  joinButtonDisabled: {
    backgroundColor: colors.border,
  },
  joinButtonText: {
    fontSize: fonts.lg,
    fontWeight: fontWeights.semibold,
    color: colors.white,
  },

  // Created
  createdContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  shareButtons: {
    gap: spacing.md,
  },
  shareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.lg,
    gap: spacing.sm,
    ...shadows.md,
  },
  shareButtonEditor: {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  shareButtonText: {
    fontSize: fonts.md,
    fontWeight: fontWeights.semibold,
    color: colors.white,
  },
  shareButtonTextEditor: {
    color: colors.primary,
  },
  skipButton: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  skipText: {
    fontSize: fonts.md,
    color: colors.textMuted,
    fontWeight: fontWeights.medium,
  },
});
