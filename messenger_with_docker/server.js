
require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const fs = require('fs');
const cors = require('cors');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_this';
const DB_FILE = process.env.DATABASE_FILE || './data/chat.db';

// ensure data folder exists
const dataDir = path.dirname(DB_FILE);
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new sqlite3.Database(DB_FILE);

// create tables if not exists
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    password TEXT,
    created_at INTEGER DEFAULT (strftime('%s','now'))
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    from_user INTEGER,
    to_user INTEGER,
    content TEXT,
    created_at INTEGER DEFAULT (strftime('%s','now')),
    FOREIGN KEY(from_user) REFERENCES users(id),
    FOREIGN KEY(to_user) REFERENCES users(id)
  )`);
});

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// helpers
function generateToken(user) {
  return jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
}

function authenticateToken(req, res, next) {
  const auth = req.headers['authorization'];
  if (!auth) return res.status(401).json({ error: 'Missing token' });
  const token = auth.split(' ')[1];
  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid token' });
    req.user = user;
    next();
  });
}

// API routes
app.post('/api/register', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username and password required' });
  const hashed = bcrypt.hashSync(password, 10);
  const stmt = db.prepare('INSERT INTO users (username, password) VALUES (?, ?)');
  stmt.run(username, hashed, function(err) {
    if (err) {
      return res.status(400).json({ error: 'Username already exists' });
    }
    const user = { id: this.lastID, username };
    const token = generateToken(user);
    res.json({ user, token });
  });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username and password required' });
  db.get('SELECT id, username, password FROM users WHERE username = ?', [username], (err, row) => {
    if (err || !row) return res.status(400).json({ error: 'Invalid credentials' });
    if (!bcrypt.compareSync(password, row.password)) return res.status(400).json({ error: 'Invalid credentials' });
    const user = { id: row.id, username: row.username };
    const token = generateToken(user);
    res.json({ user, token });
  });
});

app.get('/api/users', authenticateToken, (req, res) => {
  db.all('SELECT id, username FROM users WHERE id != ?', [req.user.id], (err, rows) => {
    if (err) return res.status(500).json({ error: 'DB error' });
    res.json({ users: rows });
  });
});

app.get('/api/messages/:otherId', authenticateToken, (req, res) => {
  const otherId = parseInt(req.params.otherId);
  const userId = req.user.id;
  db.all(
    'SELECT id, from_user, to_user, content, created_at FROM messages WHERE (from_user = ? AND to_user = ?) OR (from_user = ? AND to_user = ?) ORDER BY created_at ASC',
    [userId, otherId, otherId, userId],
    (err, rows) => {
      if (err) return res.status(500).json({ error: 'DB error' });
      res.json({ messages: rows });
    }
  );
});

// Socket.IO auth middleware
io.use((socket, next) => {
  const token = socket.handshake.auth && socket.handshake.auth.token;
  if (!token) return next(new Error('Authentication error'));
  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) return next(new Error('Authentication error'));
    socket.user = decoded;
    next();
  });
});

const onlineSocketsByUser = new Map(); // userId => socket.id(s)

io.on('connection', (socket) => {
  const user = socket.user;
  console.log('user connected', user.username, user.id);
  // store socket id
  if (!onlineSocketsByUser.has(user.id)) onlineSocketsByUser.set(user.id, new Set());
  onlineSocketsByUser.get(user.id).add(socket.id);

  socket.emit('connected', { user });

  socket.on('private_message', (payload) => {
    // payload: { to, content }
    const from = user.id;
    const to = payload.to;
    const content = payload.content;
    // store message
    db.run('INSERT INTO messages (from_user, to_user, content) VALUES (?, ?, ?)', [from, to, content], function(err) {
      if (err) {
        socket.emit('error_message', { error: 'Could not save message' });
        return;
      }
      const msg = { id: this.lastID, from_user: from, to_user: to, content, created_at: Math.floor(Date.now()/1000) };
      // emit to sender
      socket.emit('private_message', msg);
      // emit to recipient sockets if online
      const sockets = onlineSocketsByUser.get(to);
      if (sockets) {
        for (const sid of sockets) {
          io.to(sid).emit('private_message', msg);
        }
      }
    });
  });

  socket.on('disconnect', () => {
    const set = onlineSocketsByUser.get(user.id);
    if (set) {
      set.delete(socket.id);
      if (set.size === 0) onlineSocketsByUser.delete(user.id);
    }
    console.log('user disconnected', user.username);
  });
});

// fallback - serve index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

server.listen(PORT, () => {
  console.log('Server listening on port', PORT);
  console.log('DB file:', DB_FILE);
});
