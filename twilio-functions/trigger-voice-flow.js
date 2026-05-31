exports.handler = function (context, event, callback) {
  const client = context.getTwilioClient();

  const seniorPhone     = event.seniorPhone;
  const familyPhone     = event.familyPhone;
  const patientName     = event.patientName;
  const appointmentTime = event.appointmentTime;
  const notifyFamily    = event.notifyFamily || 'false';

  const params = new URLSearchParams({
    patientName,
    appointmentTime,
    familyPhone,
    notifyFamily,
  }).toString();

  client.calls.create({
    to:   seniorPhone || 'client:demo-senior',
    from: context.TWILIO_NUMBER,
    url:  `${context.VOICE_FUNCTION_URL}?${params}`
  })
  .then(call => callback(null, { callSid: call.sid }))
  .catch(err => callback(err));
};
