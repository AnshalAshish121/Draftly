// src/services/gmail.service.js

// Gmail OAuth + Inbox sync (Postgres + multi-user-ready)

const { google } = require('googleapis');

const EmailModel = require('../db/models/emailModel');
const EmailService = require('./email.service');
const UserModel = require('../db/models/userModel');

const {
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  GOOGLE_REDIRECT_URI,
  GOOGLE_GMAIL_SCOPE,
} = process.env;

if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REDIRECT_URI) {
  console.warn(
    'Google OAuth env vars are not fully set. Gmail integration will not work properly.'
  );
}

// ---------- OAuth client helpers ----------

function createOAuthClient() {
  return new google.auth.OAuth2(
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URI
  );
}

// Build Google consent URL (used by /auth/google/url route)
async function getAuthUrl() {
  const oAuth2Client = createOAuthClient();
  const authUrl = oAuth2Client.generateAuthUrl({
    access_type: 'offline', // get refresh token
    prompt: 'consent', // force consent to reliably get refresh token
    scope: [GOOGLE_GMAIL_SCOPE || 'https://www.googleapis.com/auth/gmail.modify'],
  });
  return authUrl;
}

// ---------- OAuth callback & user storage ----------

/**
 * Exchange ?code for tokens, fetch profile, and upsert user in DB.
 *
 * For now this returns the user's primary email and googleId (email),
 * which your session layer can later store in req.user.
 */
async function handleOAuthCallback(code) {
  const oAuth2Client = createOAuthClient();
  const { tokens } = await oAuth2Client.getToken(code);

  // Fetch profile to get user's email (and optionally id)
  oAuth2Client.setCredentials(tokens);
  const gmail = google.gmail({ version: 'v1', auth: oAuth2Client });
  const profile = await gmail.users.getProfile({ userId: 'me' });

  const email = profile.data.emailAddress || null;
  // For simplicity, treat email as the "googleId" for now.
  // Later you can switch to profile.data.id.
  const googleId = email;

  const tokenExpiresAt = tokens.expiry_date
    ? new Date(tokens.expiry_date).toISOString()
    : null;

  // Store or update user row based on google_id (no hardcoded "user_1")
  const user = await UserModel.upsertUserToken({
    id: null, // let DB generate UUID
    email,
    googleId,
    accessToken: tokens.access_token || null,
    refreshToken: tokens.refresh_token || null,
    tokenExpiresAt,
  });

  // You can later set req.user = { id: user.id, googleId: user.googleId, email: user.email }
  return {
    tokens,
    user: {
      id: user.id,
      googleId: user.googleId,
      email: user.email,
    },
  };
}

// ---------- Gmail client from stored tokens ----------

/**
 * Get an authorized Gmail client for a logical user.
 *
 * For single-user MVP, call this with the googleId (email) you got from
 * handleOAuthCallback and stored in your session.
 *
 * Later, in multi-user, req.user.googleId will come from a real auth layer.
 */
async function getGmailClientForUser(googleId) {
  //console.log('getGmailClientForUser googleId =', googleId);
  const user = await UserModel.getUserByGoogleId(googleId);
  //console.log('DB user =', user);

  if (!user || !user.accessToken) {
    throw new Error(
      'No Gmail tokens stored for this user. Please authenticate via /auth/google/url'
    );
  }

  const oAuth2Client = createOAuthClient();
  oAuth2Client.setCredentials({
    access_token: user.accessToken,
    refresh_token: user.refreshToken || undefined,
    expiry_date: user.tokenExpiresAt
      ? new Date(user.tokenExpiresAt).getTime()
      : undefined,
  });

  return {
    gmail: google.gmail({ version: 'v1', auth: oAuth2Client }),
    user,
  };
}

// ---------- Inbox sync ----------

/**
 * Sync a few recent Gmail messages into the emails table.
 *
 * apiUserIdentity: in MVP, pass googleId (email string).
 * For multi-user, this will come from req.user.googleId.
 */
