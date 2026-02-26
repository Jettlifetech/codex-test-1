const fetch = require('node-fetch');

/**
 * Send SMS via Twilio REST API.
 * config: { accountSid, authToken, from, to }
 * Also supports generic HTTP SMS gateways via config.gatewayUrl.
 */
async function send({ title, body, level = 'info', tags = [], metadata = {}, config }) {
  const { accountSid, authToken, from, to, gatewayUrl } = config;

  const text = `[${level.toUpperCase()}] ${title}: ${body}`;

  if (gatewayUrl) {
    // Generic HTTP SMS gateway
    const res = await fetch(gatewayUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to, message: text, from }),
    });
    if (!res.ok) {
      throw new Error(`SMS gateway returned ${res.status}`);
    }
    return;
  }

  // Twilio
  if (!accountSid || !authToken || !from || !to) {
    throw new Error('SMS: Twilio credentials (accountSid, authToken, from, to) required');
  }

  const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
  const body_params = new URLSearchParams({ To: to, From: from, Body: text });

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${accountSid}:${authToken}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body_params,
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(`Twilio error ${res.status}: ${data.message || 'Unknown error'}`);
  }
}

module.exports = { send };
