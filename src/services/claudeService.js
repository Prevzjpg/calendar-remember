import { getFunctions, httpsCallable } from 'firebase/functions';
import { getAuth } from 'firebase/auth';
import app from '../config/firebase';

// Explicitly initialize auth so the Functions SDK can access
// the current user's token when making callable requests in React Native
getAuth(app);
import { getDateContextForClaude } from '../utils/dateUtils';
import { DEFAULTS } from '../utils/constants';

// Claude is called via Firebase Cloud Function — API key stays server-side
const functions = getFunctions(app);
const parseEventFn = httpsCallable(functions, 'parseEventWithClaude');

/**
 * Claude Service for natural language parsing
 * Routes through Firebase Cloud Function — API key never exposed to the client
 */
export const ClaudeService = {
  /**
   * Parse natural language text into structured event data
   * @param {string} text - The user's spoken text
   * @param {string} language - 'en' or 'fr'
   * @returns {Promise<Object>} - Parsed event or error
   */
  async parseEventFromText(text, language = 'en') {
    if (!text || text.trim().length === 0) {
      return { error: 'No text provided' };
    }

    try {
      // Date context is computed client-side (knows user's local timezone)
      // and sent to the Cloud Function to build the system prompt
      const dateContext = getDateContextForClaude(language);

      const result = await parseEventFn({ text: text.trim(), language, dateContext });
      const parsed = result.data.result;

      // Validate the response
      if (parsed.error) {
        return { error: parsed.error };
      }

      if (!parsed.title || !parsed.startDate) {
        return { error: 'Could not understand the event details' };
      }

      // Handle reminders — support both array and legacy single-value format
      let reminders = DEFAULTS.DEFAULT_REMINDERS;
      if (Array.isArray(parsed.reminders)) {
        reminders = parsed.reminders;
      } else if (typeof parsed.reminderMinutes === 'number') {
        reminders = [parsed.reminderMinutes];
      }

      // Calculate endDate if not provided (1 hour after start)
      let endDate = parsed.endDate ? new Date(parsed.endDate) : null;
      if (!endDate) {
        endDate = new Date(parsed.startDate);
        endDate.setHours(endDate.getHours() + DEFAULTS.DEFAULT_DURATION_HOURS);
      }

      // Parse recurrenceRule if provided
      let recurrenceRule = null;
      if (parsed.recurrenceRule?.frequency) {
        recurrenceRule = {
          frequency: parsed.recurrenceRule.frequency,
          interval: parsed.recurrenceRule.interval || 1,
        };
        if (parsed.recurrenceRule.occurrence) {
          recurrenceRule.occurrence = parsed.recurrenceRule.occurrence;
        }
        if (parsed.recurrenceRule.endDate) {
          recurrenceRule.endDate = new Date(parsed.recurrenceRule.endDate);
        }
      }

      return {
        title: parsed.title,
        startDate: new Date(parsed.startDate),
        endDate,
        location: parsed.location || '',
        notes: parsed.notes || '',
        reminders,
        recurrenceRule,
        confidence: parsed.confidence || 0.8,
        originalText: text,
      };
    } catch (error) {
      console.error('Error parsing event with Claude:', error);

      // Network or function unavailable — use local fallback
      if (
        error.message?.includes('Network') ||
        error.message?.includes('fetch') ||
        error.code === 'functions/unavailable'
      ) {
        console.warn('Cloud Function unavailable, using fallback parser');
        return this.parseEventFallback(text);
      }

      return { error: 'Connection problem. Please check your internet and try again.' };
    }
  },

  /**
   * Fallback parsing using simple regex (no API needed)
   * Used when the Cloud Function is unreachable
   */
  parseEventFallback(text) {
    const now = new Date();
    let startDate = new Date(now);
    startDate.setHours(DEFAULTS.DEFAULT_HOUR, 0, 0, 0);

    const timeMatch = text.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
    if (timeMatch) {
      let hours = parseInt(timeMatch[1], 10);
      const minutes = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
      const ampm = timeMatch[3]?.toLowerCase();
      if (ampm === 'pm' && hours < 12) hours += 12;
      if (ampm === 'am' && hours === 12) hours = 0;
      startDate.setHours(hours, minutes, 0, 0);
    }

    if (text.toLowerCase().includes('tomorrow')) {
      startDate.setDate(startDate.getDate() + 1);
    }

    const endDate = new Date(startDate);
    endDate.setHours(endDate.getHours() + DEFAULTS.DEFAULT_DURATION_HOURS);

    return {
      title: text.substring(0, 50),
      startDate,
      endDate,
      reminders: DEFAULTS.DEFAULT_REMINDERS,
      confidence: 0.5,
      originalText: text,
    };
  },
};
