// src/routes/auth.routes.js
const express = require('express');
const router = express.Router();
const gmailService = require('../services/gmail.service');

router.get('/google/url', async (req, res, next) => {
  try {
    const url = await gmailService.getAuthUrl();
    res.json({ url });
  } catch (err) {
    next(err);
  }
});

router.get('/google/callback', async (req, res, next) => {
  try {
    const { code } = req.query;
    const result = await gmailService.handleOAuthCallback(code);
    const { user } = result; // { id, googleId, email }

    // Save minimal user info in session
    req.session.user = {
      id: user.id,
      googleId: user.googleId,
      email: user.email,
    };

    // Redirect to main app UI
    res.redirect('/');
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.json({ success: true });
  });
});

module.exports = router;
