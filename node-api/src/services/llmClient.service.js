// src/services/llmClient.service.js
const axios = require('axios');

const LLM_BASE_URL = process.env.LLM_BASE_URL || 'http://localhost:8000';

async function generateDraft({ emailId, subject, body, tone }) {
  const url = `${LLM_BASE_URL}/generate-draft`;
  const payload = {
    email_id: emailId,
    email_subject: subject || null,
    email_body: body || '',
    tone: tone || 'formal',
  };

  const response = await axios.post(url, payload);
  return response.data.draft_text;
}

module.exports = {
  generateDraft,
};
