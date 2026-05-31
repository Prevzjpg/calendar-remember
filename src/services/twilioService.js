/**
 * TwilioService — all Twilio calls route through Firebase Cloud Functions
 * Credentials are stored in Google Cloud Secret Manager — never exposed to the client
 */

import { getFunctions, httpsCallable } from 'firebase/functions';
import { getAuth } from 'firebase/auth';
import app from '../config/firebase';

// Explicitly initialize auth so the Functions SDK can access
// the current user's token when making callable requests in React Native
getAuth(app);

const functions = getFunctions(app);

const sendSMSReminderFn = httpsCallable(functions, 'sendSMSReminder');
const startPhoneVerificationFn = httpsCallable(functions, 'startPhoneVerification');
const checkPhoneVerificationFn = httpsCallable(functions, 'checkPhoneVerification');

export const TwilioService = {
  /**
   * Send a formatted event reminder SMS via Cloud Function
   */
  async sendEventReminder(toNumber, eventTitle, startDate, minutesBefore) {
    const result = await sendSMSReminderFn({
      toNumber,
      eventTitle,
      startDate: startDate instanceof Date ? startDate.toISOString() : startDate,
      minutesBefore,
    });
    return result.data;
  },

  /**
   * Start phone verification — sends OTP via Twilio Verify
   */
  async startVerification(phoneNumber) {
    const result = await startPhoneVerificationFn({ phoneNumber });
    return result.data; // { status: 'pending' }
  },

  /**
   * Check OTP code entered by the user
   * On success, Cloud Function writes phoneVerified: true to Firestore
   */
  async checkVerification(phoneNumber, code) {
    const result = await checkPhoneVerificationFn({ phoneNumber, code });
    return result.data; // { verified: true }
  },
};
