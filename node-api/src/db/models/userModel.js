/**
 * Upsert user and tokens.
 * id is the UUID PK (optional: let DB default it),
 * googleId is the stable Google user identifier.
 */
const { query } = require('../postgress');

async function upsertUserToken({
  id,          // may be "user_1" (ignore for DB PK)
  email,
  googleId,
  accessToken,
  refreshToken,
  tokenExpiresAt,
}) {
  // Ignore incoming id; let DB generate UUID based on google_id
  const result = await query(
    `
    INSERT INTO users (
      email, google_id, access_token, refresh_token, token_expires_at
    )
    VALUES ($1, $2, $3, $4, $5)
    ON CONFLICT (google_id) DO UPDATE SET
      email = EXCLUDED.email,
      access_token = EXCLUDED.access_token,
      refresh_token = EXCLUDED.refresh_token,
      token_expires_at = EXCLUDED.token_expires_at,
      updated_at = NOW()
    RETURNING
      id,
      email,
      google_id AS "googleId",
      access_token AS "accessToken",
      refresh_token AS "refreshToken",
      token_expires_at AS "tokenExpiresAt",
      created_at AS "createdAt",
      updated_at AS "updatedAt"
    `,
    [email, googleId, accessToken, refreshToken, tokenExpiresAt]
  );

  return result.rows[0];
}



/**
 * Fetch user by UUID id.
 */
async function getUserById(id) {
  const result = await query(
    `
    SELECT
      id,
      email,
      google_id AS "googleId",
      access_token AS "accessToken",
      refresh_token AS "refreshToken",
      token_expires_at AS "tokenExpiresAt",
      created_at AS "createdAt",
      updated_at AS "updatedAt"
    FROM users
    WHERE id = $1::uuid
    `,
    [id]
  );

  return result.rows[0] || null;
}

/**
 * Fetch user by Google id (often easier for Gmail flows).
 */
async function getUserByGoogleId(googleId) {
  const result = await query(
    `
    SELECT
      id,
      email,
      google_id AS "googleId",
      access_token AS "accessToken",
      refresh_token AS "refreshToken",
      token_expires_at AS "tokenExpiresAt",
      created_at AS "createdAt",
      updated_at AS "updatedAt"
    FROM users
    WHERE google_id = $1
    `,
    [googleId]
  );

  return result.rows[0] || null;
}

module.exports = {
  upsertUserToken,
  getUserById,
  getUserByGoogleId,
};


