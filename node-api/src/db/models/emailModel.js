// src/db/models/emailModel.js

const { query } = require('../postgress');

/**
 * Optional seeding for local dev.
 * Creates a demo user + two emails if none exist.
 */
async function seedIfEmpty() {
  const countRes = await query('SELECT COUNT(*)::int AS count FROM emails', []);
  const count = countRes.rows[0]?.count || 0;
  if (count > 0) return;

  // For seeding we also need a user; create or get one demo user.
  const userRes = await query(
    `
    INSERT INTO users (email, google_id, access_token, refresh_token, token_expires_at)
    VALUES ('demo@example.com', 'demo_google_id', 'demo_access', 'demo_refresh', NOW() + INTERVAL '1 hour')
    ON CONFLICT (google_id) DO UPDATE SET
      email = EXCLUDED.email
    RETURNING id
    `,
    []
  );
  const userId = userRes.rows[0].id;

  const emails = [
    {
      gmailMessageId: 'gmail_msg_1',
      threadId: 'thread_1',
      fromEmail: 'alice@example.com',
      toEmail: 'demo@example.com',
      subject: 'Meeting tomorrow',
      snippet: 'Hi, can we confirm our meeting...',
      body: 'Hi, can we confirm our meeting for tomorrow at 10 AM?',
      receivedAt: new Date().toISOString(),
    },
    {
      gmailMessageId: 'gmail_msg_2',
      threadId: 'thread_2',
      fromEmail: 'bob@example.com',
      toEmail: 'demo@example.com',
      subject: 'Status update',
      snippet: 'Please share the current status...',
      body: 'Please share the current status of the Draftly project.',
      receivedAt: new Date().toISOString(),
    },
  ];

  const text = `
    INSERT INTO emails (
      user_id,
      gmail_message_id,
      thread_id,
      from_email,
      to_email,
      subject,
      snippet,
      body,
      received_at
    )
    VALUES ($1::uuid, $2, $3, $4, $5, $6, $7, $8, $9)
    ON CONFLICT (user_id, gmail_message_id) DO NOTHING
  `;

  for (const e of emails) {
    await query(text, [
      userId,
      e.gmailMessageId,
      e.threadId,
      e.fromEmail,
      e.toEmail,
      e.subject,
      e.snippet,
      e.body,
      e.receivedAt,
    ]);
  }
}

/**
 * Get all emails for a user.
 */
async function getEmailsByUser(userId) {
  const result = await query(
    `
    SELECT
      id,
      user_id AS "userId",
      gmail_message_id AS "gmailMessageId",
      thread_id AS "threadId",
      from_email AS "fromEmail",
      to_email AS "toEmail",
      subject,
      snippet,
      body,
      received_at AS "receivedAt",
      created_at AS "createdAt",
      updated_at AS "updatedAt"
    FROM emails
    WHERE user_id = $1::uuid
    ORDER BY received_at DESC
    `,
    [userId]
  );

  return result.rows;
}

/**
 * Get single email by its internal UUID id.
 */
async function getEmailById(emailId) {
  const result = await query(
    `
    SELECT
      id,
      user_id AS "userId",
      gmail_message_id AS "gmailMessageId",
      thread_id AS "threadId",
      from_email AS "fromEmail",
      to_email AS "toEmail",
      subject,
      snippet,
      body,
      received_at AS "receivedAt",
      created_at AS "createdAt",
      updated_at AS "updatedAt"
    FROM emails
    WHERE id = $1::uuid
    `,
    [emailId]
  );

  return result.rows[0] || null;
}

/**
 * Upsert one email row by (user_id, gmail_message_id).
 * Gmail sync code should call this with real values.
 */
async function upsertEmail({
  id,                // optional UUID (let DB default if null)
  userId,
  gmailMessageId,
  threadId,
  fromEmail,
  toEmail,
  subject,
  snippet,
  body,
  receivedAt,
}) {
  const result = await query(
    `
    INSERT INTO emails (
      id,
      user_id,
      gmail_message_id,
      thread_id,
      from_email,
      to_email,
      subject,
      snippet,
      body,
      received_at
    )
    VALUES (
      COALESCE($1::uuid, gen_random_uuid()),
      $2::uuid,
      $3,
      $4,
      $5,
      $6,
      $7,
      $8,
      $9,
      $10
    )
    ON CONFLICT (user_id, gmail_message_id) DO UPDATE SET
      thread_id = EXCLUDED.thread_id,
      from_email = EXCLUDED.from_email,
      to_email = EXCLUDED.to_email,
      subject = EXCLUDED.subject,
      snippet = EXCLUDED.snippet,
      body = EXCLUDED.body,
      received_at = EXCLUDED.received_at,
      updated_at = NOW()
    RETURNING
      id,
      user_id AS "userId",
      gmail_message_id AS "gmailMessageId",
      thread_id AS "threadId",
      from_email AS "fromEmail",
      to_email AS "toEmail",
      subject,
      snippet,
      body,
      received_at AS "receivedAt",
      created_at AS "createdAt",
      updated_at AS "UpdatedAt"
    `,
    [
      id || null,
      userId,
      gmailMessageId,
      threadId,
      fromEmail,
      toEmail,
      subject,
      snippet,
      body,
      receivedAt,
    ]
  );

  return result.rows[0];
}

/**
 * Upsert many emails in a simple loop (fine for MVP).
 */
async function upsertManyEmails(emails) {
  for (const e of emails) {
    await upsertEmail(e);
  }
}

module.exports = {
  seedIfEmpty,
  getEmailsByUser,
  getEmailById,
  upsertEmail,
  upsertManyEmails,
};