async function syncInboxForUser(googleId) {
  const { gmail, user } = await getGmailClientForUser(googleId);
  const userId = user.id; // UUID from users table

  // 1) List recent inbox messages
  const listRes = await gmail.users.messages.list({
    userId: 'me',
    maxResults: 10, // MVP: latest 10
    labelIds: ['INBOX'], // only inbox
  });

  const messages = listRes.data.messages || [];
  if (messages.length === 0) {
    return { synced: true, count: 0, note: 'No messages found in inbox.' };
  }

  // 2) Fetch full message details for each id
  const emailRows = [];

  for (const msg of messages) {
    const msgRes = await gmail.users.messages.get({
      userId: 'me',
      id: msg.id,
      format: 'full',
    });

    const payload = msgRes.data;
    const headers = payload.payload?.headers || [];
    const fromHeader = headers.find(h => h.name.toLowerCase() === 'from');
    const toHeader = headers.find(h => h.name.toLowerCase() === 'to');
    const subjectHeader = headers.find(h => h.name.toLowerCase() === 'subject');

    const fromEmail = fromHeader ? fromHeader.value : '(unknown sender)';
    const toEmail = toHeader ? toHeader.value : user.email;
    const subject = subjectHeader ? subjectHeader.value : '(no subject)';
    const body = extractPlainTextBody(payload);
    const snippet = payload.snippet || null;

    emailRows.push({
      id: null, // let DB generate UUID
      userId,
      gmailMessageId: payload.id,
      threadId: payload.threadId || null,
      fromEmail,
      toEmail,
      subject,
      snippet,
      body,
      receivedAt: new Date().toISOString(),
    });
  }

  // 3) Upsert into local emails table
  await EmailModel.upsertManyEmails(emailRows);

  return {
    synced: true,
    count: emailRows.length,
  };
}

// ---------- Sending a reply from a draft ----------

/**
 * Send an actual Gmail reply for a draft.
 *
 * Params:
 *  - googleId: logical user identifier (email), from session
 *  - emailId: UUID of the email row in DB (emails.id)
 *  - draftContent: text of the reply
 */
async function sendReplyForDraft({ googleId, emailId, draftContent }) {
  const { gmail, user } = await getGmailClientForUser(googleId);

  // Get the original email details from DB (via service, which uses emailModel)
  const originalEmail = await EmailService.getEmailById(emailId);
  if (!originalEmail) {
    throw new Error('Original email not found for this draft');
  }

  // emailModel should map these fields:
  // fromEmail, toEmail, subject, threadId, gmailMessageId, etc.
  const to = originalEmail.fromEmail || originalEmail.from || user.email;
  const subject = originalEmail.subject?.startsWith('Re:')
    ? originalEmail.subject
    : `Re: ${originalEmail.subject || ''}`.trim();

  const threadId = originalEmail.threadId || undefined;

  // Optionally, if you later store message-id headers, you can add In-Reply-To/References.

  // Build raw MIME message
  let rawMessage =
    `To: ${to}\r\n` +
    `Subject: ${subject}\r\n` +
    `Content-Type: text/plain; charset="UTF-8"\r\n` +
    `Content-Transfer-Encoding: 7bit\r\n\r\n` +
    `${draftContent}\r\n`;

  const encodedMessage = Buffer.from(rawMessage)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const sendRes = await gmail.users.messages.send({
    userId: 'me',
    requestBody: {
      raw: encodedMessage,
      threadId, // helps keep it in same thread
    },
  });

  return {
    success: true,
    messageId: sendRes.data.id,
    threadId: sendRes.data.threadId,
  };
}

// ---------- Helper: extract plain text body ----------

function extractPlainTextBody(message) {
  if (!message.payload) return '';

  // Case 1: top-level payload is text/plain
  if (
    message.payload.mimeType === 'text/plain' &&
    message.payload.body &&
    message.payload.body.data
  ) {
    return decodeGmailBody(message.payload.body.data);
  }

  // Case 2: search parts for text/plain
  const parts = message.payload.parts || [];
  for (const part of parts) {
    if (part.mimeType === 'text/plain' && part.body && part.body.data) {
      return decodeGmailBody(part.body.data);
    }
  }

  // Fallback
  return '';
}

// Gmail API returns body as base64url; convert to UTF‑8 string
function decodeGmailBody(data) {
  const buff = Buffer.from(
    data.replace(/-/g, '+').replace(/_/g, '/'),
    'base64'
  );
  return buff.toString('utf-8');
}

// ---------- Exports ----------

module.exports = {
  getAuthUrl,
  handleOAuthCallback,
  syncInboxForUser,
  sendReplyForDraft,
};
