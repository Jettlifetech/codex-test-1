const Database = require('better-sqlite3');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'hub.db');

// Ensure data directory exists
const fs = require('fs');
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Schema
db.exec(`
  CREATE TABLE IF NOT EXISTS apps (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    api_key TEXT UNIQUE NOT NULL,
    webhook_secret TEXT NOT NULL,
    default_channels TEXT DEFAULT '[]',
    routing_rules TEXT DEFAULT '[]',
    created_at INTEGER DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS channels (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    name TEXT NOT NULL,
    config TEXT NOT NULL DEFAULT '{}',
    enabled INTEGER DEFAULT 1,
    created_at INTEGER DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    app_id TEXT REFERENCES apps(id),
    app_name TEXT DEFAULT 'System',
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    level TEXT DEFAULT 'info',
    tags TEXT DEFAULT '[]',
    channels_targeted TEXT DEFAULT '[]',
    channels_delivered TEXT DEFAULT '[]',
    channels_failed TEXT DEFAULT '[]',
    metadata TEXT DEFAULT '{}',
    read INTEGER DEFAULT 0,
    created_at INTEGER DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS vapid_keys (
    id INTEGER PRIMARY KEY,
    public_key TEXT NOT NULL,
    private_key TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS push_subscriptions (
    id TEXT PRIMARY KEY,
    subscription TEXT NOT NULL,
    created_at INTEGER DEFAULT (unixepoch())
  );
`);

// Seed a default "System" app if none exists
const appCount = db.prepare('SELECT COUNT(*) as c FROM apps').get();
if (appCount.c === 0) {
  db.prepare(`INSERT INTO apps (id, name, description, api_key, webhook_secret, default_channels) VALUES (?, ?, ?, ?, ?, ?)`)
    .run(
      uuidv4(),
      'System',
      'Built-in system notifications',
      'sk_system_' + uuidv4().replace(/-/g, ''),
      uuidv4().replace(/-/g, ''),
      JSON.stringify(['push'])
    );
}

module.exports = db;
