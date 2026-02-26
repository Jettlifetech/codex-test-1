const BASE = '/api';

async function req(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || res.statusText);
  }
  return res.json();
}

export const api = {
  // Notifications
  getNotifications: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return req('GET', `/notifications${qs ? '?' + qs : ''}`);
  },
  markRead: (id) => req('PATCH', `/notifications/${id}/read`),
  markAllRead: () => req('POST', `/notifications/read-all`),
  deleteNotification: (id) => req('DELETE', `/notifications/${id}`),
  clearAll: () => req('DELETE', `/notifications`),

  // Channels
  getChannels: () => req('GET', '/channels'),
  createChannel: (data) => req('POST', '/channels', data),
  updateChannel: (id, data) => req('PUT', `/channels/${id}`, data),
  deleteChannel: (id) => req('DELETE', `/channels/${id}`),
  testChannel: (id) => req('POST', `/channels/${id}/test`),

  // Apps
  getApps: () => req('GET', '/apps'),
  createApp: (data) => req('POST', '/apps', data),
  updateApp: (id, data) => req('PUT', `/apps/${id}`, data),
  deleteApp: (id) => req('DELETE', `/apps/${id}`),
  rotateKey: (id) => req('POST', `/apps/${id}/rotate-key`),
  getVapidKey: () => req('GET', '/apps/vapid-key'),

  // Test notification (uses system app key)
  sendTestNotification: (data) => req('POST', '/notify', data),
};
