const nodemailer = require('nodemailer');

/**
 * Send notification via Email using SMTP/nodemailer.
 * config: { host, port, secure, user, pass, from, to }
 */
async function send({ title, body, level = 'info', tags = [], metadata = {}, config }) {
  const { host, port, secure, user, pass, from, to } = config;
  if (!host || !to) throw new Error('Email: host and to address are required');

  const transporter = nodemailer.createTransport({
    host,
    port: port || 587,
    secure: secure || false,
    auth: user ? { user, pass } : undefined,
  });

  const levelEmoji = { info: 'ℹ️', warning: '⚠️', error: '🔴', success: '✅', critical: '🚨' }[level] || 'ℹ️';
  const tagHtml = tags.length > 0
    ? `<p style="margin:8px 0"><strong>Tags:</strong> ${tags.map(t => `<span style="background:#e0e0e0;padding:2px 8px;border-radius:12px;font-size:12px">${t}</span>`).join(' ')}</p>`
    : '';
  const metaHtml = Object.entries(metadata).length > 0
    ? `<table style="border-collapse:collapse;width:100%;margin-top:12px">${Object.entries(metadata).map(([k, v]) => `<tr><td style="padding:4px 8px;border:1px solid #ddd;font-weight:bold">${k}</td><td style="padding:4px 8px;border:1px solid #ddd">${v}</td></tr>`).join('')}</table>`
    : '';

  const html = `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto">
      <div style="background:#1a1a2e;padding:20px;border-radius:8px 8px 0 0">
        <h2 style="color:#fff;margin:0">${levelEmoji} ${title}</h2>
      </div>
      <div style="border:1px solid #ddd;border-top:none;padding:20px;border-radius:0 0 8px 8px">
        <p style="font-size:16px;line-height:1.5">${body}</p>
        ${tagHtml}
        ${metaHtml}
        <hr style="margin:20px 0;border:none;border-top:1px solid #eee">
        <p style="color:#999;font-size:12px">Sent via Notification Hub • ${new Date().toISOString()}</p>
      </div>
    </div>`;

  await transporter.sendMail({
    from: from || user || 'notifications@hub.local',
    to,
    subject: `[${level.toUpperCase()}] ${title}`,
    html,
    text: `${title}\n\n${body}\n\nTags: ${tags.join(', ')}\n\n${Object.entries(metadata).map(([k, v]) => `${k}: ${v}`).join('\n')}`,
  });
}

module.exports = { send };
