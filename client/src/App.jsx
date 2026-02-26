import { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import NotificationFeed from './components/NotificationFeed';
import ChannelSettings from './components/ChannelSettings';
import AppIntegrations from './components/AppIntegrations';
import IntegrationGuide from './components/IntegrationGuide';
import { useSocket } from './hooks/useSocket';
import { api } from './api';

const VIEWS = {
  notifications: 'Notifications',
  channels: 'Channels',
  apps: 'Connected Apps',
  guide: 'Integration Guide',
};

export default function App() {
  const [view, setView] = useState('notifications');
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState([]);

  function addToast(message, type = 'success') {
    const id = Date.now();
    setToasts(t => [...t, { id, message, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4000);
  }

  // Fetch initial unread count
  useEffect(() => {
    api.getNotifications({ limit: 1 }).then(d => setUnreadCount(d.unread || 0)).catch(() => {});
  }, []);

  useSocket({
    'notification:new': (n) => {
      setUnreadCount(c => c + (n.read ? 0 : 1));
      addToast(`${n.app_name}: ${n.title}`, n.level === 'error' ? 'error' : 'success');
    },
    'notification:read': () => setUnreadCount(c => Math.max(0, c - 1)),
    'notification:read-all': () => setUnreadCount(0),
    'notification:cleared': () => setUnreadCount(0),
  });

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar view={view} setView={setView} unreadCount={unreadCount} views={VIEWS} />

      <main className="flex-1 overflow-y-auto">
        <div className="max-w-6xl mx-auto p-6">
          <h1 className="text-2xl font-bold text-white mb-6">{VIEWS[view]}</h1>

          {view === 'notifications' && (
            <NotificationFeed onRead={() => setUnreadCount(c => Math.max(0, c - 1))} addToast={addToast} />
          )}
          {view === 'channels' && <ChannelSettings addToast={addToast} />}
          {view === 'apps' && <AppIntegrations addToast={addToast} />}
          {view === 'guide' && <IntegrationGuide />}
        </div>
      </main>

      {/* Toast notifications */}
      <div className="fixed bottom-6 right-6 flex flex-col gap-2 z-50">
        {toasts.map(t => (
          <div
            key={t.id}
            className={`animate-slide-in px-4 py-3 rounded-lg shadow-xl text-sm font-medium flex items-center gap-2 max-w-xs
              ${t.type === 'error' ? 'bg-red-600 text-white' : 'bg-hub-card border border-hub-border text-gray-100'}`}
          >
            <span>{t.type === 'error' ? '🔴' : '✅'}</span>
            <span className="truncate">{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
