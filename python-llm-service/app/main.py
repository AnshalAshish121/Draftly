# app/main.py
import os
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from openai import OpenAI
from dotenv import load_dotenv
load_dotenv()


app = FastAPI()

class DraftRequest(BaseModel):
    email_id: str
    email_subject: str | None = None
    email_body: str
    tone: str = "formal"

class DraftResponse(BaseModel):
    draft_text: str

@app.get("/health")
def health():
    return {"status": "ok", "service": "python-llm-service"}

def build_prompt(payload: DraftRequest) -> str:
    subject = payload.email_subject or "your email"
    tone = payload.tone.lower()

    return f"""
You are an email assistant that writes reply drafts.

Write a reply to this email with the following requirements:
- Tone: {tone} (match this as closely as possible).
- Be polite and clear.
- Keep it reasonably concise (under 200 words).
- Do NOT invent facts; respond only based on the email content.
- Do NOT include any greeting or signature placeholders like "[Your Name]"—just write the full email.

Original email subject:
"{subject}"

Original email body:
\"\"\"{payload.email_body}\"\"\"

Now write the full reply email.
"""

@app.post("/generate-draft", response_model=DraftResponse)
def generate_draft(payload: DraftRequest):
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="OPENAI_API_KEY is not set")

    client = OpenAI(api_key=api_key)

    prompt = build_prompt(payload)

    try:
        # Adjust model name as per the account (e.g., "gpt-4.1-mini" or similar)
        completion = client.chat.completions.create(
            model="gpt-4.1-mini",
            messages=[
                {"role": "system", "content": "You are a helpful email writing assistant."},
                {"role": "user", "content": prompt},
            ],
            temperature=0.4,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"LLM call failed: {e}")

    draft_text = completion.choices[0].message.content.strip()
    return DraftResponse(draft_text=draft_text)

