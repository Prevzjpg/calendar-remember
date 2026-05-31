import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  TouchableOpacity,
  Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, fontWeights, spacing, borderRadius, shadows } from '../utils/theme';
import { SCREEN_STATES, EXAMPLE_PHRASES } from '../utils/constants';
import { useVoiceToCalendar } from '../hooks/useVoiceToCalendar';
import { useSpeechServiceEvents } from '../services/speechService';
import { useLanguage } from '../context/LanguageContext';
import { useCalendar } from '../context/CalendarContext';
import { useAuth } from '../context/AuthContext';

// Components
import SpeakButton from '../components/SpeakButton';
import ConfirmationCard from '../components/ConfirmationCard';
import LoadingOverlay from '../components/LoadingOverlay';
import ErrorCard from '../components/ErrorCard';
import SuccessAnimation from '../components/SuccessAnimation';
import CalendarHeader from '../components/CalendarHeader';

/**
 * Home Screen - Voice-to-Calendar Flow
 * KISS: Keep It Simple Stupid - designed for seniors
 */
export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { t, language } = useLanguage();
  const { canEdit, activeCalendar } = useCalendar();
  const { userProfile } = useAuth();
  const [textInput, setTextInput] = useState('');
  const [liveTranscript, setLiveTranscript] = useState('');
  const [editableTranscript, setEditableTranscript] = useState('');
  const [audioLevel, setAudioLevel] = useState(0);
  const transcriptRef = useRef('');
  const accumulatedRef = useRef('');
  const silenceTimerRef = useRef(null);
  const lastVoiceActivityRef = useRef(0);
  const speechPauseMs = userProfile?.speechPauseMs ?? 5000;

  const {
    screenState,
    pendingEvent,
    partialTranscript,
    error,
    speechAvailable,
    startListening,
    stopListeningWithTranscript,
    confirmTranscript,
    processText,
    confirmEvent,
    cancel,
    retry,
    openSettings,
    setPartialTranscript,
  } = useVoiceToCalendar();

  const stopSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearInterval(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  // Speech recognition events
  useSpeechServiceEvents({
    onStart: () => {
      setLiveTranscript('');
      setAudioLevel(0);
      transcriptRef.current = '';
      accumulatedRef.current = '';
      lastVoiceActivityRef.current = Date.now();
      stopSilenceTimer();
      // Poll every 500ms — auto-stop when silence exceeds speechPauseMs
      silenceTimerRef.current = setInterval(() => {
        if (Date.now() - lastVoiceActivityRef.current > speechPauseMs) {
          stopSilenceTimer();
          const transcript = transcriptRef.current;
          stopListeningWithTranscript(transcript);
        }
      }, 500);
    },
    onEnd: () => {
      setAudioLevel(0);
      stopSilenceTimer();
    },
    onResult: (transcript, isFinal) => {
      lastVoiceActivityRef.current = Date.now();
      let fullText;
      if (isFinal) {
        accumulatedRef.current = accumulatedRef.current
          ? `${accumulatedRef.current} ${transcript}`
          : transcript;
        fullText = accumulatedRef.current;
      } else {
        fullText = accumulatedRef.current
          ? `${accumulatedRef.current} ${transcript}`
          : transcript;
      }
      setLiveTranscript(fullText);
      transcriptRef.current = fullText;
      if (setPartialTranscript) {
        setPartialTranscript(fullText);
      }
    },
    onError: () => {
      setAudioLevel(0);
      stopSilenceTimer();
    },
    onVolumeChange: (volume) => {
      setAudioLevel(volume);
      if (volume > 0.05) {
        lastVoiceActivityRef.current = Date.now();
      }
    },
  });

  // Set editable transcript when entering review state
  useEffect(() => {
    if (screenState === SCREEN_STATES.REVIEWING && partialTranscript) {
      setEditableTranscript(partialTranscript);
    }
  }, [screenState, partialTranscript]);

  const handleTextSubmit = () => {
    if (textInput.trim()) {
      processText(textInput.trim());
      setTextInput('');
      Keyboard.dismiss();
    }
  };

  const handleStopListening = useCallback(() => {
    const transcript = transcriptRef.current || liveTranscript;
    stopListeningWithTranscript(transcript);
  }, [liveTranscript, stopListeningWithTranscript]);

  // ============================================
  // IDLE STATE - Big mic button + simple text input
  // ============================================
  const renderIdleContent = () => (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <View style={styles.idleContainer}>
        {/* Calendar header */}
        <CalendarHeader />

        {/* View-only message for viewers */}
        {!canEdit ? (
          <View style={styles.viewOnlyContainer}>
            <View style={styles.viewOnlyIconCircle}>
              <Ionicons name="eye-outline" size={48} color={colors.primary} />
            </View>
            <Text style={styles.viewOnlyTitle}>
              {language === 'fr'
                ? `Calendrier de ${activeCalendar?.ownerName || ''}`
                : `${activeCalendar?.ownerName || ''}'s Calendar`}
            </Text>
            <Text style={styles.viewOnlySubtext}>
              {language === 'fr' ? 'Lecture seule' : 'View only'}
            </Text>
          </View>
        ) : (
          <>
            {/* Mic button - the main action */}
            {speechAvailable && (
              <View style={styles.micSection}>
                <SpeakButton
                  state="idle"
                  onPress={startListening}
                  label={t('tapToSpeak')}
                  audioLevel={0}
                />
              </View>
            )}

            {/* Example phrases */}
            <View style={styles.examplesSection}>
              <Text style={styles.examplesLabel}>
                {language === 'fr' ? 'Par exemple :' : 'For example:'}
              </Text>
              {(EXAMPLE_PHRASES[language] || EXAMPLE_PHRASES.en).map((phrase, i) => (
                <TouchableOpacity
                  key={i}
                  style={styles.exampleChip}
                  onPress={() => processText(phrase)}
                  activeOpacity={0.7}
                >
                  <Ionicons name="mic-outline" size={16} color={colors.primary} />
                  <Text style={styles.exampleText}>"{phrase}"</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Text input - simple fallback */}
            <View style={styles.textInputSection}>
              <View style={styles.textInputRow}>
                <TextInput
                  style={styles.textInput}
                  placeholder={language === 'fr' ? 'Ou tapez ici...' : 'Or type here...'}
                  placeholderTextColor={colors.textMuted}
                  value={textInput}
                  onChangeText={setTextInput}
                  returnKeyType="send"
                  onSubmitEditing={handleTextSubmit}
                />
                <TouchableOpacity
                  style={[styles.sendButton, !textInput.trim() && styles.sendButtonDisabled]}
                  onPress={handleTextSubmit}
                  disabled={!textInput.trim()}
                >
                  <Ionicons
                    name="send"
                    size={24}
                    color={textInput.trim() ? colors.white : colors.textMuted}
                  />
                </TouchableOpacity>
              </View>
            </View>
          </>
        )}
      </View>
    </TouchableWithoutFeedback>
  );

  // ============================================
  // LISTENING STATE - Pulsing button + live transcript
  // ============================================
  const renderListeningContent = () => (
    <View style={styles.listeningContainer}>
      <SpeakButton
        state="listening"
        onStop={handleStopListening}
        label={t('tapToStop')}
        audioLevel={audioLevel}
      />

      {/* Live transcript - just the text, no labels */}
      <View style={styles.transcriptBox}>
        {liveTranscript ? (
          <Text style={styles.transcriptText}>"{liveTranscript}"</Text>
        ) : (
          <View style={styles.listeningHint}>
            <Ionicons name="mic" size={28} color={colors.primary} />
            <Text style={styles.listeningHintText}>
              {language === 'fr' ? 'Parlez...' : 'Speak...'}
            </Text>
          </View>
        )}
      </View>
    </View>
  );

  // ============================================
  // REVIEWING STATE - Edit transcript before processing
  // ============================================
  const renderReviewingContent = () => (
    <View style={styles.reviewContainer}>
      <Text style={styles.reviewTitle}>
        {language === 'fr' ? 'Vérifiez :' : 'Check this:'}
      </Text>

      <View style={styles.reviewInputCard}>
        <TextInput
          style={styles.reviewInput}
          value={editableTranscript}
          onChangeText={setEditableTranscript}
          multiline
          autoFocus
          placeholder={language === 'fr' ? 'Votre texte...' : 'Your text...'}
          placeholderTextColor={colors.textMuted}
        />
      </View>

      <View style={styles.reviewButtons}>
        <TouchableOpacity
          style={[styles.reviewButton, styles.reviewButtonPrimary]}
          onPress={() => confirmTranscript(editableTranscript)}
          disabled={!editableTranscript.trim()}
        >
          <Ionicons name="checkmark" size={28} color={colors.white} />
          <Text style={styles.reviewButtonTextPrimary}>
            {language === 'fr' ? 'OK' : 'OK'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.reviewButton, styles.reviewButtonSecondary]}
          onPress={() => {
            setEditableTranscript('');
            startListening();
          }}
        >
          <Ionicons name="mic" size={24} color={colors.primary} />
          <Text style={styles.reviewButtonTextSecondary}>
            {language === 'fr' ? 'Reparler' : 'Retry'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  // ============================================
  // MAIN RENDER
  // ============================================
  const renderContent = () => {
    switch (screenState) {
      case SCREEN_STATES.LISTENING:
        return renderListeningContent();

      case SCREEN_STATES.REVIEWING:
        return renderReviewingContent();

      case SCREEN_STATES.PROCESSING:
        return <LoadingOverlay />;

      case SCREEN_STATES.CONFIRMING:
        return (
          <ConfirmationCard
            event={pendingEvent}
            onConfirm={confirmEvent}
            onCancel={cancel}
          />
        );

      case SCREEN_STATES.SUCCESS:
        return <SuccessAnimation eventTitle={pendingEvent?.title} />;

      case SCREEN_STATES.ERROR:
        return (
          <ErrorCard
            error={error}
            onRetry={retry}
            onOpenSettings={openSettings}
            onCancel={cancel}
          />
        );

      case SCREEN_STATES.IDLE:
      default:
        return renderIdleContent();
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View
        style={[
          styles.inner,
          {
            paddingTop: insets.top + spacing.md,
            paddingLeft: insets.left + spacing.lg,
            paddingRight: insets.right + spacing.lg,
            paddingBottom: spacing.md,
          },
        ]}
      >
        {renderContent()}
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
  },

  // IDLE STATE
  idleContainer: {
    flex: 1,
    justifyContent: 'space-between',
  },
  viewOnlyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewOnlyIconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  viewOnlyTitle: {
    fontSize: fonts.xl,
    fontWeight: fontWeights.bold,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  viewOnlySubtext: {
    fontSize: fonts.lg,
    color: colors.textSecondary,
  },
  micSection: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  examplesSection: {
    paddingHorizontal: spacing.xs,
    paddingBottom: spacing.md,
  },
  examplesLabel: {
    fontSize: fonts.sm,
    color: colors.textMuted,
    marginBottom: spacing.sm,
  },
  exampleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.sm,
    ...shadows.sm,
  },
  exampleText: {
    fontSize: fonts.sm,
    color: colors.textSecondary,
    fontStyle: 'italic',
    flex: 1,
  },
  textInputSection: {
    paddingBottom: spacing.lg,
  },
  textInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    ...shadows.sm,
  },
  textInput: {
    flex: 1,
    fontSize: fonts.lg,
    color: colors.text,
    paddingVertical: spacing.md,
  },
  sendButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: colors.border,
  },

  // LISTENING STATE
  listeningContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  transcriptBox: {
    marginTop: spacing.xxl,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    width: '100%',
    minHeight: 80,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.md,
  },
  transcriptText: {
    fontSize: fonts.xl,
    color: colors.text,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  listeningHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  listeningHintText: {
    fontSize: fonts.lg,
    color: colors.primary,
    fontWeight: fontWeights.medium,
  },

  // REVIEWING STATE
  reviewContainer: {
    flex: 1,
    paddingTop: spacing.xl,
  },
  reviewTitle: {
    fontSize: fonts.xl,
    fontWeight: fontWeights.bold,
    color: colors.text,
    marginBottom: spacing.lg,
  },
  reviewInputCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: 2,
    borderColor: colors.primary,
    marginBottom: spacing.xl,
    ...shadows.md,
  },
  reviewInput: {
    fontSize: fonts.xl,
    color: colors.text,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  reviewButtons: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  reviewButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.lg,
    borderRadius: borderRadius.lg,
    gap: spacing.sm,
  },
  reviewButtonPrimary: {
    backgroundColor: colors.success,
    flex: 2,
  },
  reviewButtonSecondary: {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.primary,
    flex: 1,
  },
  reviewButtonTextPrimary: {
    fontSize: fonts.xl,
    fontWeight: fontWeights.bold,
    color: colors.white,
  },
  reviewButtonTextSecondary: {
    fontSize: fonts.md,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
  },
});
