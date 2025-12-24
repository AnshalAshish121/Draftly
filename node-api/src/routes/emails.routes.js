const express = require('express');
const router = express.Router();
const emailService = require('../services/email.service');
const gmailService = require('../services/gmail.service');;

router.use((req, res, next) => {
  if (!req.user || !req.user.googleId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  next();
});

// src/routes/emails.routes.js (handler for GET /emails)
router.get('/', async (req, res, next) => {
  try {
    const emails = await emailService.listEmailsForCurrentUser(
      req.user.googleId
    );
    res.json(emails);
  } catch (err) {
    next(err);
  }
});


// GET /emails/sync  -> test Gmail connection (no real sync yet)
router.get('/sync', async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await gmailService.syncInboxForUser(req.user.googleId);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Failed to sync Gmail inbox' });
  }
});

module.exports = router;
