// src/db/models/draftModel.js

const { query } = require('../postgress');

/**
 * Insert new draft for a given user + email.
 * emailId here is the UUID from emails.id.
 */
async function insertDraft({ userId, emailId, tone, content, status }) {
  const result = await query(
    `
    INSERT INTO drafts (
      user_id,
      email_id,
      tone,
      content,
      status
    )
    VALUES ($1::uuid, $2::uuid, $3, $4, $5)
    RETURNING
      id,
      user_id AS "userId",
      email_id AS "emailId",
      tone,
      content,
      status,
      created_at AS "createdAt",
      updated_at AS "updatedAt"
    `,
    [userId, emailId, tone, content, status]
  );

  return result.rows[0];
}

/**
 * Get all drafts for a user.
 */
async function getDraftsByUser(userId) {
  const result = await query(
    `
    SELECT
      id,
      user_id AS "userId",
      email_id AS "emailId",
      tone,
      content,
      status,
      created_at AS "createdAt",
      updated_at AS "updatedAt"
    FROM drafts
    WHERE user_id = $1::uuid
    ORDER BY created_at DESC
    `,
    [userId]
  );

  return result.rows;
}

/**
 * Get single draft by id + user.
 */
async function getDraftById(userId, draftId) {
  const result = await query(
    `
    SELECT
      id,
      user_id AS "userId",
      email_id AS "emailId",
      tone,
      content,
      status,
      created_at AS "createdAt",
      updated_at AS "updatedAt"
    FROM drafts
    WHERE user_id = $1::uuid AND id = $2::uuid
    `,
    [userId, draftId]
  );

  return result.rows[0] || null;
}

/**
 * Update status (and updated_at) for a draft.
 */
async function updateDraftStatus(userId, draftId, status) {
  const result = await query(
    `
    UPDATE drafts
    SET
      status = $3,
      updated_at = NOW()
    WHERE user_id = $1::uuid AND id = $2::uuid
    RETURNING
      id,
      user_id AS "userId",
      email_id AS "emailId",
      tone,
      content,
      status,
      created_at AS "createdAt",
      updated_at AS "updatedAt"
    `,
    [userId, draftId, status]
  );

  if (result.rowCount === 0) {
    return null;
  }

  return result.rows[0];
}

/**
 * Filter drafts by status for a user.
 */
async function getDraftsByUserAndStatus(userId, status) {
  const result = await query(
    `
    SELECT
      id,
      user_id AS "userId",
      email_id AS "emailId",
      tone,
      content,
      status,
      created_at AS "createdAt",
      updated_at AS "updatedAt"
    FROM drafts
    WHERE user_id = $1::uuid AND status = $2
    ORDER BY created_at DESC
    `,
    [userId, status]
  );

  return result.rows;
}

async function deleteDraft(userId, draftId) {
  const result = await query(
    `
    DELETE FROM drafts
    WHERE user_id = $1::uuid AND id = $2::uuid
    RETURNING
      id,
      user_id AS "userId",
      email_id AS "emailId",
      tone,
      content,
      status,
      created_at AS "createdAt",
      updated_at AS "updatedAt"
    `,
    [userId, draftId]
  );

  return result.rows[0] || null;
}

module.exports = {
  insertDraft,
  getDraftsByUser,
  getDraftById,
  updateDraftStatus,
  getDraftsByUserAndStatus,
  deleteDraft,
};
