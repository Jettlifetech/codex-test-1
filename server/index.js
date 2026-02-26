require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server: SocketServer } = require('socket.io');
const cors = require('cors');
const path = require('path');

const app = express();
const server = http.createServer(app);

const io = new SocketServer(server, {
  cors: { origin: '*' },
});

// Attach io to every request
app.use((req, _res, next) => { req.io = io; next(); });

app.use(cors());
app.use(express.json());

// Routes
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/channels', require('./routes/channels'));
app.use('/api/apps', require('./routes/apps'));

// Health check
app.get('/api/health', (_req, res) => res.json({ status: 'ok', ts: Date.now() }));

// Serve frontend in production
const clientBuild = path.join(__dirname, '..', 'client', 'dist');
const fs = require('fs');
if (fs.existsSync(clientBuild)) {
  app.use(express.static(clientBuild));
  app.get('*', (_req, res) => res.sendFile(path.join(clientBuild, 'index.html')));
}

// Socket.io
io.on('connection', (socket) => {
  console.log('[WS] Client connected:', socket.id);
  socket.on('disconnect', () => console.log('[WS] Client disconnected:', socket.id));
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`\n🔔 Notification Hub server running on http://localhost:${PORT}`);
  console.log(`   API: http://localhost:${PORT}/api`);
  console.log(`   POST /api/notify  — send a notification`);
  console.log(`   GET  /api/health  — health check\n`);
});
