const webpush = require('web-push');
const db = require('../db');

function getVapidKeys() {
  const row = db.prepare('SELECT * FROM vapid_keys LIMIT 1').get();
  if (row) return { publicKey: row.public_key, privateKey: row.private_key };

  // Generate and store new VAPID keys
  const keys = webpush.generateVAPIDKeys();
  db.prepare('INSERT INTO vapid_keys (public_key, private_key) VALUES (?, ?)').run(keys.publicKey, keys.privateKey);
  return keys;
}

/**
 * Send Web Push notification to all registered push subscribers.
 * config: { subject } - mailto: or https: contact for VAPID
 */
async function send({ title, body, level = 'info', tags = [], metadata = {}, config }) {
  const { subject = 'mailto:admin@notification-hub.local' } = config || {};
  const { publicKey, privateKey } = getVapidKeys();

  webpush.setVapidDetails(subject, publicKey, privateKey);

  const subscriptions = db.prepare('SELECT * FROM push_subscriptions').all();
  if (subscriptions.length === 0) return; // No subscribers

  const payload = JSON.stringify({ title, body, level, tags, metadata });

  const results = await Promise.allSettled(
    subscriptions.map(async (row) => {
      try {
        const sub = JSON.parse(row.subscription);
        await webpush.sendNotification(sub, payload);
      } catch (err) {
        // Remove stale subscriptions (410 Gone)
        if (err.statusCode === 410) {
          db.prepare('DELETE FROM push_subscriptions WHERE id = ?').run(row.id);
        }
        throw err;
      }
    })
  );

  const failures = results.filter(r => r.status === 'rejected');
  if (failures.length > 0 && failures.length === subscriptions.length) {
    throw new Error('All push subscriptions failed');
  }
}

function getPublicKey() {
  return getVapidKeys().publicKey;
}

module.exports = { send, getPublicKey };
