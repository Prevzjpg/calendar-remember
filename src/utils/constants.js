// Screen states for the voice-to-calendar flow
export const SCREEN_STATES = {
  IDLE: 'IDLE',
  LISTENING: 'LISTENING',
  REVIEWING: 'REVIEWING', // New: let user edit transcript before processing
  PROCESSING: 'PROCESSING',
  CONFIRMING: 'CONFIRMING',
  SUCCESS: 'SUCCESS',
  ERROR: 'ERROR',
};

// Default values for event creation
export const DEFAULTS = {
  DEFAULT_HOUR: 10,           // 10:00 AM if no time specified
  DEFAULT_DURATION_HOURS: 1,  // 1 hour duration
  DEFAULT_REMINDERS: [30], // 30 minutes before (if user doesn't specify)
  MAX_RECORDING_SECONDS: 30,  // Maximum voice recording time
  SILENCE_TIMEOUT_MS: 5000,   // Default: stop after 5 seconds of silence
  SUCCESS_DISPLAY_MS: 2000,   // Show success for 2 seconds
};

// Available reminder options (in minutes)
export const REMINDER_OPTIONS = [
  { minutes: 10080, labelEn: '1 week before', labelFr: '1 semaine avant' },
  { minutes: 1440, labelEn: '1 day before', labelFr: '1 jour avant' },
  { minutes: 120, labelEn: '2 hours before', labelFr: '2 heures avant' },
  { minutes: 60, labelEn: '1 hour before', labelFr: '1 heure avant' },
  { minutes: 30, labelEn: '30 minutes before', labelFr: '30 minutes avant' },
  { minutes: 15, labelEn: '15 minutes before', labelFr: '15 minutes avant' },
];

// Error types with user-friendly messages
export const ERROR_TYPES = {
  PERMISSION_MICROPHONE: {
    title: 'Microphone Access Needed',
    message: 'To use voice input, please allow microphone access in Settings.',
    retryable: false,
    action: 'openSettings',
  },
  PERMISSION_SPEECH: {
    title: 'Speech Recognition Needed',
    message: 'To understand your voice, please allow speech recognition in Settings.',
    retryable: false,
    action: 'openSettings',
  },
  PERMISSION_CALENDAR: {
    title: 'Calendar Access Needed',
    message: 'To save events, please allow calendar access in Settings.',
    retryable: false,
    action: 'openSettings',
  },
  SPEECH_NOT_AVAILABLE: {
    title: 'Voice Not Available',
    message: 'Voice recognition is not available on this device. Please type your event instead.',
    retryable: false,
    action: 'showTextInput',
  },
  SPEECH_NO_MATCH: {
    title: "I Didn't Catch That",
    message: 'Please tap the button and speak clearly.',
    retryable: true,
    action: 'retry',
  },
  SPEECH_NETWORK: {
    title: 'Connection Problem',
    message: 'Please check your internet connection and try again.',
    retryable: true,
    action: 'retry',
  },
  PARSE_FAILED: {
    title: "I Didn't Understand",
    message: 'Please try saying something like:\n"Doctor appointment Tuesday at 3pm"',
    retryable: true,
    action: 'retry',
  },
  CALENDAR_CREATE_FAILED: {
    title: 'Could Not Save Event',
    message: 'There was a problem saving to your calendar. Please try again.',
    retryable: true,
    action: 'retry',
  },
  NETWORK_ERROR: {
    title: 'Connection Problem',
    message: 'Please check your internet connection and try again.',
    retryable: true,
    action: 'retry',
  },
};

// 3-tier importance levels — drives the follow-up reminder behaviour
export const IMPORTANCE_LEVELS = [
  {
    key: 'green',
    color: '#10B981',
    lightColor: '#D1FAE5',
    iconName: 'notifications-outline',
    labelEn: 'Reminder',
    labelFr: 'Rappel',
    descEn: 'SMS reminder only',
    descFr: 'SMS seulement',
  },
  {
    key: 'orange',
    color: '#F59E0B',
    lightColor: '#FEF3C7',
    iconName: 'call-outline',
    labelEn: 'Important',
    labelFr: 'Important',
    descEn: 'SMS + AI call if no reply',
    descFr: 'SMS + appel si pas de réponse',
  },
  {
    key: 'red',
    color: '#EF4444',
    lightColor: '#FEE2E2',
    iconName: 'people-outline',
    labelEn: 'Critical',
    labelFr: 'Critique',
    descEn: 'SMS + AI call + family notified',
    descFr: 'SMS + appel + famille notifiée',
  },
];

// Voice pause options shown in Profile settings
export const SPEECH_PAUSE_OPTIONS = [
  { ms: 3000, labelEn: 'Quick',   labelFr: 'Rapide',   descEn: '3 sec',  descFr: '3 sec' },
  { ms: 5000, labelEn: 'Normal',  labelFr: 'Normal',   descEn: '5 sec',  descFr: '5 sec' },
  { ms: 8000, labelEn: 'Relaxed', labelFr: 'Détendu',  descEn: '8 sec',  descFr: '8 sec' },
  { ms: 12000, labelEn: 'Patient', labelFr: 'Patient', descEn: '12 sec', descFr: '12 sec' },
];

// Example phrases — locale-aware
export const EXAMPLE_PHRASES = {
  en: [
    'Doctor appointment Tuesday at 3pm',
    'Call Mom tomorrow morning',
    'Grocery shopping Saturday at 2pm',
    'Dentist next Friday at 10am',
  ],
  fr: [
    'Rendez-vous médecin mardi à 15h',
    'Appeler Maman demain matin',
    'Courses samedi à 14h',
    'Dentiste vendredi prochain à 10h',
  ],
};
