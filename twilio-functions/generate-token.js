const AccessToken = require('twilio').jwt.AccessToken;
const VoiceGrant = AccessToken.VoiceGrant;

exports.handler = function (context, event, callback) {
  const identity = 'demo-senior';

  const token = new AccessToken(
    context.ACCOUNT_SID,
    context.API_KEY,
    context.API_SECRET,
    { identity: identity, ttl: 3600 }
  );

  const voiceGrant = new VoiceGrant({
    incomingAllow: true
  });

  token.addGrant(voiceGrant);

  const response = new Twilio.Response();
  response.appendHeader('Access-Control-Allow-Origin', '*');
  response.appendHeader('Content-Type', 'application/json');
  response.setBody({ token: token.toJwt(), identity: identity });

  callback(null, response);
};
