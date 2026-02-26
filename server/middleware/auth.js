const db = require('../db');

/**
 * Validates the API key from the Authorization header or x-api-key header.
 * Attaches the app object to req.app_context.
 */
function requireApiKey(req, res, next) {
  const apiKey =
    req.headers['x-api-key'] ||
    (req.headers.authorization || '').replace(/^Bearer\s+/i, '');

  if (!apiKey) {
    return res.status(401).json({ error: 'API key required. Pass via X-Api-Key header or Authorization: Bearer <key>' });
  }

  const app = db.prepare('SELECT * FROM apps WHERE api_key = ?').get(apiKey);
  if (!app) {
    return res.status(403).json({ error: 'Invalid API key' });
  }

  req.app_context = app;
  next();
}

/**
 * Optional: internal-only routes use a simple admin token from env.
 */
function requireAdmin(req, res, next) {
  const adminToken = process.env.ADMIN_TOKEN;
  if (!adminToken) return next(); // No admin token set, allow all (dev mode)

  const provided =
    req.headers['x-admin-token'] ||
    (req.headers.authorization || '').replace(/^Bearer\s+/i, '');

  if (provided !== adminToken) {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

module.exports = { requireApiKey, requireAdmin };
