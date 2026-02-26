const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');

const router = express.Router();

const CHANNEL_TYPES = ['slack', 'email', 'sms', 'push', 'webhook'];

/**
 * GET /api/channels
 */
router.get('/', (req, res) => {
  const channels = db.prepare('SELECT * FROM channels ORDER BY created_at DESC').all();
  res.json(channels.map(parseChannel));
});

/**
 * POST /api/channels
 */
router.post('/', (req, res) => {
  const { type, name, config = {}, enabled = true } = req.body;

  if (!type || !name) {
    return res.status(400).json({ error: 'type and name are required' });
  }
  if (!CHANNEL_TYPES.includes(type)) {
    return res.status(400).json({ error: `type must be one of: ${CHANNEL_TYPES.join(', ')}` });
  }

  const id = uuidv4();
  db.prepare('INSERT INTO channels (id, type, name, config, enabled) VALUES (?, ?, ?, ?, ?)')
    .run(id, type, name, JSON.stringify(config), enabled ? 1 : 0);

  const channel = db.prepare('SELECT * FROM channels WHERE id = ?').get(id);
  req.io.emit('channel:updated');
  res.status(201).json(parseChannel(channel));
});

/**
 * PUT /api/channels/:id
 */
router.put('/:id', (req, res) => {
  const { name, config, enabled } = req.body;
  const channel = db.prepare('SELECT * FROM channels WHERE id = ?').get(req.params.id);
  if (!channel) return res.status(404).json({ error: 'Channel not found' });

  const updates = {
    name: name ?? channel.name,
    config: config !== undefined ? JSON.stringify(config) : channel.config,
    enabled: enabled !== undefined ? (enabled ? 1 : 0) : channel.enabled,
  };

  db.prepare('UPDATE channels SET name = ?, config = ?, enabled = ? WHERE id = ?')
    .run(updates.name, updates.config, updates.enabled, req.params.id);

  const updated = db.prepare('SELECT * FROM channels WHERE id = ?').get(req.params.id);
  req.io.emit('channel:updated');
  res.json(parseChannel(updated));
});

/**
 * DELETE /api/channels/:id
 */
router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM channels WHERE id = ?').run(req.params.id);
  req.io.emit('channel:updated');
  res.json({ ok: true });
});

/**
 * POST /api/channels/:id/test
 * Send a test notification through this channel.
 */
router.post('/:id/test', async (req, res) => {
  const channel = db.prepare('SELECT * FROM channels WHERE id = ?').get(req.params.id);
  if (!channel) return res.status(404).json({ error: 'Channel not found' });

  const services = {
    slack: require('../services/slack'),
    email: require('../services/email'),
    sms: require('../services/sms'),
    push: require('../services/push'),
    webhook: require('../services/webhook'),
  };

  const service = services[channel.type];
  if (!service) return res.status(400).json({ error: 'Unknown channel type' });

  try {
    await service.send({
      title: 'Test Notification',
      body: `This is a test notification from Notification Hub sent at ${new Date().toLocaleString()}.`,
      level: 'info',
      tags: ['test'],
      metadata: { source: 'hub-test' },
      config: JSON.parse(channel.config || '{}'),
    });
    res.json({ ok: true, message: 'Test notification sent successfully' });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

function parseChannel(c) {
  return { ...c, config: JSON.parse(c.config || '{}'), enabled: c.enabled === 1 };
}

module.exports = router;
