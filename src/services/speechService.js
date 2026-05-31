import { DEFAULTS } from '../utils/constants';

// Try to import expo-speech-recognition (may not be available in Expo Go)
let ExpoSpeechRecognitionModule = null;
let useSpeechRecognitionEvent = null;

try {
  const speechRecognition = require('expo-speech-recognition');
  ExpoSpeechRecognitionModule = speechRecognition.ExpoSpeechRecognitionModule;
  useSpeechRecognitionEvent = speechRecognition.useSpeechRecognitionEvent;
} catch (e) {
  console.log('expo-speech-recognition not available');
}

/**
 * Speech recognition service wrapper
 * Provides a Promise-based API for speech-to-text
 */

let currentResolve = null;
let currentReject = null;
let finalTranscript = '';
let isIntentionallyStopping = false;

/**
 * Speech Service for voice input
 */
export const SpeechService = {
  /**
   * Check if speech recognition is available on this device
   */
  async isAvailable() {
    if (!ExpoSpeechRecognitionModule) {
      return false;
    }
    try {
      return await ExpoSpeechRecognitionModule.isRecognitionAvailable();
    } catch (e) {
      console.error('Error checking speech availability:', e);
      return false;
    }
  },

  /**
   * Get supported locales for speech recognition
   */
  async getSupportedLocales() {
    if (!ExpoSpeechRecognitionModule) {
      return { locales: [], installedLocales: [] };
    }
    try {
      return await ExpoSpeechRecognitionModule.getSupportedLocales();
    } catch (e) {
      console.error('Error getting supported locales:', e);
      return { locales: [], installedLocales: [] };
    }
  },

  /**
   * Start listening for speech
   * @param {Object} options - Configuration options
   * @param {string} options.lang - Language code (e.g., 'en-US', 'fr-FR')
   * @param {function} options.onPartialResult - Callback for partial results
   * @returns {Promise<{transcript: string, confidence: number}>}
   */
  async startListening(options = {}) {
    if (!ExpoSpeechRecognitionModule) {
      return Promise.reject(new Error('Speech recognition not available'));
    }

    const { lang = 'en-US' } = options;

    // Reset state
    finalTranscript = '';
    isIntentionallyStopping = false;

    return new Promise((resolve, reject) => {
      currentResolve = resolve;
      currentReject = reject;

      try {
        // Build contextual strings based on language
        const contextualStrings = lang.startsWith('fr')
          ? [
              // French calendar vocabulary
              'rendez-vous', 'médecin', 'docteur', 'dentiste',
              'réunion', 'appeler', 'rappel', 'demain', 'matin',
              'après-midi', 'soir', 'aujourd\'hui', 'semaine',
              'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi',
              'samedi', 'dimanche', 'janvier', 'février', 'mars',
              'avril', 'mai', 'juin', 'juillet', 'août',
              'septembre', 'octobre', 'novembre', 'décembre',
              'heure', 'heures', 'midi', 'minuit',
            ]
          : [
              // English calendar vocabulary
              'appointment', 'doctor', 'dentist', 'meeting',
              'reminder', 'call', 'tomorrow', 'morning',
              'afternoon', 'evening', 'today', 'week',
              'monday', 'tuesday', 'wednesday', 'thursday',
              'friday', 'saturday', 'sunday', 'january',
              'february', 'march', 'april', 'may', 'june',
              'july', 'august', 'september', 'october',
              'november', 'december', 'o\'clock', 'noon',
            ];

        ExpoSpeechRecognitionModule.start({
          lang,
          interimResults: true,
          maxAlternatives: 1,
          // IMPORTANT: continuous mode - keeps listening until user stops
          // Better for seniors who may pause while speaking
          continuous: true,
          // Try on-device first (faster, works offline)
          requiresOnDeviceRecognition: false,
          addsPunctuation: true,
          // Vocabulary hints improve accuracy
          contextualStrings,
        });
      } catch (e) {
        reject(e);
      }
    });
  },

  /**
   * Stop listening
   */
  stop() {
    if (!ExpoSpeechRecognitionModule) return;
    try {
      isIntentionallyStopping = true;
      ExpoSpeechRecognitionModule.stop();
    } catch (e) {
      console.error('Error stopping speech recognition:', e);
    }
  },

  /**
   * Abort listening and discard results
   */
  abort() {
    if (!ExpoSpeechRecognitionModule) return;
    try {
      isIntentionallyStopping = true;
      ExpoSpeechRecognitionModule.abort();
    } catch (e) {
      console.error('Error aborting speech recognition:', e);
    }
  },

  /**
   * Check if we're intentionally stopping (to ignore errors)
   */
  isIntentionallyStopping() {
    return isIntentionallyStopping;
  },

  /**
   * Handle speech recognition result
   * Called from the hook in the component
   */
  handleResult(event) {
    if (event.isFinal && event.results && event.results.length > 0) {
      const result = event.results[0];
      // Accumulate segments — continuous mode fires isFinal multiple times
      finalTranscript = finalTranscript
        ? `${finalTranscript} ${result.transcript}`
        : result.transcript;
      // Don't resolve here — let handleEnd resolve with the full accumulated text
    }
  },

  /**
   * Handle speech recognition error
   * Called from the hook in the component
   */
  handleError(event) {
    // Ignore errors when we intentionally stopped
    if (isIntentionallyStopping) {
      console.log('Ignoring error due to intentional stop:', event.error);
      return;
    }

    console.error('Speech recognition error:', event.error, event.message);

    if (currentReject) {
      currentReject({
        code: event.error,
        message: event.message,
      });
      currentResolve = null;
      currentReject = null;
    }
  },

  /**
   * Handle end of speech recognition
   * Called from the hook in the component
   */
  handleEnd() {
    // If we have a transcript but haven't resolved yet, do it now
    if (currentResolve && finalTranscript) {
      currentResolve({
        transcript: finalTranscript,
        confidence: 0.9,
      });
      currentResolve = null;
      currentReject = null;
    } else if (currentReject && !finalTranscript) {
      currentReject({
        code: 'no_match',
        message: 'No speech was detected',
      });
      currentResolve = null;
      currentReject = null;
    }
  },
};

