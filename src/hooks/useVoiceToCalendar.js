import { useCallback, useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../context/LanguageContext';
import { useCalendar } from '../context/CalendarContext';
import { SpeechService } from '../services/speechService';
import { ClaudeService } from '../services/claudeService';
import { CalendarService } from '../services/calendarService';
import { PermissionService } from '../services/permissionService';
import { FeedbackService } from '../services/feedbackService';
import { ERROR_TYPES, DEFAULTS, SCREEN_STATES } from '../utils/constants';

/**
 * Main hook that orchestrates the voice-to-calendar flow
 * Handles: permissions → listening → parsing → confirming → creating
 */
export function useVoiceToCalendar() {
  const { state, actions } = useApp();
  const { getSpeechLang, language } = useLanguage();
  const { addEvent: addEventToFirestore } = useCalendar();
  const [speechAvailable, setSpeechAvailable] = useState(false);

  // Check if speech recognition is available
  useEffect(() => {
    async function checkSpeech() {
      try {
        const available = await SpeechService.isAvailable();
        setSpeechAvailable(available);
      } catch (e) {
        console.log('Speech recognition not available:', e.message);
        setSpeechAvailable(false);
      }
    }
    checkSpeech();
  }, []);

  /**
   * Handle speech recognition errors
   */
  const handleSpeechError = useCallback(
    (event) => {
      const errorCode = event?.error || event?.code || '';

      // Ignore "aborted" errors - these happen when we intentionally stop
      if (errorCode === 'aborted' || errorCode === 'canceled') {
        console.log('Speech was stopped intentionally, ignoring error');
        return;
      }

      let errorType = ERROR_TYPES.SPEECH_NO_MATCH;

      switch (errorCode) {
        case 'network':
        case 'network-error':
          errorType = ERROR_TYPES.SPEECH_NETWORK;
          break;
        case 'not-allowed':
        case 'permission-denied':
          errorType = ERROR_TYPES.PERMISSION_MICROPHONE;
          break;
        case 'service-not-allowed':
          errorType = ERROR_TYPES.PERMISSION_SPEECH;
          break;
        case 'no-speech':
        case 'speech-timeout':
        case 'no_match':
          errorType = ERROR_TYPES.SPEECH_NO_MATCH;
          break;
        default:
          errorType = ERROR_TYPES.SPEECH_NO_MATCH;
      }

      FeedbackService.hapticError();
      actions.setError(errorType);
    },
    [actions]
  );

  /**
   * Process the transcript through Claude API
   */
  const processTranscript = useCallback(
    async (transcript) => {
      if (!transcript || transcript.trim().length === 0) {
        actions.setError(ERROR_TYPES.SPEECH_NO_MATCH);
        return;
      }

      actions.startProcessing();
      FeedbackService.feedbackProcessing();

      try {
        let parsedEvent;

        // Parse via Cloud Function (falls back to local regex if unavailable)
        parsedEvent = await ClaudeService.parseEventFromText(transcript, language);

        if (parsedEvent.error) {
          actions.setError({
            ...ERROR_TYPES.PARSE_FAILED,
            message: parsedEvent.error,
          });
          return;
        }

        // Success - show confirmation
        actions.setPendingEvent(parsedEvent);
        FeedbackService.hapticSuccess();
      } catch (error) {
        console.error('Error processing transcript:', error);
        actions.setError(ERROR_TYPES.NETWORK_ERROR);
      }
    },
    [actions, language]
  );

  /**
   * Start the voice input flow
   */
  const startListening = useCallback(async () => {
    if (!speechAvailable) {
      actions.setError(ERROR_TYPES.SPEECH_NOT_AVAILABLE);
      return;
    }

    try {
      // Check and request permissions
      const permissions = await PermissionService.checkAllPermissions();

      if (!permissions.speechAvailable) {
        actions.setError(ERROR_TYPES.SPEECH_NOT_AVAILABLE);
        return;
      }

      if (!permissions.microphone) {
        const granted = await PermissionService.requestMicrophonePermission();
        if (!granted) {
          actions.setError(ERROR_TYPES.PERMISSION_MICROPHONE);
          return;
        }
      }

      // Start listening state
      actions.startListening();
      FeedbackService.hapticMedium();

      // Start speech recognition with the user's selected language
      SpeechService.startListening({
        lang: getSpeechLang(),
      }).then((result) => {
        // This resolves when speech recognition ends naturally (silence detection)
        console.log('Speech ended naturally with result:', result);
        if (result?.transcript && state.screenState === SCREEN_STATES.LISTENING) {
          processTranscript(result.transcript);
        }
      }).catch((error) => {
        console.log('Speech recognition error:', error);
        if (state.screenState === SCREEN_STATES.LISTENING) {
          handleSpeechError(error);
        }
      });

    } catch (error) {
      console.error('Error in startListening:', error);
      handleSpeechError(error);
    }
  }, [actions, handleSpeechError, speechAvailable, processTranscript, state.screenState, getSpeechLang]);

  /**
   * Stop listening and go to review state
   */
  const stopListeningWithTranscript = useCallback(async (transcript) => {
    try {
      // Stop the speech recognition
      SpeechService.stop();
      FeedbackService.hapticMedium();

      console.log('stopListeningWithTranscript called with:', transcript);

      if (transcript && transcript.trim().length > 0) {
        // Go to review state so user can edit before processing
        actions.startReviewing(transcript);
      } else {
        // No transcript - show error
        actions.setError(ERROR_TYPES.SPEECH_NO_MATCH);
      }
    } catch (error) {
      console.error('Error stopping speech:', error);
      handleSpeechError(error);
    }
  }, [actions, handleSpeechError]);

  /**
   * Confirm the reviewed transcript and process it
   */
  const confirmTranscript = useCallback(
    async (transcript) => {
      if (transcript && transcript.trim().length > 0) {
        await processTranscript(transcript);
      } else {
        actions.setError(ERROR_TYPES.SPEECH_NO_MATCH);
      }
    },
    [processTranscript, actions]
  );

  /**
   * Process text input (for text fallback)
   */
  const processText = useCallback(
    async (text) => {
      await processTranscript(text);
    },
    [processTranscript]
  );

  /**
   * Confirm and create the event
   * @param {Object} editedEvent - The event with user's edits (title, date, time, reminders)
   */
  const confirmEvent = useCallback(async (editedEvent) => {
    // Use edited event if provided, otherwise fall back to pending event
    const eventToCreate = editedEvent || state.pendingEvent;
    if (!eventToCreate) return;

    try {
      // Check calendar permission
      const hasPermission = await PermissionService.checkCalendarPermission();
      if (!hasPermission) {
        const granted = await PermissionService.requestCalendarPermission();
        if (!granted) {
          actions.setError(ERROR_TYPES.PERMISSION_CALENDAR);
          return;
        }
      }

      FeedbackService.hapticMedium();

      // Create the event in device calendar (non-blocking — emulator may have no calendar)
      try {
        await CalendarService.createEvent({
          title: eventToCreate.title,
          startDate: eventToCreate.startDate,
          endDate: eventToCreate.endDate,
          reminders: eventToCreate.reminders,
          notes: eventToCreate.notes || '',
          location: eventToCreate.location || '',
          recurrenceRule: eventToCreate.recurrenceRule || null,
        });
      } catch (calendarError) {
        console.warn('Device calendar write failed (no calendar configured?):', calendarError.message);
      }

      // Persist to Firestore (shared calendar)
      try {
        await addEventToFirestore({
          title: eventToCreate.title,
          startDate: eventToCreate.startDate,
          endDate: eventToCreate.endDate,
          reminders: eventToCreate.reminders || DEFAULTS.DEFAULT_REMINDERS,
          notes: eventToCreate.notes || '',
          location: eventToCreate.location || '',
          recurrenceRule: eventToCreate.recurrenceRule || null,
        });
      } catch (firestoreError) {
        console.warn('Failed to save event to Firestore (offline?):', firestoreError);
      }

      // Show success
      actions.showSuccess();
      await FeedbackService.feedbackSuccess(eventToCreate.title);

      // Reset after delay
      setTimeout(() => {
        actions.reset();
      }, DEFAULTS.SUCCESS_DISPLAY_MS);
    } catch (error) {
      console.error('Error creating event:', error);
      actions.setError(ERROR_TYPES.CALENDAR_CREATE_FAILED);
    }
  }, [state.pendingEvent, actions, addEventToFirestore]);

  /**
   * Cancel the current flow
   */
  const cancel = useCallback(() => {
    SpeechService.abort();
    FeedbackService.feedbackCancel();
    actions.reset();
  }, [actions]);

  /**
   * Retry after error
   */
  const retry = useCallback(() => {
    actions.reset();
  }, [actions]);

  /**
   * Open settings for permissions
   */
  const openSettings = useCallback(() => {
    PermissionService.openSettings();
  }, []);

  return {
    // State
    screenState: state.screenState,
    pendingEvent: state.pendingEvent,
    partialTranscript: state.partialTranscript,
    error: state.error,
    speechAvailable,
    isListening: state.screenState === SCREEN_STATES.LISTENING,
    isReviewing: state.screenState === SCREEN_STATES.REVIEWING,
    isProcessing: state.screenState === SCREEN_STATES.PROCESSING,
    isConfirming: state.screenState === SCREEN_STATES.CONFIRMING,
    isSuccess: state.screenState === SCREEN_STATES.SUCCESS,
    isError: state.screenState === SCREEN_STATES.ERROR,

    // Actions
    startListening,
    stopListeningWithTranscript,
    confirmTranscript,
    processText,
    confirmEvent,
    cancel,
    retry,
    openSettings,
    setPartialTranscript: actions.setPartialTranscript,
  };
}
