import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { TwilioService } from '../../services/twilioService';
import { colors, fonts, fontWeights, spacing, borderRadius, shadows } from '../../utils/theme';

// Verify states for the phone field
const VERIFY_STATE = {
  IDLE: 'IDLE',           // Phone entered, not yet sent
  SENDING: 'SENDING',     // Waiting for Twilio to send OTP
  AWAITING_CODE: 'AWAITING_CODE', // OTP sent, waiting for user input
  CHECKING: 'CHECKING',   // Verifying the code
  VERIFIED: 'VERIFIED',   // Phone confirmed ✓
};

export default function ProfileSetupScreen() {
  const insets = useSafeAreaInsets();
  const { user, userProfile, updateProfile } = useAuth();
  const { language } = useLanguage();

  const [displayName, setDisplayName] = useState(userProfile?.displayName || '');
  const [relationshipLabel, setRelationshipLabel] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [verifyState, setVerifyState] = useState(VERIFY_STATE.IDLE);
  const [verifyError, setVerifyError] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const isFr = language === 'fr';

  // ── Phone verification ────────────────────────────────────────────────────

  const handleSendCode = async () => {
    if (!phoneNumber.trim()) return;
    setVerifyError('');
    setVerifyState(VERIFY_STATE.SENDING);
    try {
      await TwilioService.startVerification(phoneNumber.trim());
      setVerifyState(VERIFY_STATE.AWAITING_CODE);
    } catch (err) {
      setVerifyError(err.message || (isFr ? 'Erreur envoi du code' : 'Failed to send code'));
      setVerifyState(VERIFY_STATE.IDLE);
    }
  };

  const handleVerifyCode = async () => {
    if (otpCode.length < 4) return;
    setVerifyError('');
    setVerifyState(VERIFY_STATE.CHECKING);
    try {
      await TwilioService.checkVerification(phoneNumber.trim(), otpCode.trim());
      setVerifyState(VERIFY_STATE.VERIFIED);
    } catch (err) {
      setVerifyError(err.message || (isFr ? 'Code incorrect' : 'Incorrect code'));
      setVerifyState(VERIFY_STATE.AWAITING_CODE);
    }
  };

  const handlePhoneChange = (text) => {
    setPhoneNumber(text);
    // Reset verify flow if user edits the number
    if (verifyState !== VERIFY_STATE.IDLE && verifyState !== VERIFY_STATE.VERIFIED) {
      setVerifyState(VERIFY_STATE.IDLE);
      setOtpCode('');
      setVerifyError('');
    } else if (verifyState === VERIFY_STATE.VERIFIED) {
      setVerifyState(VERIFY_STATE.IDLE);
      setVerifyError('');
    }
  };

  // ── Profile save ──────────────────────────────────────────────────────────

  const handleContinue = async () => {
    if (!displayName.trim()) {
      setError(isFr ? 'Le nom est requis' : 'Name is required');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await updateProfile({
        displayName: displayName.trim(),
        relationshipLabel: relationshipLabel.trim() || null,
        phoneNumber: phoneNumber.trim() || null,
        phoneVerified: verifyState === VERIFY_STATE.VERIFIED,
        profileComplete: true,
      });
    } catch (err) {
      console.error('Error updating profile:', err);
      setError(isFr ? 'Erreur. Veuillez réessayer.' : 'Error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────

  const isVerified = verifyState === VERIFY_STATE.VERIFIED;
  const isSending = verifyState === VERIFY_STATE.SENDING;
  const isCheckingCode = verifyState === VERIFY_STATE.CHECKING;
  const showOtpInput = verifyState === VERIFY_STATE.AWAITING_CODE || verifyState === VERIFY_STATE.CHECKING;
  const showSendButton = phoneNumber.trim().length >= 8 && !isVerified && !showOtpInput;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View
        style={[
          styles.inner,
          {
            paddingTop: insets.top + spacing.xxxl,
            paddingBottom: insets.bottom + spacing.xl,
            paddingHorizontal: spacing.lg,
          },
        ]}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.iconCircle}>
            <Ionicons name="person-outline" size={40} color={colors.primary} />
          </View>
          <Text style={styles.title}>
            {isFr ? 'Votre profil' : 'Your Profile'}
          </Text>
          <Text style={styles.subtitle}>
            {isFr ? 'Comment devons-nous vous appeler ?' : 'What should we call you?'}
          </Text>
        </View>

        {/* Form */}
        <View style={styles.form}>

          {/* Name */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{isFr ? 'Nom' : 'Name'}</Text>
            <TextInput
              style={styles.input}
              value={displayName}
              onChangeText={setDisplayName}
              placeholder={isFr ? 'Votre nom' : 'Your name'}
              placeholderTextColor={colors.textMuted}
              autoFocus
              autoCapitalize="words"
            />
          </View>

          {/* Nickname */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>
              {isFr ? 'Surnom (optionnel)' : 'Nickname (optional)'}
            </Text>
            <TextInput
              style={styles.input}
              value={relationshipLabel}
              onChangeText={setRelationshipLabel}
              placeholder={isFr ? 'ex. Mamie, Papa...' : 'e.g. Grandma, Dad...'}
              placeholderTextColor={colors.textMuted}
              autoCapitalize="words"
            />
            <Text style={styles.hint}>
              {isFr
                ? 'Ce surnom sera visible par votre famille'
                : 'This nickname will be visible to your family'}
            </Text>
          </View>

          {/* Phone number + Verify */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>
              {isFr ? 'Numéro de téléphone (optionnel)' : 'Phone number (optional)'}
            </Text>

            {/* Phone row */}
            <View style={styles.phoneRow}>
              <TextInput
                style={[
                  styles.input,
                  styles.phoneInput,
                  isVerified && styles.inputVerified,
                ]}
                value={phoneNumber}
                onChangeText={handlePhoneChange}
                placeholder="+1 555 000 0000"
                placeholderTextColor={colors.textMuted}
                keyboardType="phone-pad"
                autoComplete="tel"
                editable={!isVerified}
              />

              {/* Verified badge */}
              {isVerified && (
                <View style={styles.verifiedBadge}>
                  <Ionicons name="checkmark-circle" size={28} color={colors.success} />
                </View>
              )}

              {/* Send code button */}
              {showSendButton && (
                <TouchableOpacity
                  style={styles.sendCodeButton}
                  onPress={handleSendCode}
                  disabled={isSending}
                >
                  {isSending ? (
                    <ActivityIndicator size="small" color={colors.white} />
                  ) : (
                    <Text style={styles.sendCodeText}>
                      {isFr ? 'Envoyer' : 'Send code'}
                    </Text>
                  )}
                </TouchableOpacity>
              )}
            </View>

            {/* Hint */}
            {!isVerified && (
              <Text style={styles.hint}>
                {isFr
                  ? 'Pour recevoir des rappels par SMS'
                  : 'To receive SMS reminders on your phone'}
              </Text>
            )}
            {isVerified && (
              <Text style={[styles.hint, { color: colors.success }]}>
                {isFr ? 'Numéro vérifié' : 'Phone number verified'}
              </Text>
            )}

            {/* OTP code input */}
            {showOtpInput && (
              <View style={styles.otpSection}>
                <Text style={styles.otpLabel}>
                  {isFr
                    ? 'Entrez le code reçu par SMS :'
                    : 'Enter the code sent to your phone:'}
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
                    style={[
                      styles.verifyButton,
                      otpCode.length < 4 && styles.verifyButtonDisabled,
                    ]}
                    onPress={handleVerifyCode}
                    disabled={otpCode.length < 4 || isCheckingCode}
                  >
                    {isCheckingCode ? (
                      <ActivityIndicator size="small" color={colors.white} />
                    ) : (
                      <Text style={styles.verifyButtonText}>
                        {isFr ? 'Vérifier' : 'Verify'}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>

                {/* Resend */}
                <TouchableOpacity onPress={handleSendCode} style={styles.resendRow}>
                  <Text style={styles.resendText}>
                    {isFr ? 'Renvoyer le code' : 'Resend code'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Verify error */}
            {verifyError ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle-outline" size={16} color={colors.error} />
                <Text style={styles.errorText}>{verifyError}</Text>
              </View>
            ) : null}
          </View>

          {/* Profile save error */}
          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}
        </View>

        {/* Continue button */}
        <TouchableOpacity
          style={[styles.continueButton, !displayName.trim() && styles.continueButtonDisabled]}
          onPress={handleContinue}
          disabled={!displayName.trim() || loading}
        >
          {loading ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <>
              <Text style={styles.continueButtonText}>
                {isFr ? 'Continuer' : 'Continue'}
              </Text>
              <Ionicons name="arrow-forward" size={24} color={colors.white} />
            </>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  inner: {
    flex: 1,
    justifyContent: 'space-between',
  },
  header: {
    alignItems: 'center',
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
    fontSize: fonts.lg,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  form: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: spacing.xl,
  },
  inputGroup: {
    marginBottom: spacing.xl,
  },
  label: {
    fontSize: fonts.md,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    marginBottom: spacing.sm,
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
  inputVerified: {
    borderColor: colors.success,
    backgroundColor: colors.successLight,
  },
  hint: {
    fontSize: fonts.xs,
    color: colors.textMuted,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.xs,
  },

  // Phone row
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  phoneInput: {
    flex: 1,
  },
  verifiedBadge: {
    paddingHorizontal: spacing.xs,
  },
  sendCodeButton: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    minWidth: 90,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.sm,
  },
  sendCodeText: {
    fontSize: fonts.sm,
    fontWeight: fontWeights.semibold,
    color: colors.white,
  },

  // OTP section
  otpSection: {
    marginTop: spacing.lg,
    padding: spacing.lg,
    backgroundColor: colors.primaryLight,
    borderRadius: borderRadius.lg,
  },
  otpLabel: {
    fontSize: fonts.md,
    color: colors.text,
    marginBottom: spacing.md,
  },
  otpRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  otpInput: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    fontSize: fonts.xl,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.primary,
    textAlign: 'center',
    letterSpacing: 8,
    ...shadows.sm,
  },
  verifyButton: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 80,
    ...shadows.sm,
  },
  verifyButtonDisabled: {
    backgroundColor: colors.border,
  },
  verifyButtonText: {
    fontSize: fonts.md,
    fontWeight: fontWeights.semibold,
    color: colors.white,
  },
  resendRow: {
    marginTop: spacing.md,
    alignItems: 'center',
  },
  resendText: {
    fontSize: fonts.sm,
    color: colors.primary,
    fontWeight: fontWeights.medium,
  },

  // Errors
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.errorLight,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  errorText: {
    fontSize: fonts.sm,
    color: colors.error,
    flex: 1,
  },

  // Continue button
  continueButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.lg,
    gap: spacing.sm,
    ...shadows.md,
  },
  continueButtonDisabled: {
    backgroundColor: colors.border,
  },
  continueButtonText: {
    fontSize: fonts.lg,
    fontWeight: fontWeights.semibold,
    color: colors.white,
  },
});
