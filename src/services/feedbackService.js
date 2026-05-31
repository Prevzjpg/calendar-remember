import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
import { formatDateTimeForDisplay, formatReminderForDisplay } from '../utils/dateUtils';

/**
 * Feedback Service for haptics and text-to-speech
 * Provides tactile and audio feedback for seniors
 */
export const FeedbackService = {
  // ==================== HAPTIC FEEDBACK ====================

  /**
   * Light haptic feedback - for button touches
   */
  hapticLight() {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  },

  /**
   * Medium haptic feedback - for confirmations
   */
  hapticMedium() {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  },

  /**
   * Heavy haptic feedback - for important actions
   */
  hapticHeavy() {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    }
  },

  /**
   * Success haptic pattern
   */
  hapticSuccess() {
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  },

  /**
   * Error haptic pattern
   */
  hapticError() {
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  },

  /**
   * Warning haptic pattern
   */
  hapticWarning() {
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }
  },

  // ==================== TEXT-TO-SPEECH ====================

  /**
   * Speak text aloud
   * @param {string} text - Text to speak
   * @param {Object} options - Speech options
   */
  async speak(text, options = {}) {
    const {
      language = 'en-US',
      pitch = 1.0,
      rate = 0.9, // Slightly slower for seniors
    } = options;

    return new Promise((resolve) => {
      Speech.speak(text, {
        language,
        pitch,
        rate,
        onDone: resolve,
        onError: resolve, // Don't fail silently
      });
    });
  },

  /**
   * Stop any ongoing speech
   */
  stopSpeaking() {
    Speech.stop();
  },

  /**
   * Check if currently speaking
   */
  async isSpeaking() {
    return await Speech.isSpeakingAsync();
  },

  // ==================== COMBINED FEEDBACK ====================

  /**
   * Provide feedback when starting to listen
   */
  async feedbackListeningStart() {
    this.hapticMedium();
    await this.speak("I'm listening", { rate: 1.0 });
  },

  /**
   * Provide feedback when processing
   */
  feedbackProcessing() {
    this.hapticLight();
  },

  /**
   * Speak the event confirmation for the user to verify
   * @param {Object} event - Parsed event
   */
  async speakEventConfirmation(event) {
    const dateTime = formatDateTimeForDisplay(event.startDate);

    // Handle both old single value and new array format
    let reminderText = '';
    if (Array.isArray(event.reminders) && event.reminders.length > 0) {
      const firstReminder = formatReminderForDisplay(event.reminders[0]);
      reminderText = event.reminders.length > 1
        ? `${event.reminders.length} reminders set`
        : `Reminder ${firstReminder}`;
    } else if (event.reminderMinutes) {
      reminderText = `Reminder ${formatReminderForDisplay(event.reminderMinutes)}`;
    }

    const message = `${event.title} on ${dateTime}. ${reminderText}. Tap confirm or edit if needed.`;

    await this.speak(message);
  },

  /**
   * Provide success feedback
   * @param {string} eventTitle - Title of the created event
   */
  async feedbackSuccess(eventTitle) {
    this.hapticSuccess();
    await this.speak(`Done! ${eventTitle} has been added to your calendar.`);
  },

  /**
   * Provide error feedback
   * @param {string} message - Error message
   */
  async feedbackError(message) {
    this.hapticError();
    await this.speak(message || "Something went wrong. Please try again.");
  },

  /**
   * Provide feedback when canceling
   */
  feedbackCancel() {
    this.hapticLight();
  },
};
