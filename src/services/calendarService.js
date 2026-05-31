import * as Calendar from 'expo-calendar';
import { Platform } from 'react-native';

const APP_CALENDAR_NAME = 'Calendar Remember';

/**
 * Calendar Service for event management
 */
export const CalendarService = {
  /**
   * Get or create the app's dedicated calendar on Google (so it syncs)
   */
  async getOrCreateAppCalendar() {
    try {
      // Get all calendars
      const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);

      console.log('Looking for app calendar among:', calendars.map(c => ({
        title: c.title,
        type: c.source?.type,
        id: c.id,
      })));

      // Look for our app's calendar
      let appCalendar = calendars.find((cal) => cal.title === APP_CALENDAR_NAME);

      if (appCalendar) {
        console.log('Found existing app calendar:', appCalendar.id);
        return appCalendar.id;
      }

      // Find Google Calendar source to create our calendar there (so it syncs)
      let calendarSource = null;

      if (Platform.OS === 'android') {
        const googleCalendar = calendars.find(
          (cal) =>
            cal.accessLevel === Calendar.CalendarAccessLevel.OWNER &&
            cal.source?.type === 'com.google'
        );
        if (googleCalendar) {
          calendarSource = googleCalendar.source;
        }
      } else if (Platform.OS === 'ios') {
        const defaultCalendar = await Calendar.getDefaultCalendarAsync();
        calendarSource = defaultCalendar.source;
      }

      // Fallback to any available source
      if (!calendarSource && calendars.length > 0) {
        calendarSource = calendars[0].source;
      }

      if (!calendarSource) {
        throw new Error('No calendar source available');
      }

      console.log('Creating app calendar with source:', calendarSource);

      const newCalendarId = await Calendar.createCalendarAsync({
        title: APP_CALENDAR_NAME,
        color: '#2563EB', // Our primary color
        entityType: Calendar.EntityTypes.EVENT,
        sourceId: calendarSource.id,
        source: calendarSource,
        name: APP_CALENDAR_NAME,
        ownerAccount: calendarSource.name || 'personal',
        accessLevel: Calendar.CalendarAccessLevel.OWNER,
      });

      console.log('Created new app calendar:', newCalendarId);
      return newCalendarId;
    } catch (error) {
      console.error('Error getting/creating app calendar:', error);
      throw error;
    }
  },

  /**
   * Get the user's primary Google Calendar (or best available calendar)
   * Returns the calendar ID directly for adding events
   */
  async getPrimaryCalendar() {
    const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);

    console.log('=== AVAILABLE CALENDARS ===');
    calendars.forEach((c, i) => {
      console.log(`[${i}] "${c.title}" - type: ${c.source?.type}, access: ${c.accessLevel}, primary: ${c.isPrimary}, id: ${c.id}`);
    });

    // On Android, look for Google Calendar
    if (Platform.OS === 'android') {
      // Find primary Google Calendar (check both isPrimary and title patterns)
      const primaryGoogle = calendars.find(
        (cal) =>
          cal.accessLevel === Calendar.CalendarAccessLevel.OWNER &&
          (cal.source?.type === 'com.google' || cal.ownerAccount?.includes('@gmail.com') || cal.ownerAccount?.includes('@googlemail.com'))
      );

      if (primaryGoogle) {
        console.log('>>> Using Google Calendar:', primaryGoogle.title, 'id:', primaryGoogle.id);
        return primaryGoogle.id;
      }

      // Try to find any calendar with google in the source
      const anyGoogle = calendars.find(
        (cal) =>
          cal.source?.type?.toLowerCase().includes('google') ||
          cal.source?.name?.toLowerCase().includes('google')
      );

      if (anyGoogle) {
        console.log('>>> Using Google-related Calendar:', anyGoogle.title);
        return anyGoogle.id;
      }
    }

    // On iOS, use default calendar
    if (Platform.OS === 'ios') {
      const defaultCalendar = await Calendar.getDefaultCalendarAsync();
      if (defaultCalendar) {
        console.log('Using iOS default calendar:', defaultCalendar.title);
        return defaultCalendar.id;
      }
    }

    // Fallback: any calendar with owner access
    const ownedCalendar = calendars.find(
      (cal) => cal.accessLevel === Calendar.CalendarAccessLevel.OWNER
    );

    if (ownedCalendar) {
      console.log('Using fallback calendar:', ownedCalendar.title);
      return ownedCalendar.id;
    }

    // Last resort: first available calendar
    if (calendars.length > 0) {
      console.log('Using first available calendar:', calendars[0].title);
      return calendars[0].id;
    }

    throw new Error('No calendars available on this device');
  },

  /**
   * Get the default calendar source based on platform
   * @deprecated Use getPrimaryCalendar instead
   */
  async getDefaultCalendarSource() {
    if (Platform.OS === 'ios') {
      const defaultCalendar = await Calendar.getDefaultCalendarAsync();
      return defaultCalendar.source;
    }

    // For Android, find a Google account first
    const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);

    // Prefer Google calendars
    const googleCalendar = calendars.find(
      (cal) =>
        cal.accessLevel === Calendar.CalendarAccessLevel.OWNER &&
        cal.source?.type === 'com.google'
    );

    if (googleCalendar) {
      return googleCalendar.source;
    }

    // Fallback to local calendars
    const localCalendar = calendars.find(
      (cal) =>
        cal.accessLevel === Calendar.CalendarAccessLevel.OWNER &&
        cal.source?.type === 'LOCAL'
    );

    if (localCalendar) {
      return localCalendar.source;
    }

    // Fallback to any available calendar
    if (calendars.length > 0) {
      return calendars[0].source;
    }

    // Create a local source if none exists
    return {
      isLocalAccount: true,
      name: APP_CALENDAR_NAME,
      type: 'LOCAL',
    };
  },

  /**
   * Create a calendar event with reminder
   * @param {Object} eventData - Event details
   * @returns {Promise<string>} - Event ID
   */
  async createEvent({
    title,
    startDate,
    endDate,
    reminders = [1440, 120],
    notes = '',
    location = '',
    recurrenceRule = null
  }) {
    try {
      // Add directly to user's primary Google Calendar (guaranteed to sync)
      const calendarId = await this.getPrimaryCalendar();

      // Ensure dates are Date objects
      const start = startDate instanceof Date ? startDate : new Date(startDate);
      const end = endDate instanceof Date ? endDate : new Date(endDate);

      // Convert reminders array to alarms
      // Handle both array format and legacy single number
      const reminderArray = Array.isArray(reminders) ? reminders : [reminders];
      const alarms = reminderArray
        .filter(minutes => minutes > 0)
        .map(minutes => ({ relativeOffset: -minutes }));

      const eventDetails = {
        title,
        startDate: start,
        endDate: end,
        notes,
        location,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        alarms,
      };

      // Add recurrence rule if provided
      if (recurrenceRule && recurrenceRule.frequency) {
        eventDetails.recurrenceRule = {
          frequency: Calendar.Frequency[recurrenceRule.frequency],
          interval: recurrenceRule.interval || 1,
        };
        if (recurrenceRule.occurrence) {
          eventDetails.recurrenceRule.occurrence = recurrenceRule.occurrence;
        }
        if (recurrenceRule.endDate) {
          eventDetails.recurrenceRule.endDate = recurrenceRule.endDate instanceof Date
            ? recurrenceRule.endDate
            : new Date(recurrenceRule.endDate);
        }
      }

      const eventId = await Calendar.createEventAsync(calendarId, eventDetails);

      console.log('Event created:', eventId);
      return eventId;
    } catch (error) {
      console.error('Error creating event:', error);
      throw error;
    }
  },

  /**
   * Get upcoming events from the app's calendar only
   * @param {number} days - Number of days to look ahead
   * @returns {Promise<Array>} - List of events
   */
  async getUpcomingEvents(days = 30) {
    try {
      // Get events from user's primary calendar
      const calendarId = await this.getPrimaryCalendar();

      const startDate = new Date();
      const endDate = new Date();
      endDate.setDate(endDate.getDate() + days);

      const events = await Calendar.getEventsAsync(
        [calendarId],
        startDate,
        endDate
      );

      // Sort by start date
      events.sort((a, b) => new Date(a.startDate) - new Date(b.startDate));

      return events.map((event) => ({
        id: event.id,
        title: event.title,
        startDate: new Date(event.startDate),
        endDate: new Date(event.endDate),
        notes: event.notes,
        alarms: event.alarms,
      }));
    } catch (error) {
      console.error('Error getting events:', error);
      return [];
    }
  },

  /**
   * Get all events from all calendars (for broader view)
   * @param {number} days - Number of days to look ahead
   * @returns {Promise<Array>} - List of events
   */
  async getAllUpcomingEvents(days = 30) {
    try {
      const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
      const calendarIds = calendars.map((cal) => cal.id);

      const startDate = new Date();
      const endDate = new Date();
      endDate.setDate(endDate.getDate() + days);

      const events = await Calendar.getEventsAsync(
        calendarIds,
        startDate,
        endDate
      );

      // Sort by start date
      events.sort((a, b) => new Date(a.startDate) - new Date(b.startDate));

      return events.map((event) => ({
        id: event.id,
        title: event.title,
        startDate: new Date(event.startDate),
        endDate: new Date(event.endDate),
        notes: event.notes,
        calendarId: event.calendarId,
      }));
    } catch (error) {
      console.error('Error getting all events:', error);
      return [];
    }
  },

  /**
   * Delete an event
   * @param {string} eventId - Event ID to delete
   * @returns {Promise<boolean>} - Success status
   */
  async deleteEvent(eventId) {
    try {
      await Calendar.deleteEventAsync(eventId);
      return true;
    } catch (error) {
      console.error('Error deleting event:', error);
      return false;
    }
  },

  /**
   * Update an event
   * @param {string} eventId - Event ID
   * @param {Object} updates - Fields to update
   * @returns {Promise<boolean>} - Success status
   */
  async updateEvent(eventId, updates) {
    try {
      await Calendar.updateEventAsync(eventId, updates);
      return true;
    } catch (error) {
      console.error('Error updating event:', error);
      return false;
    }
  },
};
