// src/routes/drafts.routes.js

const express = require('express');
const router = express.Router();

const draftService = require('../services/draft.service');

router.use((req, res, next) => {
  if (!req.user || !req.user.googleId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  next();
});


// GET /drafts?status=created|sent|send_failed
router.get('/', async (req, res) => {
  try {
    const googleId = req.user.googleId; // from session middleware
    const user = req.user;

    // Resolve userId via draft service helpers:
    // here we only pass googleId; draftService will resolve UUID.
    const { status } = req.query; // optional

    // For listing, we need the DB userId, so use UserModel via service:
    // to keep things simple, call a small helper here:
    const UserModel = require('../db/models/userModel');
    const dbUser = await UserModel.getUserByGoogleId(googleId);
    if (!dbUser) {
      return res.json({ drafts: [] });
    }

    const drafts = await draftService.listDrafts(dbUser.id, status);
    res.json({ drafts });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to list drafts' });
  }
});

// GET /drafts/:id -> single draft
router.get('/:id', async (req, res) => {
  try {
    const googleId = req.user.googleId;
    const { id } = req.params;

    const UserModel = require('../db/models/userModel');
    const dbUser = await UserModel.getUserByGoogleId(googleId);
    if (!dbUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    const draft = await draftService.getDraftById(dbUser.id, id);
    res.json({ draft });
  } catch (err) {
    console.error(err);
    res.status(404).json({ error: err.message || 'Draft not found' });
  }
});

// POST /drafts -> create draft for current user
router.post('/', async (req, res) => {
  try {
    const googleId = req.user.googleId;
    const { emailId, tone } = req.body;

    const draft = await draftService.createDraft(googleId, emailId, tone);
    res.status(201).json({ draft });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create draft' });
  }
});

// POST /drafts/:id/approve -> approve draft for current user
router.post('/:id/approve', async (req, res) => {
  try {
    const googleId = req.user.googleId;
    const { id } = req.params;

    const result = await draftService.approveDraft(googleId, id);
    res.json({ success: true, draft: result });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to approve draft' });
  }
});
router.delete('/:id', async (req, res) => {
  try {
    if (!req.user || !req.user.googleId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const googleId = req.user.googleId;
    const { id } = req.params;

    const deleted = await draftService.deleteDraft(googleId, id);
    res.json({ success: true, draft: deleted });
  } catch (err) {
    console.error(err);
    res
      .status(404)
      .json({ error: err.message || 'Failed to delete draft' });
  }
});


module.exports = router;


