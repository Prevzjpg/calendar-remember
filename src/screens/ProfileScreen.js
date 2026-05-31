import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useCalendar } from '../context/CalendarContext';
import { colors, fonts, fontWeights, spacing, borderRadius, shadows } from '../utils/theme';
import { TwilioService } from '../services/twilioService';
import { SPEECH_PAUSE_OPTIONS } from '../utils/constants';

export default function ProfileScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { user, userProfile } = useAuth();
  const { language } = useLanguage();
  const { accessibleCalendars } = useCalendar();

  const [displayName, setDisplayName] = useState(userProfile?.displayName || '');
  const [relationshipLabel, setRelationshipLabel] = useState(userProfile?.relationshipLabel || '');
  const [phoneNumber, setPhoneNumber] = useState(userProfile?.phoneNumber || '');
  const [speechPauseMs, setSpeechPauseMs] = useState(userProfile?.speechPauseMs ?? 5000);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Twilio Verify state
  const [verifyStep, setVerifyStep] = useState(null); // null | 'sending' | 'code' | 'checking'
  const [otpCode, setOtpCode] = useState('');
  const [verifyError, setVerifyError] = useState('');

  const savedPhone = userProfile?.phoneNumber;
  const isPhoneVerified = userProfile?.phoneVerified === true;
  const phoneEdited = phoneNumber !== (savedPhone || '');

  // Show verify button only when phone is saved, unchanged, and not yet verified
  const showVerifyButton = savedPhone && !phoneEdited && !isPhoneVerified && verifyStep === null;
  const showVerifiedBadge = savedPhone && !phoneEdited && isPhoneVerified;

  const hasChanges =
    displayName !== (userProfile?.displayName || '') ||
    relationshipLabel !== (userProfile?.relationshipLabel || '') ||
    phoneNumber !== (userProfile?.phoneNumber || '') ||
    speechPauseMs !== (userProfile?.speechPauseMs ?? 5000);

  const handleSave = async () => {
    if (!displayName.trim()) return;

    setSaving(true);
    try {
      const phoneChanged = phoneNumber.trim() !== (userProfile?.phoneNumber || '');
      const userRef = doc(db, 'users', user.uid);
      await updateDoc(userRef, {
        displayName: displayName.trim(),
        relationshipLabel: relationshipLabel.trim() || null,
        phoneNumber: phoneNumber.trim() || null,
        speechPauseMs,
        ...(phoneChanged && { phoneVerified: false }),
        updatedAt: serverTimestamp(),
      });
      if (phoneChanged) {
        setVerifyStep(null);
        setOtpCode('');
        setVerifyError('');
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      console.error('Error saving profile:', err);
      Alert.alert(
        language === 'fr' ? 'Erreur' : 'Error',
        language === 'fr' ? 'Impossible de sauvegarder' : 'Could not save'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleStartVerification = async () => {
    setVerifyStep('sending');
    setVerifyError('');
    try {
      await TwilioService.startVerification(savedPhone);
      setVerifyStep('code');
      setOtpCode('');
    } catch (err) {
      setVerifyError(err.message || 'Failed to send code');
      setVerifyStep(null);
    }
  };

  const handleCheckVerification = async () => {
    if (otpCode.length !== 4) return;
    setVerifyStep('checking');
    setVerifyError('');
    try {
      await TwilioService.checkVerification(savedPhone, otpCode.trim());
      // Write phoneVerified: true to Firestore (prod path: cloud function does this)
      const userRef = doc(db, 'users', user.uid);
      await updateDoc(userRef, { phoneVerified: true });
      setVerifyStep(null);
      setOtpCode('');
    } catch (err) {
      setVerifyError(err.message || 'Invalid code. Try again.');
      setVerifyStep('code');
    }
  };

  const roleLabel = (role) => {
    const labels = {
      owner: language === 'fr' ? 'Propriétaire' : 'Owner',
      editor: language === 'fr' ? 'Éditeur' : 'Editor',
      viewer: language === 'fr' ? 'Lecteur' : 'Viewer',
    };
    return labels[role] || role;
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: insets.top + spacing.lg,
          paddingBottom: insets.bottom + spacing.xxl,
          paddingHorizontal: spacing.lg,
        },
      ]}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {language === 'fr' ? 'Profil' : 'Profile'}
        </Text>
        <View style={styles.backButton} />
      </View>

      {/* Avatar */}
      <View style={styles.avatarSection}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {displayName?.charAt(0)?.toUpperCase() || '?'}
          </Text>
        </View>
        <Text style={styles.email}>{user?.email}</Text>
      </View>

      {/* Form */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          {language === 'fr' ? 'Informations' : 'Information'}
        </Text>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>
            {language === 'fr' ? 'Nom' : 'Name'}
          </Text>
          <TextInput
            style={styles.input}
            value={displayName}
            onChangeText={(text) => { setDisplayName(text); setSaved(false); }}
            placeholder={language === 'fr' ? 'Votre nom' : 'Your name'}
            placeholderTextColor={colors.textMuted}
            autoCapitalize="words"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>
            {language === 'fr' ? 'Surnom' : 'Nickname'}
          </Text>
          <TextInput
            style={styles.input}
            value={relationshipLabel}
            onChangeText={(text) => { setRelationshipLabel(text); setSaved(false); }}
            placeholder={language === 'fr' ? 'ex. Mamie, Papa...' : 'e.g. Grandma, Dad...'}
            placeholderTextColor={colors.textMuted}
            autoCapitalize="words"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>
            {language === 'fr' ? 'Numéro de téléphone' : 'Phone number'}
          </Text>
          <TextInput
            style={styles.input}
            value={phoneNumber}
            onChangeText={(text) => { setPhoneNumber(text); setSaved(false); }}
            placeholder="+1 555 000 0000"
            placeholderTextColor={colors.textMuted}
            keyboardType="phone-pad"
            autoComplete="tel"
          />
          <Text style={[styles.label, { fontSize: 12, color: colors.textMuted, marginTop: 4, fontWeight: 'normal' }]}>
            {language === 'fr' ? 'Pour recevoir des rappels par SMS' : 'To receive SMS reminders'}
          </Text>

          {/* Verified badge */}
          {showVerifiedBadge && (
            <View style={styles.verifiedBadge}>
              <Ionicons name="shield-checkmark" size={18} color={colors.success} />
              <Text style={styles.verifiedText}>
                {language === 'fr' ? 'Numéro vérifié' : 'Phone verified'}
              </Text>
            </View>
          )}

          {/* Verify button */}
          {showVerifyButton && (
            <TouchableOpacity style={styles.verifyButton} onPress={handleStartVerification}>
              <Ionicons name="shield-outline" size={18} color={colors.primary} />
              <Text style={styles.verifyButtonText}>
                {language === 'fr' ? 'Vérifier le numéro' : 'Verify phone number'}
              </Text>
            </TouchableOpacity>
          )}

          {/* Sending OTP spinner */}
          {verifyStep === 'sending' && (
            <View style={styles.verifyRow}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.verifyHint}>
                {language === 'fr' ? 'Envoi du code...' : 'Sending code...'}
              </Text>
            </View>
          )}

          {/* OTP input */}
          {(verifyStep === 'code' || verifyStep === 'checking') && (
            <View style={styles.otpContainer}>
              <Text style={styles.otpHint}>
                {language === 'fr' ? 'Code envoyé par SMS à' : 'Code sent via SMS to'} {savedPhone}
              </Text>
              <View style={styles.otpRow}>
                <TextInput
                  style={styles.otpInput}
                  value={otpCode}
                  onChangeText={setOtpCode}
                  placeholder="0000"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="number-pad"
                  maxLength={4}
                  autoFocus
                />
                <TouchableOpacity
                  style={[styles.otpSubmit, (verifyStep === 'checking' || otpCode.length !== 4) && styles.otpSubmitDisabled]}
                  onPress={handleCheckVerification}
                  disabled={verifyStep === 'checking' || otpCode.length !== 4}
                >
                  {verifyStep === 'checking' ? (
                    <ActivityIndicator size="small" color={colors.white} />
                  ) : (
                    <Ionicons name="checkmark" size={22} color={colors.white} />
                  )}
                </TouchableOpacity>
              </View>
              {verifyError ? (
                <Text style={styles.verifyErrorText}>{verifyError}</Text>
              ) : null}
              <TouchableOpacity
                onPress={() => { setVerifyStep(null); setOtpCode(''); setVerifyError(''); }}
              >
                <Text style={styles.verifyCancelText}>
                  {language === 'fr' ? 'Annuler' : 'Cancel'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Error when not in OTP flow */}
          {verifyError && verifyStep === null && (
            <Text style={styles.verifyErrorText}>{verifyError}</Text>
          )}
        </View>
      </View>

      {/* Voice pause setting */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          {language === 'fr' ? 'Paramètres vocaux' : 'Voice Settings'}
        </Text>
        <Text style={styles.pauseLabel}>
          {language === 'fr'
            ? 'Combien de temps attendre après une pause ?'
            : 'How long to wait after you pause speaking?'}
        </Text>
        <View style={styles.pauseRow}>
          {SPEECH_PAUSE_OPTIONS.map((opt) => {
            const selected = speechPauseMs === opt.ms;
            return (
              <TouchableOpacity
                key={opt.ms}
                style={[styles.pauseBtn, selected && styles.pauseBtnSelected]}
                onPress={() => { setSpeechPauseMs(opt.ms); setSaved(false); }}
                activeOpacity={0.7}
              >
                <Text style={[styles.pauseBtnLabel, selected && styles.pauseBtnLabelSelected]}>
                  {language === 'fr' ? opt.labelFr : opt.labelEn}
                </Text>
                <Text style={[styles.pauseBtnDesc, selected && styles.pauseBtnDescSelected]}>
                  {language === 'fr' ? opt.descFr : opt.descEn}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Calendars */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          {language === 'fr' ? 'Mes calendriers' : 'My Calendars'}
        </Text>
        {accessibleCalendars.map((cal) => (
          <View key={cal.id} style={styles.calendarCard}>
            <View style={styles.calendarIcon}>
              <Ionicons name="calendar" size={20} color={colors.primary} />
            </View>
            <View style={styles.calendarInfo}>
              <Text style={styles.calendarName}>
                {cal.ownerId === user.uid
                  ? (language === 'fr' ? 'Mon calendrier' : 'My Calendar')
                  : (cal.ownerName || 'Calendar')}
              </Text>
              <Text style={styles.calendarRole}>{roleLabel(cal.role)}</Text>
            </View>
          </View>
        ))}
      </View>

      {/* Save button */}
      {hasChanges && (
        <TouchableOpacity
          style={styles.saveButton}
          onPress={handleSave}
          disabled={saving || !displayName.trim()}
        >
          {saving ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.saveButtonText}>
              {language === 'fr' ? 'Sauvegarder' : 'Save'}
            </Text>
          )}
        </TouchableOpacity>
      )}

      {saved && (
        <View style={styles.savedBadge}>
          <Ionicons name="checkmark-circle" size={20} color={colors.success} />
          <Text style={styles.savedText}>
            {language === 'fr' ? 'Sauvegardé' : 'Saved'}
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {},
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xl,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: fonts.xl,
    fontWeight: fontWeights.bold,
    color: colors.text,
  },
  avatarSection: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  avatarText: {
    fontSize: fonts.xxl,
    fontWeight: fontWeights.bold,
    color: colors.primary,
  },
  email: {
    fontSize: fonts.md,
    color: colors.textSecondary,
  },
  section: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    fontSize: fonts.lg,
    fontWeight: fontWeights.semibold,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  inputGroup: {
    marginBottom: spacing.lg,
  },
  label: {
    fontSize: fonts.sm,
    fontWeight: fontWeights.medium,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  input: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    fontSize: fonts.lg,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  calendarCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.sm,
    ...shadows.sm,
  },
  calendarIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  calendarInfo: {
    flex: 1,
  },
  calendarName: {
    fontSize: fonts.md,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  calendarRole: {
    fontSize: fonts.sm,
    color: colors.textSecondary,
  },
  saveButton: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    ...shadows.md,
  },
  saveButtonText: {
    fontSize: fonts.lg,
    fontWeight: fontWeights.semibold,
    color: colors.white,
  },
  savedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  savedText: {
    fontSize: fonts.md,
    color: colors.success,
    fontWeight: fontWeights.medium,
  },

  // ── Voice pause selector ─────────────────────────────────────────────────
  pauseLabel: {
    fontSize: fonts.sm,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  pauseRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  pauseBtn: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 2,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    alignItems: 'center',
    gap: 2,
    ...shadows.sm,
  },
  pauseBtnSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  pauseBtnLabel: {
    fontSize: fonts.sm,
    fontWeight: fontWeights.bold,
    color: colors.textSecondary,
  },
  pauseBtnLabelSelected: {
    color: colors.primary,
  },
  pauseBtnDesc: {
    fontSize: 11,
    color: colors.textMuted,
  },
  pauseBtnDescSelected: {
    color: colors.primary,
  },

  // ── Twilio Verify UI ──────────────────────────────────────────────────────
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  verifiedText: {
    fontSize: fonts.sm,
    color: colors.success,
    fontWeight: fontWeights.medium,
  },
  verifyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.sm,
    paddingVertical: spacing.sm,
  },
  verifyButtonText: {
    fontSize: fonts.sm,
    color: colors.primary,
    fontWeight: fontWeights.medium,
  },
  verifyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  verifyHint: {
    fontSize: fonts.sm,
    color: colors.textSecondary,
  },
  otpContainer: {
    marginTop: spacing.md,
  },
  otpHint: {
    fontSize: fonts.sm,
    color: colors.textMuted,
    marginBottom: spacing.sm,
  },
  otpRow: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  otpInput: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    fontSize: fonts.xl,
    fontWeight: fontWeights.bold,
    color: colors.text,
    borderWidth: 2,
    borderColor: colors.primary,
    letterSpacing: 8,
    textAlign: 'center',
  },
  otpSubmit: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.lg,
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpSubmitDisabled: {
    opacity: 0.5,
  },
  verifyErrorText: {
    fontSize: fonts.sm,
    color: colors.error,
    marginTop: spacing.sm,
  },
  verifyCancelText: {
    fontSize: fonts.sm,
    color: colors.textMuted,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
});
