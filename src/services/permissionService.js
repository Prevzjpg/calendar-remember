import * as Calendar from 'expo-calendar';
import { Linking, Platform } from 'react-native';

// Try to import expo-speech-recognition (may not be available in Expo Go)
let ExpoSpeechRecognitionModule = null;

try {
  const speechRecognition = require('expo-speech-recognition');
  ExpoSpeechRecognitionModule = speechRecognition.ExpoSpeechRecognitionModule;
} catch (e) {
  console.log('expo-speech-recognition not available for permissions');
}

/**
 * Unified permission service for Calendar Remember
 */
export const PermissionService = {
  /**
   * Check microphone permission status
   */
  async checkMicrophonePermission() {
    if (!ExpoSpeechRecognitionModule) {
      return false;
    }
    try {
      const result = await ExpoSpeechRecognitionModule.getPermissionsAsync();
      return result.granted;
    } catch (e) {
      console.error('Error checking microphone permission:', e);
      return false;
    }
  },

  /**
   * Request microphone permission
   */
  async requestMicrophonePermission() {
    if (!ExpoSpeechRecognitionModule) {
      return false;
    }
    try {
      const result = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      return result.granted;
    } catch (e) {
      console.error('Error requesting microphone permission:', e);
      return false;
    }
  },

  /**
   * Check if speech recognition is available
   */
  async checkSpeechRecognitionAvailable() {
    if (!ExpoSpeechRecognitionModule) {
      return false;
    }
    try {
      const available = await ExpoSpeechRecognitionModule.isRecognitionAvailable();
      return available;
    } catch (e) {
      console.error('Error checking speech recognition availability:', e);
      return false;
    }
  },

  /**
   * Check calendar permission status
   */
  async checkCalendarPermission() {
    try {
      const { status } = await Calendar.getCalendarPermissionsAsync();
      return status === 'granted';
    } catch (e) {
      console.error('Error checking calendar permission:', e);
      return false;
    }
  },

  /**
   * Request calendar permission
   */
  async requestCalendarPermission() {
    try {
      const { status } = await Calendar.requestCalendarPermissionsAsync();
      return status === 'granted';
    } catch (e) {
      console.error('Error requesting calendar permission:', e);
      return false;
    }
  },

  /**
   * Check all required permissions at once
   */
  async checkAllPermissions() {
    const [microphone, calendar, speechAvailable] = await Promise.all([
      this.checkMicrophonePermission(),
      this.checkCalendarPermission(),
      this.checkSpeechRecognitionAvailable(),
    ]);

    return {
      microphone,
      calendar,
      speechAvailable,
    };
  },

  /**
   * Request all required permissions
   */
  async requestAllPermissions() {
    const microphone = await this.requestMicrophonePermission();
    const calendar = await this.requestCalendarPermission();
    const speechAvailable = await this.checkSpeechRecognitionAvailable();

    return {
      microphone,
      calendar,
      speechAvailable,
    };
  },

  /**
   * Open device settings for the app
   */
  openSettings() {
    if (Platform.OS === 'ios') {
      Linking.openURL('app-settings:');
    } else {
      Linking.openSettings();
    }
  },
};