/**
 * Hook to connect speech events to the service
 * Must be used in a component to set up event listeners
 */
export function useSpeechServiceEvents(callbacks = {}) {
  // If speech recognition isn't available, return early
  if (!useSpeechRecognitionEvent) {
    return;
  }

  const { onStart, onEnd, onResult, onError, onVolumeChange } = callbacks;

  useSpeechRecognitionEvent('start', () => {
    onStart?.();
  });

  useSpeechRecognitionEvent('end', () => {
    SpeechService.handleEnd();
    onEnd?.();
  });

  useSpeechRecognitionEvent('result', (event) => {
    // Pass partial results to callback
    if (!event.isFinal && event.results?.[0]) {
      onResult?.(event.results[0].transcript, false);
    }

    // Handle final result
    SpeechService.handleResult(event);

    if (event.isFinal && event.results?.[0]) {
      onResult?.(event.results[0].transcript, true);
    }
  });

  useSpeechRecognitionEvent('error', (event) => {
    // Don't propagate errors when we intentionally stopped
    if (SpeechService.isIntentionallyStopping()) {
      console.log('Ignoring error callback due to intentional stop');
      return;
    }
    SpeechService.handleError(event);
    onError?.(event);
  });

  // Audio volume changes - for visual feedback
  useSpeechRecognitionEvent('volumechange', (event) => {
    // Volume is typically -2 to 10 dB, normalize to 0-1
    const normalizedVolume = Math.max(0, Math.min(1, (event.value + 2) / 12));
    onVolumeChange?.(normalizedVolume);
  });
}
