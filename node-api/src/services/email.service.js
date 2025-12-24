// src/services/email.service.js
const EmailModel = require('../db/models/emailModel');
const UserModel = require('../db/models/userModel');

async function listEmailsForCurrentUser(googleId) {
  console.log('listEmailsForCurrentUser googleId =', googleId);
  const user = await UserModel.getUserByGoogleId(googleId);
  console.log('listEmailsForCurrentUser user =', user);
  if (!user) return [];

  const userId = user.id; // must be one of the UUIDs you saw in users.id
  console.log('listEmailsForCurrentUser userId =', userId);

  const emails = await EmailModel.getEmailsByUser(userId);
  console.log('emails length =', emails.length);
  return emails;
}

// Get a single email by id (UUID from emails.id)
async function getEmailById(emailId) {
  return await EmailModel.getEmailById(emailId);
}

module.exports = {
  listEmailsForCurrentUser,
  getEmailById,
};

