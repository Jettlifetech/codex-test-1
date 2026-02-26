import { useState, useEffect } from 'react';
import { api } from '../api';

function CopyBlock({ code, language = 'bash' }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="relative group">
      <pre className="bg-hub-bg border border-hub-border rounded-lg p-4 text-xs font-mono text-green-300 overflow-x-auto whitespace-pre">
        {code}
      </pre>
      <button
        onClick={copy}
        className="absolute top-2 right-2 btn-ghost text-xs py-1 opacity-0 group-hover:opacity-100 transition-opacity"
      >
        {copied ? '✅' : '📋'}
      </button>
    </div>
  );
}

function Section({ title, icon, children }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="card mb-4">
      <button className="w-full flex items-center gap-3 text-left" onClick={() => setOpen(o => !o)}>
        <span className="text-xl">{icon}</span>
        <span className="font-semibold text-white flex-1">{title}</span>
        <span className="text-gray-500 text-sm">{open ? '▲' : '▼'}</span>
      </button>
      {open && <div className="mt-4 space-y-3">{children}</div>}
    </div>
  );
}

export default function IntegrationGuide() {
  const [apps, setApps] = useState([]);
  const [selectedApp, setSelectedApp] = useState('YOUR_API_KEY');
  const host = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3001';

  useEffect(() => {
    api.getApps().then(a => setApps(a)).catch(() => {});
  }, []);

  const apiKey = apps.find(a => a.api_key === selectedApp)?.api_key || selectedApp;

  return (
    <div className="max-w-3xl">
      {/* App selector */}
      {apps.length > 0 && (
        <div className="card mb-5 flex items-center gap-4">
          <span className="text-sm text-gray-400 whitespace-nowrap">Show examples for:</span>
          <select
            className="input"
            onChange={e => setSelectedApp(e.target.value)}
            value={selectedApp}
          >
            <option value="YOUR_API_KEY">← select an app</option>
            {apps.map(a => <option key={a.id} value={a.api_key}>{a.name}</option>)}
          </select>
        </div>
      )}

      <Section title="How It Works" icon="⚡">
        <p className="text-sm text-gray-400 leading-relaxed">
          Notification Hub is a <strong className="text-white">central relay</strong>. Your apps send one POST request here,
          and the hub routes it to all your configured channels (Slack, Email, SMS, Push, Webhooks) automatically.
        </p>
        <div className="grid grid-cols-3 gap-3 text-center text-xs">
          <div className="p-3 rounded-lg bg-hub-bg border border-hub-border">
            <div className="text-xl mb-1">🔗</div>
            <div className="font-semibold text-white">1. Register App</div>
            <div className="text-gray-500 mt-1">Get an API key from Connected Apps</div>
          </div>
          <div className="p-3 rounded-lg bg-hub-bg border border-hub-border">
            <div className="text-xl mb-1">📡</div>
            <div className="font-semibold text-white">2. Configure Channels</div>
            <div className="text-gray-500 mt-1">Add Slack, Email, SMS etc.</div>
          </div>
          <div className="p-3 rounded-lg bg-hub-bg border border-hub-border">
            <div className="text-xl mb-1">🚀</div>
            <div className="font-semibold text-white">3. Send & Route</div>
            <div className="text-gray-500 mt-1">POST once, deliver everywhere</div>
          </div>
        </div>
      </Section>

      <Section title="REST API — Send a Notification" icon="🔌">
        <p className="text-sm text-gray-400">
          POST to <code className="text-hub-accent bg-hub-bg px-1.5 py-0.5 rounded">/api/notify</code> with your API key.
        </p>

        <div>
          <div className="text-xs text-gray-500 mb-1">cURL</div>
          <CopyBlock code={`curl -X POST ${host}/api/notify \\
  -H "X-Api-Key: ${apiKey}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "title": "Deployment Complete",
    "body": "v2.3.1 deployed to production successfully.",
    "level": "success",
    "tags": ["deploy", "production"],
    "metadata": {
      "version": "2.3.1",
      "duration": "2m 14s"
    }
  }'`} />
        </div>

        <div>
          <div className="text-xs text-gray-500 mb-1">Response</div>
          <CopyBlock code={`{
  "id": "uuid-of-notification",
  "delivered": ["channel-id-1"],
  "failed": [],
  "targeted": ["channel-id-1"],
  "status": "delivered"
}`} />
        </div>
      </Section>

      <Section title="JavaScript / Node.js" icon="🟨">
        <div>
          <div className="text-xs text-gray-500 mb-1">Minimal one-liner helper</div>
          <CopyBlock code={`// notifyhub.js — drop this into any project
const notify = (title, body, opts = {}) =>
  fetch('${host}/api/notify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Api-Key': '${apiKey}',
    },
    body: JSON.stringify({ title, body, level: 'info', ...opts }),
  }).then(r => r.json());

// Usage:
await notify('User Signed Up', 'alice@example.com registered', {
  level: 'success',
  tags: ['user', 'signup'],
  metadata: { plan: 'pro' },
});`} />
        </div>

        <div>
          <div className="text-xs text-gray-500 mb-1">TypeScript class wrapper</div>
          <CopyBlock code={`class NotifyHub {
  constructor(
    private apiKey: string,
    private baseUrl = '${host}'
  ) {}

  async send(title: string, body: string, opts: {
    level?: 'info' | 'success' | 'warning' | 'error' | 'critical';
    tags?: string[];
    channels?: string[];
    metadata?: Record<string, unknown>;
  } = {}) {
    const res = await fetch(\`\${this.baseUrl}/api/notify\`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Api-Key': this.apiKey,
      },
      body: JSON.stringify({ title, body, level: 'info', ...opts }),
    });
    return res.json();
  }
}

// Usage:
const hub = new NotifyHub('${apiKey}');
await hub.send('Payment Failed', 'Order #1234 payment declined', {
  level: 'error',
  tags: ['payment', 'billing'],
  metadata: { orderId: '1234', amount: '$49.99' },
});`} />
        </div>
      </Section>

      <Section title="Python" icon="🐍">
        <CopyBlock code={`import requests

HUB_URL = "${host}/api/notify"
API_KEY = "${apiKey}"

def notify(title, body, level="info", tags=None, metadata=None, channels=None):
    payload = {
        "title": title,
        "body": body,
        "level": level,
        "tags": tags or [],
        "metadata": metadata or {},
    }
    if channels:
        payload["channels"] = channels

    r = requests.post(
        HUB_URL,
        json=payload,
        headers={"X-Api-Key": API_KEY},
        timeout=10,
    )
    r.raise_for_status()
    return r.json()

# Usage:
notify(
    "Database Backup Complete",
    "Nightly backup finished in 3m 22s",
    level="success",
    tags=["database", "backup"],
    metadata={"size_mb": 1024, "duration": "3m 22s"},
)`} />
      </Section>

      <Section title="GitHub Actions" icon="🤖">
        <CopyBlock code={`# .github/workflows/notify.yml
- name: Notify Hub on deployment
  run: |
    curl -s -X POST ${host}/api/notify \\
      -H "X-Api-Key: \${{ secrets.NOTIFY_HUB_KEY }}" \\
      -H "Content-Type: application/json" \\
      -d "{
        \\"title\\": \\"Deploy: \${{ github.repository }}\\",
        \\"body\\": \\"Deployed \${{ github.sha }} to production\\",
        \\"level\\": \\"success\\",
        \\"tags\\": [\\"github\\", \\"deploy\\"],
        \\"metadata\\": {
          \\"repo\\": \\"\${{ github.repository }}\\",
          \\"actor\\": \\"\${{ github.actor }}\\",
          \\"ref\\": \\"\${{ github.ref }}\\"
        }
      }"`} />
      </Section>

      <Section title="Notification Levels & Routing" icon="🗺️">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          {[
            { level: 'info', desc: 'Informational updates', color: 'text-blue-400' },
            { level: 'success', desc: 'Completed actions', color: 'text-green-400' },
            { level: 'warning', desc: 'Non-critical issues', color: 'text-yellow-400' },
            { level: 'error', desc: 'Application errors', color: 'text-red-400' },
            { level: 'critical', desc: 'Urgent / system failures', color: 'text-purple-400' },
          ].map(({ level, desc, color }) => (
            <div key={level} className="flex items-center gap-3 p-2 rounded bg-hub-bg">
              <span className={`font-mono font-bold ${color} w-16`}>{level}</span>
              <span className="text-gray-400">{desc}</span>
            </div>
          ))}
        </div>

        <div className="text-sm text-gray-400 mt-2">
          <strong className="text-white">Target specific channels</strong> per notification by passing channel IDs or type names:
        </div>
        <CopyBlock code={`{
  "title": "CRITICAL: DB is down",
  "body": "Primary database unreachable",
  "level": "critical",
  "channels": ["slack", "sms"],     // override default channels
  "tags": ["database", "outage"]
}`} />
      </Section>

      <Section title="Webhook Signature Verification" icon="🔐">
        <p className="text-sm text-gray-400">When using outbound Webhook channels with a signing secret, verify the signature:</p>
        <CopyBlock code={`// Node.js — verify incoming webhook from hub
const crypto = require('crypto');

function verifyHubSignature(secret, body, signature) {
  const expected = 'sha256=' + crypto
    .createHmac('sha256', secret)
    .update(typeof body === 'string' ? body : JSON.stringify(body))
    .digest('hex');
  return crypto.timingSafeEqual(
    Buffer.from(expected),
    Buffer.from(signature)
  );
}

// Express middleware:
app.post('/hooks/notify', (req, res) => {
  const sig = req.headers['x-hub-signature'];
  if (!verifyHubSignature('your-webhook-secret', req.body, sig)) {
    return res.status(401).send('Invalid signature');
  }
  // Handle notification...
  const { title, body, level, tags, metadata } = req.body;
  console.log('Received:', title, level);
  res.sendStatus(200);
});`} />
      </Section>
    </div>
  );
}
