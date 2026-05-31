/**
 * Calendar Remember — Twilio Conversation Relay Server
 *
 * What this server does:
 *   1. Serves a /twiml endpoint — Twilio calls this URL when the senior picks up
 *      the phone. We respond with XML that tells Twilio to open a WebSocket
 *      connection back to this server and start a Conversation Relay session.
 *
 *   2. Handles WebSocket connections at /relay — one connection per active call.
 *      Twilio sends us the senior's transcribed speech as text (Twilio does STT).
 *      We call Claude, get a response, and send the text back to Twilio (Twilio
 *      does TTS). Neither side deals with raw audio — just text in, text out.
 *
 *   3. When the conversation ends (senior confirms or declines), sends an SMS
 *      to the family member via Twilio directly.
 *
 * Environment variables needed:
 *   ANTHROPIC_API_KEY     — Claude API key (same one as Firebase Functions)
 *   TWILIO_ACCOUNT_SID    — Twilio account SID
 *   TWILIO_AUTH_TOKEN     — Twilio auth token
 *   TWILIO_FROM_NUMBER    — Twilio phone number to send SMS from
 *   SERVER_URL            — Public URL of this server (set automatically on Cloud Run)
 *   PORT                  — Port to listen on (set automatically on Cloud Run, default 8080)
 */

const express = require('express');
const { createServer } = require('http');
const { WebSocketServer } = require('ws');
const Anthropic = require('@anthropic-ai/sdk');

// ─────────────────────────────────────────────────────────────────────────────
// Setup
// ─────────────────────────────────────────────────────────────────────────────

const app = express();
app.use(express.urlencoded({ extended: false })); // parse Twilio's POST body
app.use(express.json());

const httpServer = createServer(app);

// WebSocket server mounted at /relay on the same HTTP server
const wss = new WebSocketServer({ server: httpServer, path: '/relay' });

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// ─────────────────────────────────────────────────────────────────────────────
// /twiml — HTTP POST endpoint
//
// When the outbound call connects (senior picks up), Twilio makes a POST
// request to this URL. We respond with TwiML XML that contains:
//   <Connect><ConversationRelay url="wss://..." /></Connect>
//
// This tells Twilio to open a WebSocket to our /relay path and start
// streaming the conversation. The welcomeGreeting plays immediately
// without waiting for a WebSocket round-trip.
//
// Appointment parameters arrive as POST body fields — we forwarded them
// when we initiated the call from the Firebase Cloud Function.
// ─────────────────────────────────────────────────────────────────────────────
app.post('/twiml', (req, res) => {
  const {
    eventTitle = 'your appointment',
    eventDate = '',
    eventTime = '',
    eventLocation = '',
    seniorName = 'there',
    familyMemberNumber = '',
  } = req.body;

  // Build the WebSocket URL — same host as this server but wss:// protocol
  const serverUrl = process.env.SERVER_URL || `http://localhost:${process.env.PORT || 8080}`;
  const wsUrl =
    serverUrl.replace('https://', 'wss://').replace('http://', 'ws://') + '/relay';

  // Pass appointment details as query params on the WebSocket URL
  // so the WebSocket handler knows which appointment this call is about
  const params = new URLSearchParams({
    eventTitle,
    eventDate,
    eventTime,
    eventLocation,
    seniorName,
    familyMemberNumber,
  });

  const timeStr = eventTime ? ` at ${eventTime}` : '';
  const welcomeGreeting = `Hi ${seniorName}, this is your Family Calendar reminder about ${eventTitle}${timeStr}.`;

  res.type('text/xml');
  res.send(`<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Connect>
    <ConversationRelay
      url="${wsUrl}?${params.toString()}"
      welcomeGreeting="${welcomeGreeting}"
      voice="Polly.Joanna-Neural"
      language="en-US"
      interruptByDtmf="false"
    />
  </Connect>
</Response>`);
});

