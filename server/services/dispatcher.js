const db = require('../db');
const slack = require('./slack');
const email = require('./email');
const sms = require('./sms');
const push = require('./push');
const webhook = require('./webhook');

const SERVICE_MAP = {
  slack,
  email,
  sms,
  push,
  webhook,
};

/**
 * Dispatch a notification to all relevant channels.
 * Returns arrays of delivered and failed channel IDs.
 */
async function dispatch(notification, appContext) {
  const { level = 'info', tags = [], title, body, metadata = {} } = notification;

  // Determine target channels
  let targetChannelIds = notification.channels || [];

  if (targetChannelIds.length === 0) {
    // Use app default channels
    targetChannelIds = JSON.parse(appContext.default_channels || '[]');
  }

  if (targetChannelIds.length === 0) {
    // Fall back to routing rules
    const rules = JSON.parse(appContext.routing_rules || '[]');
    for (const rule of rules) {
      if (ruleMatches(rule, { level, tags })) {
        targetChannelIds = [...new Set([...targetChannelIds, ...rule.channels])];
      }
    }
  }

  // Load actual channel configs
  const allChannels = db.prepare('SELECT * FROM channels WHERE enabled = 1').all();
  const channelsToNotify = allChannels.filter(ch => {
    return targetChannelIds.includes(ch.id) || targetChannelIds.includes(ch.type);
  });

  const delivered = [];
  const failed = [];

  await Promise.all(
    channelsToNotify.map(async (channel) => {
      const service = SERVICE_MAP[channel.type];
      if (!service) {
        failed.push(channel.id);
        return;
      }
      try {
        const config = JSON.parse(channel.config || '{}');
        await service.send({ title, body, level, tags, metadata, config });
        delivered.push(channel.id);
      } catch (err) {
        console.error(`[Dispatcher] Channel ${channel.name} (${channel.type}) failed:`, err.message);
        failed.push(channel.id);
      }
    })
  );

  return { delivered, failed, targeted: channelsToNotify.map(c => c.id) };
}

function ruleMatches(rule, { level, tags }) {
  if (rule.levels && rule.levels.length > 0 && !rule.levels.includes(level)) return false;
  if (rule.tags && rule.tags.length > 0) {
    const tagSet = new Set(tags);
    const hasTag = rule.tags.some(t => tagSet.has(t));
    if (!hasTag) return false;
  }
  return true;
}

module.exports = { dispatch };
