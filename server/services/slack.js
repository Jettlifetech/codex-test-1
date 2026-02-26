const fetch = require('node-fetch');

const LEVEL_COLORS = {
  info: '#36a64f',
  warning: '#ffb300',
  error: '#d32f2f',
  success: '#00897b',
  critical: '#7b1fa2',
};

/**
 * Send notification to a Slack channel via Incoming Webhook.
 * config: { webhookUrl }
 */
async function send({ title, body, level = 'info', tags = [], metadata = {}, config }) {
  const { webhookUrl } = config;
  if (!webhookUrl) throw new Error('Slack webhookUrl not configured');

  const color = LEVEL_COLORS[level] || '#36a64f';
  const tagText = tags.length > 0 ? `\`${tags.join('` `')}\`` : '';

  const payload = {
    attachments: [
      {
        color,
        title,
        text: body,
        footer: tagText || undefined,
        ts: Math.floor(Date.now() / 1000),
        fields: Object.entries(metadata).slice(0, 5).map(([k, v]) => ({
          title: k,
          value: String(v),
          short: true,
        })),
      },
    ],
  };

  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Slack webhook returned ${res.status}: ${text}`);
  }
}

module.exports = { send };
