const { onDocumentWritten } = require('firebase-functions/v2/firestore');
const { onCall, onRequest } = require('firebase-functions/v2/https');
const { onTaskDispatched } = require('firebase-functions/v2/tasks');
const { defineSecret } = require('firebase-functions/params');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getFunctions } = require('firebase-admin/functions');

initializeApp();
const db = getFirestore();

// Twilio credentials stored in Google Cloud Secret Manager
// Set via: firebase functions:secrets:set TWILIO_ACCOUNT_SID etc.
const TWILIO_ACCOUNT_SID = defineSecret('TWILIO_ACCOUNT_SID');
const TWILIO_AUTH_TOKEN = defineSecret('TWILIO_AUTH_TOKEN');
const TWILIO_FROM_NUMBER = defineSecret('TWILIO_FROM_NUMBER');
const TWILIO_VERIFY_SERVICE_SID = defineSecret('TWILIO_VERIFY_SERVICE_SID');
const TWILIO_STUDIO_FLOW_SID = defineSecret('TWILIO_STUDIO_FLOW_SID');

// Anthropic API key stored in Google Cloud Secret Manager
// Set via: firebase functions:secrets:set ANTHROPIC_API_KEY
const ANTHROPIC_API_KEY = defineSecret('ANTHROPIC_API_KEY');

