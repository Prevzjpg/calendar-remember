/**
 * Translations for the app
 * Supports English and French
 */

export const LANGUAGES = {
  en: {
    code: 'en-US',
    name: 'English',
    label: 'EN',
  },
  fr: {
    code: 'fr-FR',
    name: 'Français',
    label: 'FR',
  },
};

export const translations = {
  en: {
    // Language selection
    selectLanguage: 'Select Your Language',
    selectLanguageSubtitle: 'Choose how you want to use the app',
    continue: 'Continue',

    // Home screen
    appName: 'Calendar Remember',
    speakOrType: 'Speak or type to add an event',
    typeToAdd: 'Type to add an event',
    orTypeBelow: 'or type below',
    typeYourEvent: 'Type your event',
    textPlaceholder: 'e.g. Doctor appointment Tuesday at 3pm',
    addToCalendar: 'Add to Calendar',

    // Listening state
    tapToSpeak: 'Tap to Speak',
    tapToStop: 'Tap to Stop',
    listening: 'Listening...',
    speakNow: 'Listening... speak now',
    iHeard: 'I heard:',
    micActive: 'Microphone is active',

    // Review transcript state
    reviewTitle: 'Check What I Heard',
    reviewSubtitle: 'You can edit if needed',
    looksGood: 'Looks Good',
    tryAgainVoice: 'Speak Again',

    // Processing
    understanding: 'Understanding...',
    processingRequest: 'Processing your request',

    // Confirmation
    confirmEvent: 'Review & Confirm',
    confirm: 'Add to Calendar',
    cancel: 'Cancel',
    eventTitle: 'Event',
    dateTime: 'Date & Time',
    date: 'Date',
    time: 'Time',
    reminder: 'Reminders',
    minutesBefore: 'minutes before',
    tapToEdit: 'Tap to edit',

    // Success
    eventAdded: 'Event Added!',
    addedToCalendar: 'Added to your calendar',

    // Errors
    microphoneAccessNeeded: 'Microphone Access Needed',
    microphoneAccessMessage: 'To use voice input, please allow microphone access in Settings.',
    speechRecognitionNeeded: 'Speech Recognition Needed',
    speechRecognitionMessage: 'To understand your voice, please allow speech recognition in Settings.',
    calendarAccessNeeded: 'Calendar Access Needed',
    calendarAccessMessage: 'To save events, please allow calendar access in Settings.',
    voiceNotAvailable: 'Voice Not Available',
    voiceNotAvailableMessage: 'Voice recognition is not available on this device. Please type your event instead.',
    didntCatchThat: "I Didn't Catch That",
    didntCatchThatMessage: 'Please tap the button and speak clearly.',
    connectionProblem: 'Connection Problem',
    connectionProblemMessage: 'Please check your internet connection and try again.',
    didntUnderstand: "I Didn't Understand",
    didntUnderstandMessage: 'Please try saying something like:\n"Doctor appointment Tuesday at 3pm"',
    couldNotSaveEvent: 'Could Not Save Event',
    couldNotSaveEventMessage: 'There was a problem saving to your calendar. Please try again.',
    tryAgain: 'Try Again',
    openSettings: 'Open Settings',

    // Events screen
    upcomingEvents: 'Upcoming Events',
    noEvents: 'No upcoming events',
    noEventsMessage: 'Events you create will appear here',
    today: 'Today',
    tomorrow: 'Tomorrow',
    thisWeek: 'This Week',
    nextWeek: 'Next Week',
    later: 'Later',
    delete: 'Delete',

    // Tabs
    homeTab: 'Home',
    eventsTab: 'Events',
    settingsTab: 'Settings',

    // Calendar header
    myCalendar: 'My Calendar',
    viewingCalendar: "Viewing %s's calendar",
    viewOnly: 'View only',

    // Onboarding
    profileSetupTitle: 'Your Profile',
    profileSetupSubtitle: 'What should we call you?',
    displayName: 'Name',
    relationshipLabel: 'Nickname',
    relationshipLabelPlaceholder: 'e.g. Grandma, Dad...',
    relationshipLabelHint: 'This nickname will be visible to your family',
    calendarSetupTitle: 'Your Calendar',
    calendarSetupSubtitle: "Create your calendar or join a family member's",
    createMyCalendar: 'Create My Calendar',
    joinCalendar: 'Join a Calendar',
    enterInviteCode: 'Enter the invite code you received',
    shareWithFamily: 'Share with Family',
    skip: 'Later',
    done: 'Done',
    back: 'Back',

    // Invite
    inviteAsEditor: 'Can add/edit events',
    inviteAsViewer: 'Can only view',
    inviteFamily: 'Invite Family',
    createNewLink: 'Create new link',
    joinedCalendar: 'Calendar joined!',
    inviteNotFound: 'Code not found',
    inviteUsed: 'Code already used',
    inviteExpired: 'Code expired',

    // Settings
    viewProfile: 'View Profile',
    connectedCalendars: 'Connected Calendars',
    preferences: 'Preferences',
    signOut: 'Sign Out',
    removeConfirm: 'Remove this member?',
    leaveConfirm: 'Leave this calendar?',
    remove: 'Remove',
    leave: 'Leave',
  },

  fr: {
    // Language selection
    selectLanguage: 'Choisissez Votre Langue',
    selectLanguageSubtitle: 'Comment voulez-vous utiliser l\'application',
    continue: 'Continuer',

    // Home screen
    appName: 'Calendar Remember',
    speakOrType: 'Parlez ou tapez pour ajouter un événement',
    typeToAdd: 'Tapez pour ajouter un événement',
    orTypeBelow: 'ou tapez ci-dessous',
    typeYourEvent: 'Décrivez votre événement',
    textPlaceholder: 'ex. Rendez-vous médecin mardi à 15h',
    addToCalendar: 'Ajouter au Calendrier',

    // Listening state
    tapToSpeak: 'Appuyez pour Parler',
    tapToStop: 'Appuyez pour Arrêter',
    listening: 'Écoute...',
    speakNow: 'Écoute... parlez maintenant',
    iHeard: 'J\'ai entendu :',
    micActive: 'Le microphone est actif',

    // Review transcript state
    reviewTitle: 'Vérifiez Ce Que J\'ai Entendu',
    reviewSubtitle: 'Vous pouvez modifier si nécessaire',
    looksGood: 'C\'est Correct',
    tryAgainVoice: 'Reparler',

    // Processing
    understanding: 'Analyse...',
    processingRequest: 'Traitement de votre demande',

    // Confirmation
    confirmEvent: 'Vérifier et Confirmer',
    confirm: 'Ajouter au Calendrier',
    cancel: 'Annuler',
    eventTitle: 'Événement',
    dateTime: 'Date et Heure',
    date: 'Date',
    time: 'Heure',
    reminder: 'Rappels',
    minutesBefore: 'minutes avant',
    tapToEdit: 'Appuyez pour modifier',

    // Success
    eventAdded: 'Événement Ajouté !',
    addedToCalendar: 'Ajouté à votre calendrier',

    // Errors
    microphoneAccessNeeded: 'Accès au Microphone Requis',
    microphoneAccessMessage: 'Pour utiliser la voix, veuillez autoriser l\'accès au microphone dans les Paramètres.',
    speechRecognitionNeeded: 'Reconnaissance Vocale Requise',
    speechRecognitionMessage: 'Pour comprendre votre voix, veuillez autoriser la reconnaissance vocale dans les Paramètres.',
    calendarAccessNeeded: 'Accès au Calendrier Requis',
    calendarAccessMessage: 'Pour enregistrer les événements, veuillez autoriser l\'accès au calendrier dans les Paramètres.',
    voiceNotAvailable: 'Voix Non Disponible',
    voiceNotAvailableMessage: 'La reconnaissance vocale n\'est pas disponible. Veuillez taper votre événement.',
    didntCatchThat: 'Je N\'ai Pas Compris',
    didntCatchThatMessage: 'Veuillez appuyer sur le bouton et parler clairement.',
    connectionProblem: 'Problème de Connexion',
    connectionProblemMessage: 'Veuillez vérifier votre connexion internet et réessayer.',
    didntUnderstand: 'Je N\'ai Pas Compris',
    didntUnderstandMessage: 'Essayez de dire quelque chose comme :\n"Rendez-vous médecin mardi à 15h"',
    couldNotSaveEvent: 'Impossible de Sauvegarder',
    couldNotSaveEventMessage: 'Un problème est survenu lors de l\'enregistrement. Veuillez réessayer.',
    tryAgain: 'Réessayer',
    openSettings: 'Ouvrir les Paramètres',

    // Events screen
    upcomingEvents: 'Événements à Venir',
    noEvents: 'Aucun événement à venir',
    noEventsMessage: 'Les événements créés apparaîtront ici',
    today: 'Aujourd\'hui',
    tomorrow: 'Demain',
    thisWeek: 'Cette semaine',
    nextWeek: 'Semaine prochaine',
    later: 'Plus tard',
    delete: 'Supprimer',

    // Tabs
    homeTab: 'Accueil',
    eventsTab: 'Événements',
    settingsTab: 'Paramètres',

    // Calendar header
    myCalendar: 'Mon calendrier',
    viewingCalendar: 'Calendrier de %s',
    viewOnly: 'Lecture seule',

    // Onboarding
    profileSetupTitle: 'Votre profil',
    profileSetupSubtitle: 'Comment devons-nous vous appeler ?',
    displayName: 'Nom',
    relationshipLabel: 'Surnom',
    relationshipLabelPlaceholder: 'ex. Mamie, Papa...',
    relationshipLabelHint: 'Ce surnom sera visible par votre famille',
    calendarSetupTitle: 'Votre calendrier',
    calendarSetupSubtitle: 'Créez votre calendrier ou rejoignez celui d\'un proche',
    createMyCalendar: 'Créer mon calendrier',
    joinCalendar: 'Rejoindre un calendrier',
    enterInviteCode: 'Entrez le code d\'invitation reçu',
    shareWithFamily: 'Partager avec la famille',
    skip: 'Plus tard',
    done: 'Terminé',
    back: 'Retour',

    // Invite
    inviteAsEditor: 'Peut ajouter/modifier',
    inviteAsViewer: 'Peut voir seulement',
    inviteFamily: 'Inviter un membre',
    createNewLink: 'Créer un nouveau lien',
    joinedCalendar: 'Calendrier rejoint !',
    inviteNotFound: 'Code introuvable',
    inviteUsed: 'Code déjà utilisé',
    inviteExpired: 'Code expiré',

    // Settings
    viewProfile: 'Voir le profil',
    connectedCalendars: 'Calendriers connectés',
    preferences: 'Préférences',
    signOut: 'Se déconnecter',
    removeConfirm: 'Retirer ce membre ?',
    leaveConfirm: 'Quitter ce calendrier ?',
    remove: 'Retirer',
    leave: 'Quitter',
  },
};
