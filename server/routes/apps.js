const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');

const router = express.Router();

/**
 * GET /api/apps
 */
router.get('/', (req, res) => {
  const apps = db.prepare('SELECT * FROM apps ORDER BY created_at DESC').all();
  res.json(apps.map(parseApp));
});

/**
 * POST /api/apps
 * Register a new connected app and get an API key.
 */
router.post('/', (req, res) => {
  const { name, description = '', default_channels = [], routing_rules = [] } = req.body;

  if (!name) return res.status(400).json({ error: 'name is required' });

  const id = uuidv4();
  const apiKey = 'sk_' + uuidv4().replace(/-/g, '');
  const webhookSecret = uuidv4().replace(/-/g, '');

  db.prepare(`
    INSERT INTO apps (id, name, description, api_key, webhook_secret, default_channels, routing_rules)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, name, description, apiKey, webhookSecret, JSON.stringify(default_channels), JSON.stringify(routing_rules));

  const app = db.prepare('SELECT * FROM apps WHERE id = ?').get(id);
  req.io.emit('apps:updated');
  res.status(201).json(parseApp(app));
});

/**
 * PUT /api/apps/:id
 */
router.put('/:id', (req, res) => {
  const { name, description, default_channels, routing_rules } = req.body;
  const app = db.prepare('SELECT * FROM apps WHERE id = ?').get(req.params.id);
  if (!app) return res.status(404).json({ error: 'App not found' });

  db.prepare(`
    UPDATE apps SET name = ?, description = ?, default_channels = ?, routing_rules = ?
    WHERE id = ?
  `).run(
    name ?? app.name,
    description ?? app.description,
    default_channels !== undefined ? JSON.stringify(default_channels) : app.default_channels,
    routing_rules !== undefined ? JSON.stringify(routing_rules) : app.routing_rules,
    req.params.id
  );

  const updated = db.prepare('SELECT * FROM apps WHERE id = ?').get(req.params.id);
  req.io.emit('apps:updated');
  res.json(parseApp(updated));
});

/**
 * POST /api/apps/:id/rotate-key
 * Generate a new API key (old key is invalidated).
 */
router.post('/:id/rotate-key', (req, res) => {
  const app = db.prepare('SELECT * FROM apps WHERE id = ?').get(req.params.id);
  if (!app) return res.status(404).json({ error: 'App not found' });

  const newKey = 'sk_' + uuidv4().replace(/-/g, '');
  db.prepare('UPDATE apps SET api_key = ? WHERE id = ?').run(newKey, req.params.id);

  req.io.emit('apps:updated');
  res.json({ api_key: newKey });
});

/**
 * DELETE /api/apps/:id
 */
router.delete('/:id', (req, res) => {
  const app = db.prepare('SELECT * FROM apps WHERE id = ?').get(req.params.id);
  if (!app) return res.status(404).json({ error: 'App not found' });
  if (app.name === 'System') return res.status(403).json({ error: 'Cannot delete system app' });

  db.prepare('DELETE FROM apps WHERE id = ?').run(req.params.id);
  req.io.emit('apps:updated');
  res.json({ ok: true });
});

/**
 * GET /api/apps/vapid-key
 * Return the VAPID public key for push notification setup.
 */
router.get('/vapid-key', (req, res) => {
  const push = require('../services/push');
  res.json({ publicKey: push.getPublicKey() });
});

/**
 * POST /api/apps/push-subscribe
 * Register a browser push subscription.
 */
router.post('/push-subscribe', (req, res) => {
  const { subscription } = req.body;
  if (!subscription) return res.status(400).json({ error: 'subscription required' });

  const id = uuidv4();
  db.prepare('INSERT OR REPLACE INTO push_subscriptions (id, subscription) VALUES (?, ?)')
    .run(id, JSON.stringify(subscription));

  res.json({ ok: true, id });
});

function parseApp(a) {
  return {
    ...a,
    default_channels: JSON.parse(a.default_channels || '[]'),
    routing_rules: JSON.parse(a.routing_rules || '[]'),
  };
}

module.exports = router;
