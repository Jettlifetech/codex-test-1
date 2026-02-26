const NAV_ICONS = {
  notifications: '🔔',
  channels: '📡',
  apps: '🔗',
  guide: '📖',
};

export default function Sidebar({ view, setView, unreadCount, views }) {
  return (
    <aside className="w-64 bg-hub-card border-r border-hub-border flex flex-col shrink-0">
      {/* Logo */}
      <div className="p-6 border-b border-hub-border">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-hub-accent flex items-center justify-center text-lg">🔔</div>
          <div>
            <div className="font-bold text-white text-sm">Notification Hub</div>
            <div className="text-xs text-gray-500">Central relay center</div>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 flex flex-col gap-1">
        {Object.entries(views).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setView(key)}
            className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-all
              ${view === key
                ? 'bg-hub-accent/20 text-hub-accent border border-hub-accent/30'
                : 'text-gray-400 hover:text-white hover:bg-hub-border/50'
              }`}
          >
            <span>{NAV_ICONS[key]}</span>
            <span className="flex-1 text-left">{label}</span>
            {key === 'notifications' && unreadCount > 0 && (
              <span className="bg-hub-accent text-white text-xs font-bold px-2 py-0.5 rounded-full min-w-[20px] text-center">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>
        ))}
      </nav>

      {/* Live indicator */}
      <div className="p-4 border-t border-hub-border">
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse-dot"></span>
          Live WebSocket connected
        </div>
      </div>
    </aside>
  );
}
