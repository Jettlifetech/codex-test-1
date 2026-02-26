import { useState, useEffect } from 'react';
import { api } from '../api';
import { useSocket } from '../hooks/useSocket';

function CopyButton({ text, label = 'Copy' }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button onClick={copy} className="btn-ghost text-xs py-1">
      {copied ? '✅ Copied' : `📋 ${label}`}
    </button>
  );
}

function AppCard({ app, channels, onUpdate, addToast }) {
  const [expanded, setExpanded] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [newKey, setNewKey] = useState(null);
  const [editChannels, setEditChannels] = useState(app.default_channels);
  const [saving, setSaving] = useState(false);

  async function handleRotate() {
    if (!confirm('Rotate API key? The old key will stop working immediately.')) return;
    setRotating(true);
    try {
      const data = await api.rotateKey(app.id);
      setNewKey(data.api_key);
      addToast('API key rotated — copy the new key!', 'warning');
    } catch (e) {
      addToast(e.message, 'error');
    } finally {
      setRotating(false);
    }
  }

  async function handleSaveChannels() {
    setSaving(true);
    try {
      await api.updateApp(app.id, { default_channels: editChannels });
      onUpdate();
      addToast('App updated');
    } finally {
      setSaving(false);
    }
  }

  const apiKey = newKey || app.api_key;
  const isSystem = app.name === 'System';

  return (
    <div className="card">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-hub-accent/20 border border-hub-accent/30 flex items-center justify-center text-lg shrink-0">
            {isSystem ? '⚙️' : '🔗'}
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-white">{app.name}</div>
            {app.description && <div className="text-xs text-gray-500 truncate">{app.description}</div>}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button className="btn-ghost text-xs" onClick={() => setExpanded(e => !e)}>
            {expanded ? 'Collapse' : 'Details'}
          </button>
        </div>
      </div>

      {/* API Key */}
      <div className="mt-4 p-3 bg-hub-bg rounded-lg border border-hub-border">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-gray-500 font-semibold uppercase tracking-wide">API Key</span>
          <div className="flex gap-2">
            <CopyButton text={apiKey} />
            {!isSystem && (
              <button onClick={handleRotate} disabled={rotating} className="btn-ghost text-xs py-1 text-yellow-400">
                {rotating ? 'Rotating...' : '🔄 Rotate'}
              </button>
            )}
          </div>
        </div>
        <code className="text-xs text-hub-accent font-mono break-all">{apiKey}</code>
        {newKey && (
          <div className="mt-2 text-xs text-yellow-400 animate-pulse-dot">⚠️ Save this key — it won't be shown again after refresh</div>
        )}
      </div>

      {expanded && (
        <div className="mt-4 space-y-4 pt-4 border-t border-hub-border">
          {/* Default channels */}
          <div>
            <label className="label">Default Channels (by ID or type)</label>
            <div className="flex gap-2">
              <input
                className="input flex-1"
                placeholder="slack, email, webhook-id, ..."
                value={editChannels.join(', ')}
                onChange={e => setEditChannels(e.target.value.split(',').map(s => s.trim()).filter(Boolean))}
              />
              <button onClick={handleSaveChannels} disabled={saving} className="btn-primary whitespace-nowrap">
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
            <p className="text-xs text-gray-600 mt-1">Channel types: slack, email, sms, push, webhook — or specific channel UUIDs</p>
          </div>

          {/* Quick send test */}
          <QuickSend apiKey={apiKey} addToast={addToast} />

          {!isSystem && (
            <button
              onClick={async () => {
                if (!confirm(`Delete "${app.name}"? This cannot be undone.`)) return;
                try {
                  await api.deleteApp(app.id);
                  onUpdate();
                  addToast('App deleted');
                } catch (e) {
                  addToast(e.message, 'error');
                }
              }}
              className="btn-danger text-xs"
            >
              Delete App
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function QuickSend({ apiKey, addToast }) {
  const [form, setForm] = useState({ title: '', body: '', level: 'info' });
  const [sending, setSending] = useState(false);

  async function handleSend(e) {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch('/api/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Api-Key': apiKey },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      addToast(`Sent! Delivered to ${data.delivered.length} channel(s)`);
      setForm({ title: '', body: '', level: 'info' });
    } catch (e) {
      addToast(e.message, 'error');
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={handleSend} className="p-3 bg-hub-bg rounded-lg border border-hub-border">
      <div className="text-xs text-gray-500 font-semibold uppercase tracking-wide mb-3">Quick Send Test</div>
      <div className="grid grid-cols-2 gap-2 mb-2">
        <input className="input col-span-2" placeholder="Title" value={form.title}
          onChange={e => setForm(f => ({ ...f, title: e.target.value }))} required />
        <input className="input col-span-2" placeholder="Message body" value={form.body}
          onChange={e => setForm(f => ({ ...f, body: e.target.value }))} required />
        <select className="input" value={form.level}
          onChange={e => setForm(f => ({ ...f, level: e.target.value }))}>
          {['info', 'success', 'warning', 'error', 'critical'].map(l => (
            <option key={l} value={l}>{l}</option>
          ))}
        </select>
        <button type="submit" disabled={sending} className="btn-primary justify-center">
          {sending ? 'Sending...' : '🚀 Send'}
        </button>
      </div>
    </form>
  );
}

function NewAppForm({ onSave, onCancel }) {
  const [form, setForm] = useState({ name: '', description: '', default_channels: [] });
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(form);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card border-hub-accent/30 space-y-4 mb-5">
      <div className="text-sm font-semibold text-white">Register New App</div>
      <div>
        <label className="label">App Name</label>
        <input className="input" placeholder="My Webapp" value={form.name}
          onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
      </div>
      <div>
        <label className="label">Description (optional)</label>
        <input className="input" placeholder="What does this app do?" value={form.description}
          onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
      </div>
      <div>
        <label className="label">Default Channels</label>
        <input className="input" placeholder="slack, email, push (channel types or IDs)"
          onChange={e => setForm(f => ({ ...f, default_channels: e.target.value.split(',').map(s => s.trim()).filter(Boolean) }))} />
      </div>
      <div className="flex gap-2">
        <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Creating...' : 'Create App'}</button>
        <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

export default function AppIntegrations({ addToast }) {
  const [apps, setApps] = useState([]);
  const [channels, setChannels] = useState([]);
  const [showForm, setShowForm] = useState(false);

  async function load() {
    const [appsData, channelsData] = await Promise.all([api.getApps(), api.getChannels()]);
    setApps(appsData);
    setChannels(channelsData);
  }

  useEffect(() => { load(); }, []);
  useSocket({ 'apps:updated': load });

  async function handleCreate(data) {
    try {
      await api.createApp(data);
      setShowForm(false);
      load();
      addToast('App registered! Copy the API key.');
    } catch (e) {
      addToast(e.message, 'error');
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <p className="text-sm text-gray-400">Each app gets a unique API key to send notifications through this hub.</p>
        {!showForm && (
          <button className="btn-primary" onClick={() => setShowForm(true)}>+ Register App</button>
        )}
      </div>

      {showForm && (
        <NewAppForm onSave={handleCreate} onCancel={() => setShowForm(false)} />
      )}

      <div className="flex flex-col gap-3">
        {apps.map(app => (
          <AppCard key={app.id} app={app} channels={channels} onUpdate={load} addToast={addToast} />
        ))}
      </div>
    </div>
  );
}
