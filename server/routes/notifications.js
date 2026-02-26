const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { requireApiKey } = require('../middleware/auth');
const { dispatch } = require('../services/dispatcher');

const router = express.Router();

/**
 * POST /api/notify
 * External apps use this to send notifications.
 * Body: { title, body, level?, tags?, channels?, metadata? }
 */
router.post('/notify', requireApiKey, async (req, res) => {
  const { title, body, level = 'info', tags = [], channels = [], metadata = {} } = req.body;

  if (!title || !body) {
    return res.status(400).json({ error: 'title and body are required' });
  }

  const validLevels = ['info', 'warning', 'error', 'success', 'critical'];
  if (!validLevels.includes(level)) {
    return res.status(400).json({ error: `level must be one of: ${validLevels.join(', ')}` });
  }

  const id = uuidv4();
  const { delivered, failed, targeted } = await dispatch(
    { title, body, level, tags, channels, metadata },
    req.app_context
  );

  db.prepare(`
    INSERT INTO notifications (id, app_id, app_name, title, body, level, tags, channels_targeted, channels_delivered, channels_failed, metadata)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    req.app_context.id,
    req.app_context.name,
    title,
    body,
    level,
    JSON.stringify(tags),
    JSON.stringify(targeted),
    JSON.stringify(delivered),
    JSON.stringify(failed),
    JSON.stringify(metadata)
  );

  const notification = db.prepare('SELECT * FROM notifications WHERE id = ?').get(id);
  const parsed = parseNotification(notification);

  // Emit to connected dashboard clients
  req.io.emit('notification:new', parsed);

  res.json({
    id,
    delivered,
    failed,
    targeted,
    status: failed.length > 0 && delivered.length === 0 ? 'failed' : 'delivered',
  });
});

/**
 * GET /api/notifications
 * List notifications (dashboard use, no API key needed in dev mode).
 */
router.get('/', (req, res) => {
  const { limit = 50, offset = 0, level, app_id, search, unread } = req.query;

  let query = 'SELECT * FROM notifications WHERE 1=1';
  const params = [];

  if (level) { query += ' AND level = ?'; params.push(level); }
  if (app_id) { query += ' AND app_id = ?'; params.push(app_id); }
  if (unread === 'true') { query += ' AND read = 0'; }
  if (search) { query += ' AND (title LIKE ? OR body LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }

  query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  params.push(Number(limit), Number(offset));

  const rows = db.prepare(query).all(...params);
  const total = db.prepare('SELECT COUNT(*) as c FROM notifications').get().c;
  const unreadCount = db.prepare('SELECT COUNT(*) as c FROM notifications WHERE read = 0').get().c;

  res.json({ notifications: rows.map(parseNotification), total, unread: unreadCount });
});

/**
 * PATCH /api/notifications/:id/read
 */
router.patch('/:id/read', (req, res) => {
  db.prepare('UPDATE notifications SET read = 1 WHERE id = ?').run(req.params.id);
  req.io.emit('notification:read', { id: req.params.id });
  res.json({ ok: true });
});

/**
 * POST /api/notifications/read-all
 */
router.post('/read-all', (req, res) => {
  db.prepare('UPDATE notifications SET read = 1').run();
  req.io.emit('notification:read-all');
  res.json({ ok: true });
});

/**
 * DELETE /api/notifications/:id
 */
router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM notifications WHERE id = ?').run(req.params.id);
  req.io.emit('notification:deleted', { id: req.params.id });
  res.json({ ok: true });
});

/**
 * DELETE /api/notifications
 */
router.delete('/', (req, res) => {
  db.prepare('DELETE FROM notifications').run();
  req.io.emit('notification:cleared');
  res.json({ ok: true });
});

function parseNotification(n) {
  return {
    ...n,
    tags: JSON.parse(n.tags || '[]'),
    channels_targeted: JSON.parse(n.channels_targeted || '[]'),
    channels_delivered: JSON.parse(n.channels_delivered || '[]'),
    channels_failed: JSON.parse(n.channels_failed || '[]'),
    metadata: JSON.parse(n.metadata || '{}'),
  };
}

module.exports = router;
