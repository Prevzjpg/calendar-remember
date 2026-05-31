import { useCallback } from 'react';
import { useCalendar } from '../context/CalendarContext';
import { CalendarService } from '../services/calendarService';

/**
 * Hook for managing calendar events
 * Reads from Firestore via CalendarContext (real-time subscription)
 */
export function useCalendarEvents() {
  const { events, loading, deleteEvent: deleteFromFirestore, refreshCalendars } = useCalendar();

  /**
   * Refresh events by reloading calendars
   */
  const refreshEvents = useCallback(async () => {
    await refreshCalendars();
  }, [refreshCalendars]);

  /**
   * Delete an event from both Firestore and device calendar
   */
  const deleteEvent = useCallback(
    async (eventId) => {
      try {
        // Try to delete from device calendar (might fail if event was already deleted)
        await CalendarService.deleteEvent(eventId).catch(() => {});
        // Delete from Firestore
        await deleteFromFirestore(eventId);
        return true;
      } catch (error) {
        console.error('Error deleting event:', error);
        return false;
      }
    },
    [deleteFromFirestore]
  );

  return {
    events,
    isLoading: loading,
    refreshEvents,
    deleteEvent,
  };
}
