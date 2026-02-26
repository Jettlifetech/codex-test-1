import { useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import { useSocket } from '../hooks/useSocket';

const LEVEL_STYLES = {
  info:     { bg: 'bg-blue-500/10 border-blue-500/30',    dot: 'bg-blue-400',   text: 'text-blue-400',   badge: 'bg-blue-500/20 text-blue-300' },
  success:  { bg: 'bg-green-500/10 border-green-500/30',  dot: 'bg-green-400',  text: 'text-green-400',  badge: 'bg-green-500/20 text-green-300' },
  warning:  { bg: 'bg-yellow-500/10 border-yellow-500/30',dot: 'bg-yellow-400', text: 'text-yellow-400', badge: 'bg-yellow-500/20 text-yellow-300' },
  error:    { bg: 'bg-red-500/10 border-red-500/30',      dot: 'bg-red-400',    text: 'text-red-400',    badge: 'bg-red-500/20 text-red-300' },
  critical: { bg: 'bg-purple-500/10 border-purple-500/30',dot: 'bg-purple-400', text: 'text-purple-400', badge: 'bg-purple-500/20 text-purple-300' },
};

const LEVEL_ICONS = { info: 'ℹ️', success: '✅', warning: '⚠️', error: '🔴', critical: '🚨' };

function timeAgo(ts) {
  const diff = Math.floor(Date.now() / 1000) - ts;
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export default function NotificationFeed({ onRead, addToast }) {
  const [notifications, setNotifications] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ level: '', search: '' });
  const [expanded, setExpanded] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filter.level) params.level = filter.level;
      if (filter.search) params.search = filter.search;
      const data = await api.getNotifications({ ...params, limit: 100 });
      setNotifications(data.notifications);
      setTotal(data.total);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  useSocket({
    'notification:new': (n) => {
      setNotifications(prev => [n, ...prev]);
      setTotal(t => t + 1);
    },
    'notification:read': ({ id }) => {
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: 1 } : n));
    },
    'notification:read-all': () => {
      setNotifications(prev => prev.map(n => ({ ...n, read: 1 })));
    },
    'notification:deleted': ({ id }) => {
      setNotifications(prev => prev.filter(n => n.id !== id));
      setTotal(t => t - 1);
    },
    'notification:cleared': () => {
      setNotifications([]);
      setTotal(0);
    },
  });

  async function handleRead(id) {
    await api.markRead(id);
    onRead();
  }

  async function handleMarkAllRead() {
    await api.markAllRead();
    addToast('All notifications marked as read');
  }

  async function handleDelete(id, e) {
    e.stopPropagation();
    await api.deleteNotification(id);
  }

  async function handleClear() {
    if (!confirm('Clear all notifications?')) return;
    await api.clearAll();
    addToast('All notifications cleared');
  }

  const unread = notifications.filter(n => !n.read).length;

  return (
    <div>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <div className="flex-1 min-w-48">
          <input
            className="input"
            placeholder="Search notifications..."
            value={filter.search}
            onChange={e => setFilter(f => ({ ...f, search: e.target.value }))}
          />
        </div>
        <select
          className="input w-auto"
          value={filter.level}
          onChange={e => setFilter(f => ({ ...f, level: e.target.value }))}
        >
          <option value="">All levels</option>
          {['info', 'success', 'warning', 'error', 'critical'].map(l => (
            <option key={l} value={l}>{l.charAt(0).toUpperCase() + l.slice(1)}</option>
          ))}
        </select>

        <div className="flex items-center gap-2 ml-auto">
          {unread > 0 && (
            <button className="btn-ghost text-sm" onClick={handleMarkAllRead}>
              Mark all read ({unread})
            </button>
          )}
          <button className="btn-danger text-sm" onClick={handleClear}>
            Clear all
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-5">
        {['info', 'success', 'warning', 'error', 'critical'].map(level => {
          const count = notifications.filter(n => n.level === level).length;
          const s = LEVEL_STYLES[level];
          return (
            <button
              key={level}
              onClick={() => setFilter(f => ({ ...f, level: f.level === level ? '' : level }))}
              className={`card p-3 text-center cursor-pointer transition-all hover:border-opacity-60
                ${filter.level === level ? s.bg + ' border' : ''}`}
            >
              <div className={`text-lg font-bold ${s.text}`}>{count}</div>
              <div className="text-xs text-gray-500 capitalize mt-0.5">{level}</div>
            </button>
          );
        })}
      </div>

      {/* Feed */}
      {loading ? (
        <div className="text-center py-20 text-gray-500">Loading...</div>
      ) : notifications.length === 0 ? (
        <div className="card text-center py-20">
          <div className="text-4xl mb-3">🔕</div>
          <div className="text-gray-400 font-medium">No notifications yet</div>
          <div className="text-gray-600 text-sm mt-1">Send one via the API or Integration Guide</div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {notifications.map(n => {
            const s = LEVEL_STYLES[n.level] || LEVEL_STYLES.info;
            const isExpanded = expanded === n.id;

            return (
              <div
                key={n.id}
                onClick={() => {
                  setExpanded(isExpanded ? null : n.id);
                  if (!n.read) handleRead(n.id);
                }}
                className={`card cursor-pointer border transition-all animate-slide-in
                  ${!n.read ? s.bg + ' border ' + s.bg.split(' ')[1] : 'opacity-70 hover:opacity-90'}
                  hover:border-hub-accent/30`}
              >
                <div className="flex items-start gap-3">
                  {/* Level dot */}
                  <div className="mt-1">
                    <div className={`w-2 h-2 rounded-full ${s.dot} ${!n.read ? 'animate-pulse-dot' : ''}`}></div>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-white">{n.title}</span>
                      <span className={`badge ${s.badge}`}>{LEVEL_ICONS[n.level]} {n.level}</span>
                      <span className="text-xs text-gray-500 bg-hub-border/50 px-2 py-0.5 rounded">{n.app_name}</span>
                    </div>
                    <p className="text-sm text-gray-400 mt-1 leading-relaxed">{n.body}</p>

                    {n.tags?.length > 0 && (
                      <div className="flex gap-1 mt-2 flex-wrap">
                        {n.tags.map(tag => (
                          <span key={tag} className="text-xs bg-hub-border px-2 py-0.5 rounded text-gray-400">#{tag}</span>
                        ))}
                      </div>
                    )}

                    {isExpanded && (
                      <div className="mt-3 pt-3 border-t border-hub-border/50">
                        {Object.keys(n.metadata || {}).length > 0 && (
                          <div className="mb-3">
                            <div className="text-xs text-gray-500 font-semibold uppercase tracking-wide mb-2">Metadata</div>
                            <div className="grid grid-cols-2 gap-1">
                              {Object.entries(n.metadata).map(([k, v]) => (
                                <div key={k} className="flex gap-2 text-xs">
                                  <span className="text-gray-500">{k}:</span>
                                  <span className="text-gray-300">{String(v)}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        <div className="text-xs text-gray-500 space-y-1">
                          {n.channels_delivered?.length > 0 && (
                            <div>Delivered via: <span className="text-green-400">{n.channels_delivered.join(', ')}</span></div>
                          )}
                          {n.channels_failed?.length > 0 && (
                            <div>Failed: <span className="text-red-400">{n.channels_failed.join(', ')}</span></div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs text-gray-600">{timeAgo(n.created_at)}</span>
                    <button
                      onClick={(e) => handleDelete(n.id, e)}
                      className="text-gray-600 hover:text-red-400 transition-colors text-lg leading-none"
                      title="Delete"
                    >
                      ×
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
