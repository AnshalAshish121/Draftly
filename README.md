Draftly – Gmail Reply Assistant
Draftly is a full‑stack capstone project that connects to Gmail, syncs your inbox, and generates AI‑powered reply drafts. It uses a Node.js backend, PostgreSQL, Google OAuth, and an LLM (via a small Python service) to draft and send emails.

Features
Google OAuth login (each user uses their own Gmail account).

Sync inbox into PostgreSQL.

List emails with full body view.

Generate reply drafts using configurable tone (concise, formal, friendly, strict).

Approve & send drafts via Gmail.

Track draft status (created, sent, failed) and delete drafts.

Simple HTML/CSS/JS frontend.

Architecture
node-api/

Express backend (src/index.js)

Routes: /auth, /emails, /drafts

PostgreSQL models for users, emails, drafts

Gmail API integration (gmail.service.js)

Session handling with express-session

Static frontend (src/public/index.html, main.js, connect.html)

python-llm-service/

Python microservice for LLM draft generation (uses OpenAI API key)

PostgreSQL

Local dev via Docker (optional)

Production via managed Postgres (e.g., Render)

Prerequisites
Node.js 18+ (recommended 20+)

npm

Python 3.10+ (for LLM service)

Docker (optional, for local Postgres)

A Google Cloud project with Gmail API enabled

OpenAI API key (or compatible LLM provider)

1. Clone the Repository
bash
git clone https://github.com/<your-username>/Draftly.git
cd Draftly
2. Environment Configuration
2.1 Node API (node-api/src/.env)
Copy the example file and fill in real values:

bash
cd node-api/src
cp .env.example .env
Edit .env:

text
NODE_ENV=development
PORT=3000
SESSION_SECRET=change_me_to_a_random_string

# PostgreSQL (local or cloud)
# Example for local Docker Postgres:
# DATABASE_URL=postgresql://draftly:draftly_password@localhost:5433/draftly
DATABASE_URL=postgresql://USER:PASSWORD@HOST:PORT/DB_NAME

# Google OAuth / Gmail
GOOGLE_CLIENT_ID=your_google_client_id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_REDIRECT_URI=http://localhost:3000/auth/google/callback
GOOGLE_GMAIL_SCOPE=https://www.googleapis.com/auth/gmail.modify
2.2 Python LLM Service (python-llm-service/.env)
bash
cd ../../python-llm-service
cp .env.example .env
Edit .env:

text
OPENAI_API_KEY=your_openai_api_key_here

PY_LLM_HOST=0.0.0.0
PY_LLM_PORT=8000
# Optional: DATABASE_URL if Python needs DB access
3. Database Setup
You can run Postgres locally via Docker or use a hosted DB.

3.1 Local Postgres via Docker (dev)
From repo root:

bash
docker compose up -d
This should start a Postgres container with the connection details that match the example DATABASE_URL (draftly:draftly_password@localhost:5433/draftly).

Run any migration/init scripts you have (or let the app create tables if you coded it that way).

4. Google Cloud & OAuth Setup
Go to Google Cloud Console → APIs & Services → Credentials.

Create an OAuth 2.0 Client ID (type: Web application).

Set:

Authorized JavaScript origins:

http://localhost:3000

Authorized redirect URIs:

http://localhost:3000/auth/google/callback

Enable the Gmail API for this project.

Copy the Client ID and Client Secret into GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.

On OAuth consent screen:

Set user type to External (if needed).

Keep status as Testing for development.

Add any Gmail addresses you want to test with as Test users.

Anyone not in the test user list will see a 403 “app has not completed Google verification” error.

Note:- I have already published the apps , so no need to do above adding gmail to test user steps ..just setting up consent is enough.

5. Install Dependencies
5.1 Node API
bash
cd node-api
npm install
5.2 Python LLM Service
bash
cd ../python-llm-service
pip install -r requirements.txt
6. Running the Services Locally
6.1 Start the Python LLM Service
From python-llm-service:

bash
python app.py               # or your main entrypoint
This should listen on PY_LLM_HOST:PY_LLM_PORT (default 0.0.0.0:8000).

6.2 Start the Node API
In a separate terminal:

bash
cd node-api
node src/index.js
# or
npm start
Expected log:

Draftly Node API listening on port 3000

A SELECT COUNT(*) and other DB logs.

7. Application Flow (Local)
Open http://localhost:3000/auth/google/url in the browser.

Clicking this calls /auth/google/url and redirects to Google OAuth.

Complete Google OAuth:

Google redirects back to /auth/google/callback.

Backend stores tokens, user record, puts user info in req.session.user.

You are redirected to /app.

Main UI (index.html + main.js):

Sync Inbox:

Calls /emails/sync, fetches messages from Gmail into the emails table.

Emails table:

GET /emails to list emails.

Click a row → highlights it and shows full body/metadata in “Selected Email” panel.

“Generate draft” button:

Reads selected tone.

POST /drafts with { emailId, tone }.

Drafts table:

GET /drafts?status=... to list drafts (Created / Sent / Failed / All).

“View” → loads draft into “Selected Draft” panel.

“Approve & send” → POST /drafts/:id/approve (sends via Gmail and updates status).

“Delete” → DELETE /drafts/:id (removes from DB).

Tone selector:

concise, formal, friendly, strict sent as tone to the LLM service.

8. Multi‑User Behavior
Each browser session has its own express-session cookie.

After OAuth, req.session.user holds { id, googleId, email } for that Gmail user.

/emails and /drafts always resolve the DB user from googleId, so each user only sees their own synced inbox and drafts.

To let classmates/teachers test:

Share the URL and have them go through Connect with Google.

They then use Sync Inbox, Generate draft, etc., with their own Gmail.

9. Design Decision / Choices / To be done:-
1)Concept of email thread reply is not implemented.
2)Feature for regenerating response from AI model.
3)Not using refresh tokens to automatically refresh access tokens.
4)For now we don't have landing page.
5)Replace the in‑memory session store with a persistent store (e.g., Redis).
6)Consider encrypting refresh tokens.
7)Not deployed.