// ─────────────────────────────────────────────────────────────────────────────
// /relay — WebSocket handler
//
// Twilio opens ONE WebSocket connection per call here.
// The lifecycle of a connection:
//
//   1. Twilio sends a 'setup' message with call metadata (callSid, etc.)
//      The welcomeGreeting has already played at this point.
//      We wait for the senior to speak.
//
//   2. Senior speaks → Twilio does Speech-to-Text → sends a 'prompt' message:
//      { type: 'prompt', voicePrompt: 'What time did you say?', last: true }
//
//   3. We call Claude with the conversation history → get a text response.
//
//   4. We send the text back to Twilio:
//      { type: 'text', token: 'Your appointment is at 2pm.', last: true }
//      Twilio does Text-to-Speech and plays it to the senior.
//
//   5. Repeat steps 2–4 until the conversation ends.
//
//   6. When Claude decides the conversation is done (senior confirmed or
//      declined), we send { type: 'end' } to hang up, then SMS the family.
// ─────────────────────────────────────────────────────────────────────────────
wss.on('connection', (ws, req) => {
  // Parse appointment details from the WebSocket URL query string
  const url = new URL(req.url, 'http://localhost');
  const params = {
    eventTitle: url.searchParams.get('eventTitle') || 'your appointment',
    eventDate: url.searchParams.get('eventDate') || '',
    eventTime: url.searchParams.get('eventTime') || '',
    eventLocation: url.searchParams.get('eventLocation') || '',
    seniorName: url.searchParams.get('seniorName') || 'there',
    familyMemberNumber: url.searchParams.get('familyMemberNumber') || '',
    notifyFamily: url.searchParams.get('notifyFamily') === 'true',
  };

  console.log(`[call] Connected — ${params.seniorName} / ${params.eventTitle}`);

  // Conversation history — Claude needs the full back-and-forth to stay in context
  const messages = [];
  const systemPrompt = buildSystemPrompt(params);

  ws.on('message', async (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    console.log(`[twilio→] type=${msg.type}`, msg.voicePrompt ? `| "${msg.voicePrompt}"` : '');

    switch (msg.type) {
      case 'setup':
        // Call connected, welcome greeting is playing — nothing to do here
        break;

      case 'prompt':
        // Senior finished a sentence — voicePrompt is the transcribed text
        await handlePrompt(ws, msg.voicePrompt, messages, systemPrompt, params);
        break;

      case 'interrupt':
        // Senior started speaking while AI was talking — Twilio stops the TTS.
        // The next 'prompt' will arrive with what they actually said.
        // Nothing to do here.
        break;

      default:
        console.log(`[twilio→] Unhandled type: ${msg.type}`);
    }
  });

  ws.on('close', () => console.log(`[call] Disconnected — ${params.seniorName}`));
  ws.on('error', (err) => console.error(`[call] WebSocket error:`, err));
});

