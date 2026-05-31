# Twilio Stand and Deliver — Demo Runbook
> Keep this file. Everything you need to run the demo from scratch.

---

## Credentials
> Store these in `relay-server/.env` (never commit that file).

| What | Where to find it |
|------|-----------------|
| Twilio Account SID | Twilio Console → Account Info |
| Twilio Auth Token | Twilio Console → Account Info |
| Twilio Number | Twilio Console → Phone Numbers |
| Senior phone | Your personal phone number |
| Family phone | Target notification number |
| Studio Flow 2 SID | Twilio Console → Studio → Flows |
| Twilio Functions service | Twilio Console → Functions → Services |
| ngrok static domain | ngrok Dashboard → Domains |

---

## Architecture (what does what)
- **Twilio Studio Flow 2** — sends SMS reminder, waits for reply, escalates to voice if no response
- **Twilio Function: trigger-voice-flow** — creates the outbound call to the browser softphone
- **Twilio Function: voice-handler** — returns TwiML that connects the call to Conversation Relay
- **Relay server (local Node.js)** — WebSocket server that talks to Claude AI
- **ngrok** — exposes relay server to the internet so Twilio can reach it
- **Softphone** — browser page that acts as Alex's phone (receives the call)

---

## STEP 1 — Start ngrok
Open a Git Bash window and run:
```bash
ngrok http 8080
```
Confirm it shows:
```
Forwarding  https://darwin-ectoblastic-astuciously.ngrok-free.dev -> http://localhost:8080
```
**If the URL is different from above** — go to Twilio Console → Functions → calendarreminder service → Environment Variables → update `RELAY_SERVER_URL` to:
```
wss://<new-url>.ngrok-free.dev/relay
```
Then Deploy All.

---

## STEP 2 — Start the relay server
Open a **second** Git Bash window and run:
```bash
cd "/c/Users/Alex/Desktop/Doc Alex/App Dev/calendar-remember/relay-server"
node --env-file=.env server.js
```
Confirm it shows:
```
Relay server running on port 8080
TwiML endpoint : POST /twiml
WebSocket      : wss://<host>/relay
```
Leave this window open — it will log the AI conversation live.

---

## STEP 3 — Open the softphone
Open in browser:
```
https://calendarreminder-1537.twil.io/softphone.html
```
Wait until it shows: **"Ready — waiting for call..."**

---

## STEP 4 — Trigger the demo

### Demo: SMS Reminder + AI Voice Call
Open a **third** Git Bash window and run:
```bash
bash ~/test-flow2.sh
```
What happens:
1. Your phone receives an SMS: *"Hi Alex, reminder: your cardiologist appointment today at 2:00 PM at Saint George's Hospital..."*
2. If you don't reply within ~20 seconds, it escalates to a voice call
3. The softphone rings — click **Answer**
4. AI voice says: *"Hi Alex, I am calling to remind you about your cardiologist appointment today at 2:00 PM at Saint George's Hospital. Are you able to make it?"*
5. Say "Yes" — AI confirms and hangs up
6. The family number receives a notification SMS: *"✅ Alex confirmed their appointment..."*

### Demo: Verify (SMS OTP)
```bash
bash ~/test-verify.sh
```
What happens:
1. Your phone receives a 6-digit OTP from Twilio Verify
2. You receive a second SMS asking you to reply with the code
3. Reply with the code → receive "✅ Your phone number has been verified!"

---

## Twilio Functions env vars (for reference)
| Variable | Value |
|----------|-------|
| TWILIO_NUMBER | Your Twilio phone number |
| API_KEY | Set in Twilio Console → API Keys |
| API_SECRET | Set in Twilio Console → API Keys |
| VOICE_FUNCTION_URL | https://\<your-service\>.twil.io/voice-handler |
| RELAY_SERVER_URL | wss://\<your-ngrok-domain\>/relay |

---

## Troubleshooting

**Softphone shows "Setup failed"**
→ Check that generate-token function is deployed in Twilio Console

**Call connects but says "application error"**
→ Check RELAY_SERVER_URL in Twilio Functions env vars — must be `wss://` not `https://`, must end in `/relay`
→ Check ngrok is running and URL matches

**AI says "I'm sorry I had a small problem"**
→ Relay server is not loading the .env file
→ Stop server, restart with: `node --env-file=.env server.js`

**Nothing happens after running test-flow2.sh**
→ Check Studio Flow 2 is published (not draft) in Twilio Console

**502 Bad Gateway in ngrok**
→ Relay server crashed or not running — restart it

**Softphone doesn't ring**
→ Make sure you clicked Answer on the softphone page before the call times out
→ Reload softphone page and wait for "Ready" status

---

## Files location
| File | Path |
|------|------|
| Relay server | C:\Users\Alex\Desktop\Doc Alex\App Dev\calendar-remember\relay-server\server.js |
| Relay server .env | C:\Users\Alex\Desktop\Doc Alex\App Dev\calendar-remember\relay-server\.env |
| voice-handler | C:\Users\Alex\Desktop\Doc Alex\App Dev\calendar-remember\twilio-functions\voice-handler.js |
| trigger-voice-flow | C:\Users\Alex\Desktop\Doc Alex\App Dev\calendar-remember\twilio-functions\trigger-voice-flow.js |
| test script | C:\Users\Alex\test-flow2.sh |
| Studio Flow 2 JSON | C:\Users\Alex\Desktop\Doc Alex\App Dev\calendar-remember\twilio-studio-flows\flow2-sms-reminder.json |