// ─────────────────────────────────────────────────────────────────────────────
// Helper: build Claude system prompt from client-supplied date context
// Date context comes from the client so it reflects the user's local timezone
// ─────────────────────────────────────────────────────────────────────────────
function buildSystemPrompt(language = 'en', dateContext = {}) {
  const {
    today = '',
    isoToday = '',
    currentTime = '',
    dayOfWeek = '',
    dayNumber = '',
    nextWeekStart = '',
    timezone = 'UTC',
  } = dateContext;
  const defaultHour = 9;

  if (language === 'fr') {
    return `Tu es un parseur JSON strict. Réponds UNIQUEMENT avec un objet JSON brut, sans texte, sans explication, sans markdown, sans balises code.

Aujourd'hui: ${today} (ISO: ${isoToday}), ${currentTime}, ${dayOfWeek} (jour ${dayNumber}/7). Semaine: Lundi-Dimanche. Semaine prochaine commence: ${nextWeekStart}.

DATES: "mardi"=prochain mardi proche, "mardi prochain/semaine prochaine"=mardi de ${nextWeekStart}, "demain"=jour suivant, "le 15"=date précise.

HEURES: matin=9h, midi=12h, après-midi=14h, soir=18h, "et quart"=+15min, "et demie"=+30min. Défaut: ${defaultHour}h00.

RÉCURRENCE: "tous les jours"=DAILY, "chaque lundi"=WEEKLY, "tous les mardis"=WEEKLY, "tous les mois"=MONTHLY, "chaque année"=YEARLY. interval=fréquence (ex: "tous les 2 jours"=interval:2).

RAPPELS: Extraire les rappels en minutes avant l'événement. "rappelle-moi 30 minutes avant"=[30], "rappelle-moi 1 heure avant"=[60], "rappelle-moi 2 heures avant"=[120], "rappelle-moi la veille"=[1440], "rappelle-moi 30 min et 1 heure avant"=[30,60]. Si aucun rappel mentionné, défaut: [30].

IMPORTANCE: Attribuer un niveau selon l'urgence de l'événement:
- "red": rendez-vous médicaux (médecin, hôpital, dentiste, chirurgie, médicaments, spécialiste), urgences, événements de santé critiques
- "orange": réunions importantes, voyages, événements sociaux significatifs, rendez-vous financiers, entretiens d'embauche
- "green": événements informels, loisirs, courses, rappels routiniers

CONTEXTE: Extraire noms de lieux (restaurants, hôpitaux), personnes ("avec Marie"), détails importants → location & notes.

Format de sortie (JSON uniquement, rien d'autre):
{"title":"Titre","startDate":"2025-02-11T17:00:00","endDate":"2025-02-11T18:00:00","location":"Lieu","notes":"Détails","reminders":[60],"importance":"green","recurrenceRule":{"frequency":"WEEKLY","interval":1},"confidence":0.9}

Omettre location/notes/recurrenceRule si absent. Si incompréhensible: {"error":"Non compris"}. Fuseau: ${timezone}`;
  }

  return `You are a strict JSON parser. Respond with ONLY a raw JSON object. No text, no explanation, no markdown, no code blocks.

Today: ${today} (ISO: ${isoToday}), ${currentTime}, ${dayOfWeek} (day ${dayNumber}/7). Week: Mon-Sun. Next week starts: ${nextWeekStart}.

DATES: "Tuesday"=nearest Tuesday, "next Tuesday"=Tuesday of ${nextWeekStart}, "tomorrow"=next day, "15th"=specific date.

TIMES: morning=9am, noon=12pm, afternoon=2pm, evening=6pm, "half past"=+30min. Default: ${defaultHour}am.

RECURRENCE: "every day"=DAILY, "every Monday"=WEEKLY, "every Tuesday"=WEEKLY, "every month"=MONTHLY, "every year"=YEARLY. interval=frequency (ex: "every 2 days"=interval:2).

REMINDERS: Extract reminder times as minutes before the event. "remind me 30 minutes before"=[30], "remind me 1 hour before"=[60], "remind me 2 hours before"=[120], "remind me the day before"=[1440], "remind me 30 min and 1 hour before"=[30,60]. If no reminder mentioned, default to [30].

IMPORTANCE: Assign a follow-up level based on the urgency of the event:
- "red": medical appointments (doctor, hospital, dentist, surgery, medication, specialist), emergencies, critical health events
- "orange": important meetings, travel, significant social events, financial appointments, job interviews
- "green": casual events, hobbies, shopping, social activities, routine reminders

CONTEXT: Extract place names (restaurants, hospitals), people ("with Mary"), important details → location & notes.

Output format (JSON only, nothing else):
{"title":"Title","startDate":"2025-02-11T17:00:00","endDate":"2025-02-11T18:00:00","location":"Place","notes":"Details","reminders":[60],"importance":"green","recurrenceRule":{"frequency":"WEEKLY","interval":1},"confidence":0.9}

Omit location/notes/recurrenceRule if not mentioned. If unclear: {"error":"Unclear"}. Timezone: ${timezone}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper: trigger a Twilio Studio flow execution (orange/red importance path)
// ─────────────────────────────────────────────────────────────────────────────
async function triggerStudioFlow(accountSid, authToken, flowSid, toNumber, fromNumber, parameters) {
  const credentials = Buffer.from(`${accountSid}:${authToken}`).toString('base64');
  const response = await fetch(
    `https://studio.twilio.com/v2/Flows/${flowSid}/Executions`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        To: toNumber,
        From: fromNumber,
        Parameters: JSON.stringify(parameters),
      }),
    }
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(`Studio flow error ${response.status}: ${err.message || 'Unknown'}`);
  }
  return response.json();
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper: send SMS via Twilio REST API (server-side — credentials never reach client)
// ─────────────────────────────────────────────────────────────────────────────
async function sendSMS(accountSid, authToken, fromNumber, toNumber, body) {
  const credentials = Buffer.from(`${accountSid}:${authToken}`).toString('base64');
  const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;

  const params = new URLSearchParams({ To: toNumber, From: fromNumber, Body: body });

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(`Twilio error ${response.status}: ${err.message || 'Unknown'}`);
  }

  return response.json();
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper: build the SMS body for a reminder
// ─────────────────────────────────────────────────────────────────────────────
function buildSmsBody(title, timeStr, minutesBefore) {
  if (minutesBefore === 0) {
    return `Starting now: ${title} at ${timeStr}`;
  } else if (minutesBefore >= 1440) {
    const days = Math.floor(minutesBefore / 1440);
    return days === 1
      ? `Don't forget tomorrow at ${timeStr} — ${title}`
      : `Reminder in ${days} days: ${title} at ${timeStr}`;
  } else if (minutesBefore >= 60) {
    const hours = Math.floor(minutesBefore / 60);
    return `Reminder in ${hours} hour${hours > 1 ? 's' : ''}: ${title} at ${timeStr}`;
  } else {
    return `Reminder in ${minutesBefore} minute${minutesBefore !== 1 ? 's' : ''}: ${title} at ${timeStr}`;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper: format event time for SMS messages
// ─────────────────────────────────────────────────────────────────────────────
function formatEventTime(firestoreTimestamp) {
  const date = firestoreTimestamp?.toDate?.() ?? new Date(firestoreTimestamp);
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours % 12 || 12;
  return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Firestore trigger: notify calendar members when events change
// Sends both Expo push notifications AND Twilio SMS
// Triggered on any write to calendars/{calendarId}/events/{eventId}
// ─────────────────────────────────────────────────────────────────────────────
exports.notifyOnEventChange = onDocumentWritten(
  {
    document: 'calendars/{calendarId}/events/{eventId}',
    secrets: [TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER],
  },
  async (event) => {
    const calendarId = event.params.calendarId;
    const before = event.data?.before?.data();
    const after = event.data?.after?.data();

    // Determine the type of change
    let changeType, eventTitle, actorId, eventStartDate;

    if (!before && after) {
      changeType = 'created';
      eventTitle = after.title;
      actorId = after.createdBy;
      eventStartDate = after.startDate;
    } else if (before && !after) {
      changeType = 'deleted';
      eventTitle = before.title;
      actorId = before.updatedBy || before.createdBy;
    } else if (before && after) {
      changeType = 'updated';
      eventTitle = after.title;
      actorId = after.updatedBy || after.createdBy;
      eventStartDate = after.startDate;
    } else {
      return;
    }

    // Get calendar info
    const calendarDoc = await db.doc(`calendars/${calendarId}`).get();
    if (!calendarDoc.exists) return;
    const calendarData = calendarDoc.data();
    const ownerName = calendarData.ownerName || 'Calendar';

    // Get all members except the actor
    const membersSnapshot = await db.collection(`calendars/${calendarId}/members`).get();
    const memberIds = membersSnapshot.docs.map((doc) => doc.id).filter((id) => id !== actorId);
    if (memberIds.length === 0) return;

    // Get user profiles for all members (push tokens + phone numbers)
    const pushTokens = [];
    const phoneNumbers = [];

    for (const memberId of memberIds) {
      const userDoc = await db.doc(`users/${memberId}`).get();
      if (!userDoc.exists) continue;
      const userData = userDoc.data();
      if (userData.pushToken) pushTokens.push(userData.pushToken);
      if (userData.phoneNumber) phoneNumbers.push(userData.phoneNumber);
    }

    // Build notification message
    let notifBody;
    switch (changeType) {
      case 'created': notifBody = `New event: ${eventTitle}`; break;
      case 'updated': notifBody = `Updated: ${eventTitle}`; break;
      case 'deleted': notifBody = `Removed: ${eventTitle}`; break;
    }

    // ── 1. Expo Push Notifications ──────────────────────────────────────────
    if (pushTokens.length > 0) {
      const messages = pushTokens.map((token) => ({
        to: token,
        title: ownerName,
        body: notifBody,
        data: { calendarId, changeType },
        sound: 'default',
        channelId: 'calendar-events',
      }));

      try {
        const res = await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(messages),
        });
        const result = await res.json();
        console.log(`Push: sent ${messages.length} notifications for "${eventTitle}"`, result);
      } catch (err) {
        console.error('Push notification error:', err);
      }
    }

    // ── 2. Twilio SMS ────────────────────────────────────────────────────────
    if (phoneNumbers.length > 0) {
      const accountSid = TWILIO_ACCOUNT_SID.value();
      const authToken = TWILIO_AUTH_TOKEN.value();
      const fromNumber = TWILIO_FROM_NUMBER.value();

      let smsBody;
      if (changeType === 'created' && eventStartDate) {
        const timeStr = formatEventTime(eventStartDate);
        smsBody = `${ownerName}: New event "${eventTitle}" at ${timeStr}`;
      } else if (changeType === 'updated' && eventStartDate) {
        const timeStr = formatEventTime(eventStartDate);
        smsBody = `${ownerName}: Event updated — "${eventTitle}" at ${timeStr}`;
      } else {
        smsBody = `${ownerName}: Event removed — "${eventTitle}"`;
      }

      for (const phone of phoneNumbers) {
        try {
          await sendSMS(accountSid, authToken, fromNumber, phone, smsBody);
          console.log(`SMS sent to ${phone} for "${eventTitle}"`);
        } catch (err) {
          console.error(`SMS failed for ${phone}:`, err.message);
        }
      }
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// Callable: start phone number verification via Twilio Verify
// Sends a 6-digit OTP to the user's phone. App never touches credentials.
// ─────────────────────────────────────────────────────────────────────────────
exports.startPhoneVerification = onCall(
  { secrets: [TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SERVICE_SID], invoker: 'public' },
  async (request) => {
    const { phoneNumber } = request.data;
    if (!phoneNumber) throw new Error('Phone number is required');

    const accountSid = TWILIO_ACCOUNT_SID.value();
    const authToken = TWILIO_AUTH_TOKEN.value();
    const verifyServiceSid = TWILIO_VERIFY_SERVICE_SID.value();

    const credentials = Buffer.from(`${accountSid}:${authToken}`).toString('base64');
    const url = `https://verify.twilio.com/v2/Services/${verifyServiceSid}/Verifications`;

    const params = new URLSearchParams({ To: phoneNumber, Channel: 'sms' });

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Failed to start verification');

    console.log(`Verify OTP sent to ${phoneNumber}, status: ${data.status}`);
    return { status: data.status }; // 'pending'
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// Callable: check the OTP code and mark phone as verified in Firestore
// On success, writes phoneVerified: true to users/{uid}
// ─────────────────────────────────────────────────────────────────────────────
exports.checkPhoneVerification = onCall(
  { secrets: [TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SERVICE_SID], invoker: 'public' },
  async (request) => {
    const { phoneNumber, code } = request.data;
    if (!phoneNumber || !code) throw new Error('Phone number and code are required');

    const accountSid = TWILIO_ACCOUNT_SID.value();
    const authToken = TWILIO_AUTH_TOKEN.value();
    const verifyServiceSid = TWILIO_VERIFY_SERVICE_SID.value();

    const credentials = Buffer.from(`${accountSid}:${authToken}`).toString('base64');
    const url = `https://verify.twilio.com/v2/Services/${verifyServiceSid}/VerificationCheck`;

    const params = new URLSearchParams({ To: phoneNumber, Code: code });

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Failed to check code');
    if (data.status !== 'approved') throw new Error('Incorrect code. Please try again.');

    // Mark phone as verified in Firestore if auth token is available
    // ProfileScreen also writes this client-side as a fallback
    if (request.auth?.uid) {
      await db.doc(`users/${request.auth.uid}`).update({
        phoneNumber,
        phoneVerified: true,
      });
      console.log(`Phone ${phoneNumber} verified for user ${request.auth.uid}`);
    }
    return { verified: true };
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// Callable function: send an SMS reminder on demand (called from the app)
// The app never sees Twilio credentials — they stay in Secret Manager
// ─────────────────────────────────────────────────────────────────────────────
exports.sendSMSReminder = onCall(
  { secrets: [TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER], invoker: 'public' },
  async (request) => {
    const { toNumber, eventTitle, startDate, minutesBefore } = request.data;

    const accountSid = TWILIO_ACCOUNT_SID.value();
    const authToken = TWILIO_AUTH_TOKEN.value();
    const fromNumber = TWILIO_FROM_NUMBER.value();

    const date = new Date(startDate);
    const timeStr = formatEventTime(date);
    const body = buildSmsBody(eventTitle, timeStr, minutesBefore);

    await sendSMS(accountSid, authToken, fromNumber, toNumber, body);
    return { success: true };
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// Firestore trigger: enqueue a Cloud Task for each reminder on event create/update
// When the task fires, sendScheduledSmsReminder validates before sending
// ─────────────────────────────────────────────────────────────────────────────
exports.scheduleEventReminders = onDocumentWritten(
  { document: 'calendars/{calendarId}/events/{eventId}' },
  async (event) => {
    const after = event.data?.after?.data();
    if (!after) return; // deleted — validate-before-send handles any stale tasks

    const { startDate, reminders, createdBy, importance } = after;
    const { calendarId, eventId } = event.params;
    if (!startDate || !reminders?.length || !createdBy) return;

    const queue = getFunctions().taskQueue('sendScheduledSmsReminder');
    const startMs = startDate.toDate().getTime();

    for (const minutesBefore of reminders) {
      const triggerAt = new Date(startMs - minutesBefore * 60 * 1000);
      if (triggerAt <= new Date()) {
        console.log(`Skipping past reminder: ${minutesBefore}min before ${eventId}`);
        continue;
      }

      await queue.enqueue(
        {
          calendarId,
          eventId,
          minutesBefore,
          startDateIso: startDate.toDate().toISOString(),
          userUid: createdBy,
          importance: importance || 'green',
        },
        { scheduleTime: triggerAt }
      );
      console.log(`Enqueued reminder: ${minutesBefore}min before "${after.title}" at ${triggerAt.toISOString()}`);
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// Cloud Task handler: validate then send scheduled SMS reminder to event creator
// Fires at the exact scheduled time via Cloud Tasks queue
// ─────────────────────────────────────────────────────────────────────────────
exports.sendScheduledSmsReminder = onTaskDispatched(
  {
    retryConfig: { maxAttempts: 3, minBackoffSeconds: 60 },
    rateLimits: { maxDispatchesPerSecond: 10 },
    secrets: [TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER, TWILIO_STUDIO_FLOW_SID],
  },
  async (req) => {
    const { calendarId, eventId, minutesBefore, startDateIso, userUid } = req.data;

    // 1. Validate event still exists and hasn't changed
    const eventDoc = await db.doc(`calendars/${calendarId}/events/${eventId}`).get();
    if (!eventDoc.exists) {
      console.log(`Event ${eventId} deleted — skipping scheduled SMS`);
      return;
    }
    const eventData = eventDoc.data();
    if (eventData.startDate.toDate().toISOString() !== startDateIso) {
      console.log(`Event ${eventId} rescheduled — skipping stale SMS`);
      return;
    }
    if (!eventData.reminders?.includes(minutesBefore)) {
      console.log(`Reminder ${minutesBefore}min removed from ${eventId} — skipping`);
      return;
    }

    // 2. Get creator's verified phone number
    const userDoc = await db.doc(`users/${userUid}`).get();
    if (!userDoc.exists) return;
    const { phoneNumber, phoneVerified, displayName, familyMemberNumber } = userDoc.data();
    if (!phoneNumber || !phoneVerified) {
      console.log(`User ${userUid} has no verified phone — skipping scheduled SMS`);
      return;
    }

    const accountSid = TWILIO_ACCOUNT_SID.value();
    const authToken = TWILIO_AUTH_TOKEN.value();
    const fromNumber = TWILIO_FROM_NUMBER.value();
    const importance = eventData.importance || 'green';
    const timeStr = formatEventTime(eventData.startDate);
    const seniorName = displayName || 'your family member';

    if (importance === 'green') {
      // Green: SMS to senior only
      const body = buildSmsBody(eventData.title, timeStr, minutesBefore);
      await sendSMS(accountSid, authToken, fromNumber, phoneNumber, body);
      console.log(`[green] SMS sent to ${phoneNumber} for "${eventData.title}"`);

    } else if (importance === 'orange') {
      // Orange: SMS to senior + notify all other calendar members with verified phones
      const reminderBody = buildSmsBody(eventData.title, timeStr, minutesBefore);
      await sendSMS(accountSid, authToken, fromNumber, phoneNumber, reminderBody);

      const membersSnap = await db.collection('calendars').doc(calendarId).collection('members').get();
      const familySmsList = [];
      for (const memberDoc of membersSnap.docs) {
        if (memberDoc.id === userUid) continue;
        const memberUserDoc = await db.doc(`users/${memberDoc.id}`).get();
        if (!memberUserDoc.exists) continue;
        const { phoneNumber: memberPhone, phoneVerified: memberVerified } = memberUserDoc.data();
        if (!memberPhone || !memberVerified) continue;
        const notifyBody = `📅 Family Calendar: ${seniorName} has a reminder — ${eventData.title} at ${timeStr}.`;
        familySmsList.push(sendSMS(accountSid, authToken, fromNumber, memberPhone, notifyBody));
      }
      await Promise.all(familySmsList);
      console.log(`[orange] SMS sent to senior + ${familySmsList.length} family member(s) for "${eventData.title}"`);

    } else {
      // Red: Studio flow (SMS + wait for reply + AI voice escalation) + family notified of outcome
      const studioFlowSid = TWILIO_STUDIO_FLOW_SID.value();
      await triggerStudioFlow(accountSid, authToken, studioFlowSid, phoneNumber, fromNumber, {
        patientName: seniorName,
        appointmentTime: `${eventData.title} at ${timeStr}`,
        eventTitle: eventData.title,
        seniorPhone: phoneNumber,
        familyPhone: familyMemberNumber || '',
        notifyFamily: 'true',
      });
      console.log(`[red] Studio flow triggered for "${eventData.title}"`);
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// Callable: parse natural language into a structured event using Claude AI
// API key stored in Secret Manager — never exposed to the client
// Client sends: { text, language, dateContext }
// Returns: { result: { title, startDate, endDate, ... } }
// ─────────────────────────────────────────────────────────────────────────────
exports.parseEventWithClaude = onCall(
  { secrets: [ANTHROPIC_API_KEY], invoker: 'public' },
  async (request) => {
    const { text, language = 'en', dateContext = {} } = request.data;
    if (!text || !text.trim()) throw new Error('Text is required');

    const apiKey = ANTHROPIC_API_KEY.value();
    const systemPrompt = buildSystemPrompt(language, dateContext);

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 300,
        temperature: 0.5,
        system: systemPrompt,
        messages: [{ role: 'user', content: text.trim() }],
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(`Claude API error ${response.status}: ${err.error?.message || 'Unknown'}`);
    }

    const data = await response.json();
    const content = data.content?.[0];
    if (!content || content.type !== 'text') {
      throw new Error('Unexpected response format from Claude');
    }

    // Parse JSON — try direct parse first, then regex extraction as fallback
    let parsed;
    try {
      parsed = JSON.parse(content.text);
    } catch (e) {
      const match = content.text.match(/\{[\s\S]*\}/);
      if (match) {
        parsed = JSON.parse(match[0]);
      } else {
        console.error('Failed to parse Claude response:', content.text);
        throw new Error('Could not parse Claude response as JSON');
      }
    }

    console.log(`Claude parsed event for user ${request.auth.uid}: "${parsed.title || 'error'}"`);
    return { result: parsed };
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// HTTP: verifyPhoneSend — called by Twilio Studio via make-http-request widget
//
// Why onRequest and not onCall?
//   Twilio Studio makes plain HTTP POST requests — it can't use the Firebase
//   callable SDK. onRequest gives us a standard HTTPS endpoint Studio can POST to.
//
// What it does:
//   Triggers Twilio Verify to send a one-time OTP SMS to the senior's phone.
//   This happens during Senior.io onboarding — before the number is stored,
//   we confirm it belongs to a real person who has consented.
//
// Security:
//   - Credentials stay in Secret Manager, never exposed to Studio or the client
//   - Twilio Verify has built-in rate limiting (prevents SMS flooding/abuse)
//   - CORS is not needed — Studio calls this server-side
//
// Called by Studio with body: phoneNumber=+1...
// ─────────────────────────────────────────────────────────────────────────────
exports.verifyPhoneSend = onRequest(
  { secrets: [TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SERVICE_SID] },
  async (req, res) => {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const phoneNumber = req.body.phoneNumber || req.query.phoneNumber;
    if (!phoneNumber) return res.status(400).json({ error: 'phoneNumber is required' });

    const accountSid = TWILIO_ACCOUNT_SID.value();
    const authToken = TWILIO_AUTH_TOKEN.value();
    const verifyServiceSid = TWILIO_VERIFY_SERVICE_SID.value();

    const credentials = Buffer.from(`${accountSid}:${authToken}`).toString('base64');
    const url = `https://verify.twilio.com/v2/Services/${verifyServiceSid}/Verifications`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ To: phoneNumber, Channel: 'sms' }),
    });

    const data = await response.json();
    if (!response.ok) {
      console.error(`Verify send failed for ${phoneNumber}:`, data.message);
      return res.status(500).json({ error: data.message || 'Failed to send OTP' });
    }

    console.log(`Verify OTP sent to ${phoneNumber}, status: ${data.status}`);
    res.json({ status: data.status }); // 'pending'
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// HTTP: verifyPhoneCheck — called by Twilio Studio after the senior replies
//
// What it does:
//   Checks the OTP code the senior sent back (captured by Studio's
//   send-and-wait-for-reply widget). If approved, marks the number as verified
//   in Firestore so all future reminders go to this confirmed number.
//
// Called by Studio with body: phoneNumber=+1...&code=123456&userUid=abc
// userUid is optional — if provided, writes phoneVerified:true to Firestore
// ─────────────────────────────────────────────────────────────────────────────
exports.verifyPhoneCheck = onRequest(
  { secrets: [TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SERVICE_SID] },
  async (req, res) => {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const phoneNumber = req.body.phoneNumber || req.query.phoneNumber;
    const code = req.body.code || req.query.code;
    const userUid = req.body.userUid || req.query.userUid;

    if (!phoneNumber || !code) {
      return res.status(400).json({ error: 'phoneNumber and code are required' });
    }

    const accountSid = TWILIO_ACCOUNT_SID.value();
    const authToken = TWILIO_AUTH_TOKEN.value();
    const verifyServiceSid = TWILIO_VERIFY_SERVICE_SID.value();

    const credentials = Buffer.from(`${accountSid}:${authToken}`).toString('base64');
    const url = `https://verify.twilio.com/v2/Services/${verifyServiceSid}/VerificationCheck`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ To: phoneNumber, Code: code }),
    });

    const data = await response.json();
    if (!response.ok) {
      console.error(`Verify check failed for ${phoneNumber}:`, data.message);
      return res.status(500).json({ verified: false, error: data.message });
    }

    const verified = data.status === 'approved';

    // If verified and we have a user UID, mark the number as verified in Firestore
    // This is the same write the app does — Studio can trigger it too
    if (verified && userUid) {
      await db.doc(`users/${userUid}`).update({ phoneNumber, phoneVerified: true });
      console.log(`Phone ${phoneNumber} verified via Studio for user ${userUid}`);
    }

    console.log(`Verify check for ${phoneNumber}: ${data.status}`);
    res.json({ verified, status: data.status });
  }
);
