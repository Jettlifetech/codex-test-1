import { useState, useEffect } from 'react';
import { api } from '../api';
import { useSocket } from '../hooks/useSocket';

const CHANNEL_TYPES = {
  slack: {
    label: 'Slack',
    icon: '💬',
    color: 'from-green-500/20 to-green-600/10',
    border: 'border-green-500/30',
    fields: [
      { key: 'webhookUrl', label: 'Incoming Webhook URL', type: 'url', placeholder: 'https://hooks.slack.com/services/...' },
    ],
  },
  email: {
    label: 'Email (SMTP)',
    icon: '📧',
    color: 'from-blue-500/20 to-blue-600/10',
    border: 'border-blue-500/30',
    fields: [
      { key: 'host', label: 'SMTP Host', placeholder: 'smtp.gmail.com' },
      { key: 'port', label: 'Port', type: 'number', placeholder: '587' },
      { key: 'user', label: 'Username / Email', placeholder: 'you@example.com' },
      { key: 'pass', label: 'Password / App Password', type: 'password', placeholder: '••••••••' },
      { key: 'from', label: 'From Address', placeholder: 'notifications@example.com' },
      { key: 'to', label: 'Recipient Email(s)', placeholder: 'admin@example.com' },
    ],
  },
  sms: {
    label: 'SMS (Twilio)',
    icon: '📱',
    color: 'from-red-500/20 to-red-600/10',
    border: 'border-red-500/30',
    fields: [
      { key: 'accountSid', label: 'Twilio Account SID', placeholder: 'ACxxxxxxxx' },
      { key: 'authToken', label: 'Auth Token', type: 'password', placeholder: '••••••••' },
      { key: 'from', label: 'From Phone', placeholder: '+15551234567' },
      { key: 'to', label: 'To Phone', placeholder: '+15559876543' },
    ],
  },
  push: {
    label: 'Web Push',
    icon: '🌐',
    color: 'from-purple-500/20 to-purple-600/10',
    border: 'border-purple-500/30',
    fields: [
      { key: 'subject', label: 'VAPID Subject (mailto: or https:)', placeholder: 'mailto:admin@example.com' },
    ],
  },
  webhook: {
    label: 'Webhook',
    icon: '🔗',
    color: 'from-orange-500/20 to-orange-600/10',
    border: 'border-orange-500/30',
    fields: [
      { key: 'url', label: 'Endpoint URL', type: 'url', placeholder: 'https://your-app.com/hooks/notify' },
      { key: 'secret', label: 'Signing Secret (optional)', placeholder: 'used for X-Hub-Signature header' },
      { key: 'method', label: 'HTTP Method', placeholder: 'POST' },
    ],
  },
};