// ─────────────────────────────────────────────────────────────────────────────
// handlePrompt — calls Claude and sends the response back to Twilio
// ─────────────────────────────────────────────────────────────────────────────
async function handlePrompt(ws, voicePrompt, messages, systemPrompt, params) {
  try {
    messages.push({ role: 'user', content: voicePrompt });

    const response = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001', // fast model — important for voice latency
      max_tokens: 120,                     // keep responses short for natural conversation
      system: systemPrompt,
      messages,
    });

    const aiText = response.content[0].text;
    messages.push({ role: 'assistant', content: aiText });

    console.log(`[claude→] "${aiText}"`);

    // Strip the hidden control tags before sending to Twilio TTS
    const spokenText = aiText.replace(/\[(CONFIRMED|DECLINED|TRANSFER)\]/g, '').trim();

    // Send the spoken text to Twilio — it will be read aloud to the senior
    ws.send(JSON.stringify({ type: 'text', token: spokenText, last: true }));

    // Check for hidden control tags Claude adds to signal conversation outcome
    if (aiText.includes('[CONFIRMED]')) {
      setTimeout(async () => {
        ws.send(JSON.stringify({ type: 'end' }));
        if (params.notifyFamily) await notifyFamily(params, 'confirmed');
      }, 4000);
    } else if (aiText.includes('[DECLINED]')) {
      setTimeout(async () => {
        ws.send(JSON.stringify({ type: 'end' }));
        if (params.notifyFamily) await notifyFamily(params, 'declined');
      }, 4000);
    } else if (aiText.includes('[TRANSFER]')) {
      setTimeout(async () => {
        ws.send(JSON.stringify({ type: 'end' }));
        if (params.notifyFamily) await notifyFamily(params, 'transfer');
      }, 4000);
    }
  } catch (err) {
    console.error('[claude] Error:', err.message);
    ws.send(
      JSON.stringify({
        type: 'text',
        token: "I'm sorry, I had a small problem. Your family will be in touch. Goodbye!",
        last: true,
      })
    );
    setTimeout(() => ws.send(JSON.stringify({ type: 'end' })), 3000);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// buildSystemPrompt — tells Claude who it is, what the appointment is,
// and exactly how to behave during this call
// ─────────────────────────────────────────────────────────────────────────────
function buildSystemPrompt({ eventTitle, eventDate, eventTime, eventLocation, seniorName }) {
  return `You are a warm, patient assistant for the Family Calendar app, calling ${seniorName} with an important reminder.

APPOINTMENT:
- What: ${eventTitle}
- When: ${eventDate} at ${eventTime}
- Where: ${eventLocation || 'no location specified'}

YOUR GOAL: Remind ${seniorName} of this appointment and get a verbal confirmation that they are aware and will attend.

RULES — follow these strictly:
1. Keep ALL responses to 1–2 short sentences. This is a phone call — short is kind.
2. Speak simply. No technical words. No lists.
3. Be warm and unhurried — ${seniorName} may need a moment to understand.

HANDLING WHAT THEY SAY:
- If they ask to repeat or say they didn't hear: repeat only the essential details (what, when, where).
- If they confirm (yes, ok, sure, I'll be there, d'accord, etc.): thank them warmly, say goodbye, then add [CONFIRMED] at the end of your response.
- If they say they cannot go or want to cancel: acknowledge it kindly, tell them their Family Calendar will be updated, say goodbye, then add [DECLINED] at the end.
- If they ask to speak to a family member or son or daughter: tell them you will have someone from their Family Calendar reach out, say goodbye, then add [TRANSFER] at the end.
- If they are confused or repeat themselves: gently re-explain the appointment in simpler terms.

IMPORTANT: [CONFIRMED], [DECLINED], and [TRANSFER] are silent system tags. Never say them out loud. They must appear at the very end of your response text only.`;
}

// ─────────────────────────────────────────────────────────────────────────────
// notifyFamily — sends an SMS to the family member after the call ends
// Uses the Twilio REST API directly (no Firebase required)
// ─────────────────────────────────────────────────────────────────────────────
async function notifyFamily(params, outcome) {
  const { familyMemberNumber, seniorName, eventTitle, eventDate, eventTime } = params;
  if (!familyMemberNumber) {
    console.log('[sms] No family number — skipping notification');
    return;
  }

  const messages = {
    confirmed: `✅ ${seniorName} confirmed ${eventTitle}.`,
    declined: `❌ ${seniorName} said they cannot make ${eventTitle}. You may want to follow up.`,
    transfer: `📞 ${seniorName} would like to speak with you regarding ${eventTitle}.`,
  };

  const body = messages[outcome] || messages.confirmed;

  try {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const fromNumber = process.env.TWILIO_FROM_NUMBER;

    const credentials = Buffer.from(`${accountSid}:${authToken}`).toString('base64');

    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${credentials}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({ To: familyMemberNumber, From: fromNumber, Body: body }),
      }
    );

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(`Twilio SMS error: ${err.message}`);
    }

    console.log(`[sms] Family notified (${outcome}) at ${familyMemberNumber}`);
  } catch (err) {
    console.error('[sms] Failed to notify family:', err.message);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Health check — Cloud Run pings this to confirm the container is alive
// ─────────────────────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => res.status(200).send('OK'));

// ─────────────────────────────────────────────────────────────────────────────
// Start
// ─────────────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 8080;
httpServer.listen(PORT, () => {
  console.log(`Relay server running on port ${PORT}`);
  console.log(`TwiML endpoint : POST /twiml`);
  console.log(`WebSocket      : wss://<host>/relay`);
});
