// src/services/draft.service.js

const llmClient = require('./llmClient.service');
const emailService = require('./email.service');
const DraftModel = require('../db/models/draftModel');
const gmailService = require('./gmail.service');
const UserModel = require('../db/models/userModel');

/**
 * Load a draft for a user (userId is DB UUID).
 */
async function getDraftById(userId, draftId) {
  const draft = await DraftModel.getDraftById(userId, draftId);
  if (!draft) {
    throw new Error('Draft not found for this user');
  }
  return draft;
}

/**
 * List drafts for a user, optionally filtered by status.
 */
async function listDrafts(userId, status) {
  if (status) {
    return await DraftModel.getDraftsByUserAndStatus(userId, status);
  }
  return await DraftModel.getDraftsByUser(userId);
}

/**
 * Create a draft:
 *  - googleId: logical user identifier (email)
 *  - emailId: UUID from emails.id
 */
async function createDraft(googleId, emailId, tone = 'formal') {
  // 1) Resolve DB user from googleId
  const user = await UserModel.getUserByGoogleId(googleId);
  if (!user) {
    throw new Error('User not found');
  }
  const userId = user.id; // UUID

  // 2) Load email by internal UUID
  const email = await emailService.getEmailById(emailId);
  if (!email) {
    throw new Error('Email not found');
  }

  // 3) Generate draft text with LLM
  const draftText = await llmClient.generateDraft({
    emailId,
    subject: email.subject,
    body: email.body,
    tone,
  });

  // 4) Insert draft in DB
  const draft = await DraftModel.insertDraft({
    userId,
    emailId,
    tone,
    content: draftText,
    status: 'created',
  });

  return draft;
}

/**
 * Approve and send a draft.
 *
 * googleId: logical user (email) → used for Gmail client
 * draftId:  UUID of the draft
 */
async function approveDraft(googleId, draftId) {
  // 1) Resolve DB user
  const user = await UserModel.getUserByGoogleId(googleId);
  if (!user) {
    throw new Error('User not found');
  }
  const userId = user.id;

  // 2) Get the draft
  const draft = await DraftModel.getDraftById(userId, draftId);
  if (!draft) {
    throw new Error('Draft not found for this user');
  }

  // 3) Send reply via Gmail
  const sendResult = await gmailService.sendReplyForDraft({
    googleId,
    emailId: draft.emailId,
    draftContent: draft.content,
  });

  // 4) Update status based on sendResult
  const newStatus = sendResult.success ? 'sent' : 'send_failed';
  const updated = await DraftModel.updateDraftStatus(userId, draftId, newStatus);

  if (!updated) {
    throw new Error('Failed to update draft status after send');
  }

  return {
    ...updated,
    sendResult,
  };
}

async function deleteDraft(googleId, draftId) {
  const user = await UserModel.getUserByGoogleId(googleId);
  if (!user) {
    throw new Error('User not found');
  }
  const userId = user.id;

  const deleted = await DraftModel.deleteDraft(userId, draftId);
  if (!deleted) {
    throw new Error('Draft not found for this user');
  }
  return deleted;
}

module.exports = {
  listDrafts,
  createDraft,
  approveDraft,
  getDraftById,
  deleteDraft
};

