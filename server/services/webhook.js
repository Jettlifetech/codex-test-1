const fetch = require('node-fetch');
const crypto = require('crypto');

/**
 * Send notification to an outbound webhook URL.
 * config: { url, secret, method, headers }
 */
async function send({ title, body, level = 'info', tags = [], metadata = {}, config }) {
  const { url, secret, method = 'POST', headers: extraHeaders = {} } = config;
  if (!url) throw new Error('Webhook: url is required');

  const payload = {
    event: 'notification',
    level,
    title,
    body,
    tags,
    metadata,
    timestamp: new Date().toISOString(),
  };

  const payloadStr = JSON.stringify(payload);
  const headers = {
    'Content-Type': 'application/json',
    'User-Agent': 'NotificationHub/1.0',
    ...extraHeaders,
  };

  if (secret) {
    const sig = crypto.createHmac('sha256', secret).update(payloadStr).digest('hex');
    headers['X-Hub-Signature'] = `sha256=${sig}`;
  }

  const res = await fetch(url, { method, headers, body: payloadStr });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Webhook ${url} returned ${res.status}: ${text.slice(0, 200)}`);
  }
}

module.exports = { send };
