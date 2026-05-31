exports.handler = function (context, event, callback) {
  console.log('voice-handler called');

  const patientName     = event.patientName     || 'Alex';
  const appointmentTime = event.appointmentTime || 'your upcoming appointment';
  const familyPhone     = event.familyPhone     || '';
  const notifyFamily    = event.notifyFamily    || 'false';

  const relayParams = new URLSearchParams({
    seniorName:         patientName,
    eventTitle:         appointmentTime,
    familyMemberNumber: familyPhone,
    notifyFamily,
  }).toString();
  const relayUrl = `${context.RELAY_SERVER_URL}?${relayParams.replace(/&/g, '&amp;')}`;

  console.log('relayUrl:', relayUrl);

  const response = new Twilio.Response();
  response.appendHeader('Content-Type', 'text/xml');

  response.setBody(`<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Connect>
    <ConversationRelay url="${relayUrl}" language="en-US" welcomeGreeting="Hi ${patientName}, I am calling to remind you about your ${appointmentTime}. Are you able to make it?"/>
  </Connect>
</Response>`);

  callback(null, response);
};
