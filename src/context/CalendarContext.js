import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { AppState } from 'react-native';
import { FirestoreService } from '../services/firestoreService';
import { NotificationService } from '../services/notificationService';
import { TwilioService } from '../services/twilioService';
import { useAuth } from './AuthContext';

const CalendarContext = createContext(null);

export function CalendarProvider({ children }) {
  const { user, userProfile, isAuthenticated } = useAuth();
  const [activeCalendar, setActiveCalendar] = useState(null);
  const [accessibleCalendars, setAccessibleCalendars] = useState([]);
  const [events, setEvents] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState(null);

  // Track known event IDs to detect new events from others
  const knownEventIdsRef = useRef(new Set());
  const initialLoadDoneRef = useRef(false);
  // Track event IDs that already have notifications scheduled
  const scheduledNotifIdsRef = useRef(new Set());

  // Register for push notifications on mount
  useEffect(() => {
    if (isAuthenticated && user) {
      NotificationService.registerForPushNotifications(user.uid);
    }
  }, [isAuthenticated, user]);

  // Load calendars when user is authenticated
  useEffect(() => {
    if (!isAuthenticated || !user) {
      setActiveCalendar(null);
      setAccessibleCalendars([]);
      setEvents([]);
      setLoading(false);
      return;
    }

    loadCalendars();
  }, [isAuthenticated, user]);

  // Subscribe to events when active calendar changes
  useEffect(() => {
    if (!activeCalendar) {
      setEvents([]);
      knownEventIdsRef.current = new Set();
      initialLoadDoneRef.current = false;
      scheduledNotifIdsRef.current = new Set();
      return;
    }

    // Real-time listener for events
    const unsubscribe = FirestoreService.subscribeToEvents(
      activeCalendar.id,
      (newEvents) => {
        // Detect new events created by other users (for on-device notifications)
        if (initialLoadDoneRef.current && user) {
          for (const event of newEvents) {
            if (
              !knownEventIdsRef.current.has(event.id) &&
              event.createdBy !== user.uid
            ) {
              // New event from someone else — show local notification + SMS
              NotificationService.scheduleEventReminder(
                {
                  ...event,
                  title: `${activeCalendar.ownerName || 'Calendar'}: ${event.title}`,
                  id: event.id,
                },
                0 // Immediately
              ).catch(() => {});

              // SMS to calendar owner if they have a phone number
              if (userProfile?.phoneNumber) {
                TwilioService.sendEventReminder(
                  userProfile.phoneNumber,
                  event.title,
                  event.startDate,
                  0
                ).catch(() => {});
              }
            }
          }
        }

        // Update known event IDs
        knownEventIdsRef.current = new Set(newEvents.map((e) => e.id));
        initialLoadDoneRef.current = true;

        setEvents(newEvents);
      }
    );

    // Load members
    loadMembers();

    return () => unsubscribe();
  }, [activeCalendar, user]);

  // Schedule local notifications + SMS reminders when events change
  useEffect(() => {
    if (!events.length || !user) return;

    const phone = userProfile?.phoneNumber;
    const timerIds = [];

    for (const event of events) {
      if (event.reminders && Array.isArray(event.reminders)) {
        // Skip if already scheduled for this event
        if (scheduledNotifIdsRef.current.has(event.id)) continue;
        scheduledNotifIdsRef.current.add(event.id);

        for (const minutes of event.reminders) {
          // Local push notification
          NotificationService.scheduleEventReminder(event, minutes).catch(() => {});

          // SMS reminders are handled server-side by the notifyOnEventChange
          // Firestore trigger — no client-side scheduling needed
        }
      }
    }

    // Clear timers if events change or component unmounts
    return () => timerIds.forEach((id) => clearTimeout(id));
  }, [events, user, userProfile]);

  const loadCalendars = async () => {
    setLoading(true);
    try {
      // Check if user has a calendar
      let ownedCalendar = await FirestoreService.getOwnedCalendar(user.uid);

      // Create one if not
      if (!ownedCalendar) {
        const calendarId = await FirestoreService.createCalendar(
          user.uid,
          userProfile?.displayName || user.email
        );
        ownedCalendar = {
          id: calendarId,
          ownerId: user.uid,
          ownerName: userProfile?.displayName || user.email,
        };
      }

      // Get all accessible calendars
      const calendars = await FirestoreService.getAccessibleCalendars(user.uid);
      setAccessibleCalendars(calendars);

      // Set active calendar (owned by default, or first accessible)
      const owned = calendars.find((c) => c.ownerId === user.uid);
      setActiveCalendar(owned || calendars[0] || null);
      setRole(owned ? 'owner' : calendars[0]?.role || null);
    } catch (error) {
      console.error('Error loading calendars:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadMembers = async () => {
    if (!activeCalendar) return;

    try {
      const memberList = await FirestoreService.getMembers(activeCalendar.id);
      setMembers(memberList);
    } catch (error) {
      console.error('Error loading members:', error);
    }
  };

  const switchCalendar = useCallback((calendarId) => {
    const calendar = accessibleCalendars.find((c) => c.id === calendarId);
    if (calendar) {
      setActiveCalendar(calendar);
      setRole(calendar.role);
    }
  }, [accessibleCalendars]);

  const addEvent = useCallback(async (eventData) => {
    if (!activeCalendar || !user) return null;

    try {
      const eventId = await FirestoreService.addEvent(
        activeCalendar.id,
        eventData,
        user.uid
      );
      return eventId;
    } catch (error) {
      console.error('Error adding event:', error);
      throw error;
    }
  }, [activeCalendar, user]);

  const updateEvent = useCallback(async (eventId, updates) => {
    if (!activeCalendar || !user) return;

    try {
      await FirestoreService.updateEvent(
        activeCalendar.id,
        eventId,
        updates,
        user.uid
      );
    } catch (error) {
      console.error('Error updating event:', error);
      throw error;
    }
  }, [activeCalendar, user]);

  const deleteEvent = useCallback(async (eventId) => {
    if (!activeCalendar) return;

    try {
      await FirestoreService.deleteEvent(activeCalendar.id, eventId);
    } catch (error) {
      console.error('Error deleting event:', error);
      throw error;
    }
  }, [activeCalendar]);

  const createInvite = useCallback(async (inviteRole = 'editor') => {
    if (!activeCalendar || !user) return null;

    try {
      const code = await FirestoreService.createInvite(
        activeCalendar.id,
        inviteRole,
        user.uid
      );
      return code;
    } catch (error) {
      console.error('Error creating invite:', error);
      throw error;
    }
  }, [activeCalendar, user]);

  const acceptInvite = useCallback(async (code) => {
    if (!user) return { error: 'Not authenticated' };

    try {
      const displayName = userProfile?.displayName || user.email || 'User';
      const result = await FirestoreService.acceptInvite(
        code,
        user.uid,
        displayName
      );

      if (!result.error) {
        // Refresh calendars
        await loadCalendars();
      }

      return result;
    } catch (error) {
      console.error('Error accepting invite:', error);
      return { error: error.message };
    }
  }, [user, userProfile]);

  const canEdit = role === 'owner' || role === 'editor';

  const value = {
    activeCalendar,
    accessibleCalendars,
    events,
    members,
    loading,
    role,
    canEdit,
    isOwner: role === 'owner',
    switchCalendar,
    addEvent,
    updateEvent,
    deleteEvent,
    createInvite,
    acceptInvite,
    refreshCalendars: loadCalendars,
    refreshMembers: loadMembers,
  };

  return (
    <CalendarContext.Provider value={value}>
      {children}
    </CalendarContext.Provider>
  );
}

export function useCalendar() {
  const context = useContext(CalendarContext);
  if (!context) {
    throw new Error('useCalendar must be used within a CalendarProvider');
  }
  return context;
}
