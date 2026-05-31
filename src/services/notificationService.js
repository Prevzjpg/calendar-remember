import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../config/firebase';

/**
 * Format event time for notification body
 */
function formatEventTime(date) {
  const d = new Date(date);
  const hours = d.getHours();
  const minutes = d.getMinutes();
  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours % 12 || 12;
  return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
}

// Configure notification handling
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export const NotificationService = {
  /**
   * Register for push notifications and store token in Firestore
   */
  async registerForPushNotifications(userId) {
    try {
      // Check current permission status
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      // Request permission if not granted
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        console.log('Push notification permission not granted');
        return null;
      }

      // Get push token
      const tokenData = await Notifications.getExpoPushTokenAsync({
        projectId: 'calendarreminder-65667',
      });
      const pushToken = tokenData.data;

      // Store token in Firestore
      if (userId && pushToken) {
        const userRef = doc(db, 'users', userId);
        await updateDoc(userRef, { pushToken });
      }

      // Set up Android notification channel
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('calendar-events', {
          name: 'Calendar Events',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
        });
      }

      return pushToken;
    } catch (error) {
      console.error('Error registering for push notifications:', error);
      return null;
    }
  },

  /**
   * Schedule a local notification for an event reminder
   * Pass minutesBefore = 0 for immediate delivery (e.g. family event alerts)
   */
  async scheduleEventReminder(event, minutesBefore) {
    try {
      // Immediate notification (for family event alerts)
      if (minutesBefore === 0) {
        const id = await Notifications.scheduleNotificationAsync({
          content: {
            title: event.title,
            body: event.body || formatEventTime(event.startDate),
            data: { eventId: event.id },
            channelId: Platform.OS === 'android' ? 'calendar-events' : undefined,
          },
          trigger: null, // Immediate
        });
        return id;
      }

      // Scheduled reminder
      const triggerDate = new Date(event.startDate);
      triggerDate.setMinutes(triggerDate.getMinutes() - minutesBefore);

      // Don't schedule if the trigger time is in the past
      if (triggerDate <= new Date()) return null;

      const secondsUntil = Math.floor((triggerDate.getTime() - Date.now()) / 1000);

      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: event.title,
          body: minutesBefore >= 60
            ? `In ${Math.floor(minutesBefore / 60)} hour${minutesBefore >= 120 ? 's' : ''}`
            : `In ${minutesBefore} minutes`,
          data: { eventId: event.id },
          channelId: Platform.OS === 'android' ? 'calendar-events' : undefined,
        },
        trigger: {
          type: 'timeInterval',
          seconds: secondsUntil,
          repeats: false,
        },
      });

      return id;
    } catch (error) {
      console.error('Error scheduling notification:', error);
      return null;
    }
  },

  /**
   * Cancel all scheduled notifications for an event
   */
  async cancelEventNotifications(eventId) {
    try {
      const scheduled = await Notifications.getAllScheduledNotificationsAsync();
      for (const notification of scheduled) {
        if (notification.content.data?.eventId === eventId) {
          await Notifications.cancelScheduledNotificationAsync(notification.identifier);
        }
      }
    } catch (error) {
      console.error('Error canceling notifications:', error);
    }
  },

  /**
   * Add a notification response listener
   */
  addResponseListener(callback) {
    return Notifications.addNotificationResponseReceivedListener(callback);
  },

  /**
   * Add a notification received listener
   */
  addReceivedListener(callback) {
    return Notifications.addNotificationReceivedListener(callback);
  },
};
