const express = require('express');
const cors = require('cors');
require('dotenv').config();
const path = require('path');
const session = require('express-session');

const authRoutes = require('./routes/auth.routes');
const emailRoutes = require('./routes/emails.routes');
const draftRoutes = require('./routes/drafts.routes');
const attachUserSession = require('./middleware/session');
const EmailModel = require('./db/models/emailModel');

const app = express();
const PORT = process.env.PORT || 3000;

// Static files
app.use(express.static(path.join(__dirname, 'public')));

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

// Session configuration (in-memory store for MVP; fine for dev/demo)
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'draftly-dev-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      // secure: true, // enable when using HTTPS
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    },
  })
);

// Seed example emails if needed
EmailModel.seedIfEmpty();

// Attach user from session to req.user
app.use(attachUserSession);

// Landing page – connect with Google
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'connect.html'));
});

// Main app UI after login
app.get('/app', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'draftly-node-api' });
});

app.use('/auth', authRoutes);
app.use('/emails', emailRoutes);
app.use('/drafts', draftRoutes);

app.listen(PORT, () => {
  console.log(`Draftly Node API listening on port ${PORT}`);
});