function ChannelForm({ initial, onSave, onCancel }) {
  const [type, setType] = useState(initial?.type || 'slack');
  const [name, setName] = useState(initial?.name || '');
  const [config, setConfig] = useState(initial?.config || {});
  const [saving, setSaving] = useState(false);

  const fields = CHANNEL_TYPES[type]?.fields || [];

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({ type, name, config });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card border-hub-accent/30 space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Channel Type</label>
          <select
            className="input"
            value={type}
            onChange={e => { setType(e.target.value); setConfig({}); }}
            disabled={!!initial}
          >
            {Object.entries(CHANNEL_TYPES).map(([k, v]) => (
              <option key={k} value={k}>{v.icon} {v.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Display Name</label>
          <input className="input" value={name} onChange={e => setName(e.target.value)}
            placeholder="e.g. Team Alerts Slack" required />
        </div>
      </div>

      {fields.map(f => (
        <div key={f.key}>
          <label className="label">{f.label}</label>
          <input
            className="input"
            type={f.type || 'text'}
            placeholder={f.placeholder}
            value={config[f.key] || ''}
            onChange={e => setConfig(c => ({ ...c, [f.key]: e.target.value }))}
          />
        </div>
      ))}

      <div className="flex gap-2 pt-2">
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? 'Saving...' : initial ? 'Update Channel' : 'Add Channel'}
        </button>
        <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

export default function ChannelSettings({ addToast }) {
  const [channels, setChannels] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [testing, setTesting] = useState(null);

  async function load() {
    const data = await api.getChannels();
    setChannels(data);
  }

  useEffect(() => { load(); }, []);
  useSocket({ 'channel:updated': load });

  async function handleSave(data) {
    try {
      if (editing) {
        await api.updateChannel(editing.id, data);
        addToast('Channel updated');
      } else {
        await api.createChannel(data);
        addToast('Channel added');
      }
      setShowForm(false);
      setEditing(null);
      load();
    } catch (e) {
      addToast(e.message, 'error');
    }
  }

  async function handleToggle(ch) {
    await api.updateChannel(ch.id, { enabled: !ch.enabled });
    load();
  }

  async function handleDelete(id) {
    if (!confirm('Delete this channel?')) return;
    await api.deleteChannel(id);
    addToast('Channel deleted');
    load();
  }

  async function handleTest(id) {
    setTesting(id);
    try {
      const result = await api.testChannel(id);
      addToast(result.message || 'Test sent!');
    } catch (e) {
      addToast(e.message, 'error');
    } finally {
      setTesting(null);
    }
  }

  return (
    <div>
      {/* Available integrations */}
      {!showForm && !editing && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-6">
          {Object.entries(CHANNEL_TYPES).map(([key, ct]) => {
            const count = channels.filter(c => c.type === key).length;
            return (
              <div key={key} className={`card bg-gradient-to-br ${ct.color} border ${ct.border} text-center`}>
                <div className="text-2xl mb-1">{ct.icon}</div>
                <div className="text-xs font-semibold text-white">{ct.label}</div>
                <div className="text-xs text-gray-400 mt-1">{count} configured</div>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between mb-4">
        <div className="text-sm text-gray-400">{channels.length} channel{channels.length !== 1 ? 's' : ''} configured</div>
        {!showForm && !editing && (
          <button className="btn-primary" onClick={() => setShowForm(true)}>+ Add Channel</button>
        )}
      </div>

      {(showForm || editing) && (
        <div className="mb-5">
          <ChannelForm
            initial={editing}
            onSave={handleSave}
            onCancel={() => { setShowForm(false); setEditing(null); }}
          />
        </div>
      )}

      {channels.length === 0 && !showForm ? (
        <div className="card text-center py-16">
          <div className="text-4xl mb-3">📡</div>
          <div className="text-gray-400 font-medium">No channels configured yet</div>
          <div className="text-gray-600 text-sm mt-1">Add a channel to start routing notifications</div>
          <button className="btn-primary mt-4" onClick={() => setShowForm(true)}>Add First Channel</button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {channels.map(ch => {
            const ct = CHANNEL_TYPES[ch.type];
            return (
              <div key={ch.id} className={`card flex items-center gap-4 ${!ch.enabled ? 'opacity-50' : ''}`}>
                <div className="text-2xl">{ct?.icon || '📡'}</div>
                <div className="flex-1">
                  <div className="font-semibold text-white">{ch.name}</div>
                  <div className="text-xs text-gray-500 capitalize">{ct?.label || ch.type}</div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    className="btn-ghost text-xs"
                    onClick={() => handleTest(ch.id)}
                    disabled={testing === ch.id}
                  >
                    {testing === ch.id ? 'Testing...' : 'Test'}
                  </button>
                  <button className="btn-ghost text-xs" onClick={() => setEditing(ch)}>Edit</button>
                  <button
                    onClick={() => handleToggle(ch)}
                    className={`relative w-10 h-5 rounded-full transition-colors ${ch.enabled ? 'bg-hub-accent' : 'bg-hub-border'}`}
                  >
                    <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform ${ch.enabled ? 'translate-x-5' : ''}`}></span>
                  </button>
                  <button className="btn-danger text-xs" onClick={() => handleDelete(ch.id)}>Delete</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
