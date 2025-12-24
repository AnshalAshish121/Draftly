const API_BASE = ''; // same origin: http://localhost:3000

let currentDraftId = null;
let currentEmailId = null;
let emailsCache = [];

function setStatus(msg) {
  document.getElementById('status').textContent = msg || '';
}

async function api(path, options = {}) {
  const res = await fetch(API_BASE + path, {
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    ...options,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error('API ' + path + ' failed: ' + res.status + ' ' + text);
  }
  return res.json();
}

// ---------- Emails ----------

async function loadEmails() {
  setStatus('Loading emails...');
  try {
    const data = await api('/emails');
    const emails = data.emails || data || [];
    emailsCache = emails;

    const tbody = document.getElementById('emailsBody');
    tbody.innerHTML = '';

    emails.forEach((email) => {
      const tr = document.createElement('tr');
      tr.dataset.id = email.id;

      if (currentEmailId === email.id) {
        tr.classList.add('selected');
      }

      const tdFrom = document.createElement('td');
      tdFrom.textContent = email.fromEmail || email.from || '';
      tr.appendChild(tdFrom);

      const tdSubject = document.createElement('td');
      tdSubject.textContent = email.subject || '';
      tr.appendChild(tdSubject);

      const tdReceived = document.createElement('td');
      tdReceived.textContent = email.receivedAt
        ? new Date(email.receivedAt).toLocaleString()
        : '';
      tr.appendChild(tdReceived);

      const tdActions = document.createElement('td');

      const btnDraft = document.createElement('button');
      btnDraft.textContent = 'Generate draft';
      btnDraft.className = 'primary';
      btnDraft.onclick = (e) => {
        e.stopPropagation();
        selectEmailRow(email.id);
        createDraftForEmail(email.id);
      };
      tdActions.appendChild(btnDraft);

      tr.appendChild(tdActions);

      // clicking the row selects it and shows body
      tr.onclick = () => {
        selectEmailRow(email.id);
      };

      tbody.appendChild(tr);
    });

    setStatus('Loaded ' + emails.length + ' emails.');
  } catch (err) {
    console.error(err);
    setStatus(err.message);
  }
}

function selectEmailRow(emailId) {
  currentEmailId = emailId;

  const tbody = document.getElementById('emailsBody');
  Array.from(tbody.querySelectorAll('tr')).forEach((row) => {
    if (row.dataset.id === emailId) {
      row.classList.add('selected');
    } else {
      row.classList.remove('selected');
    }
  });

  const email = emailsCache.find((e) => e.id === emailId);
  if (email) {
    const bodyEl = document.getElementById('emailBody');
    const metaEl = document.getElementById('emailMeta');

    if (bodyEl) {
      bodyEl.value = email.body || '';
    }
    if (metaEl) {
      const meta = [];
      if (email.subject) meta.push('Subject: ' + email.subject);
      if (email.fromEmail || email.from) {
        meta.push('From: ' + (email.fromEmail || email.from));
      }
      if (email.receivedAt) {
        meta.push(
          'Received: ' + new Date(email.receivedAt).toLocaleString()
        );
      }
      metaEl.textContent = meta.join(' | ');
    }
  }
}

async function syncInbox() {
  setStatus('Syncing inbox...');
  try {
    const res = await api('/emails/sync', { method: 'GET' });
    setStatus('Synced ' + (res.count || 0) + ' emails.');
    await loadEmails();
  } catch (err) {
    console.error(err);
    setStatus(err.message);
  }
}

async function createDraftForEmail(emailId) {
  setStatus('Generating draft...');
  try {
    const toneSelect = document.getElementById('toneSelect');
    const tone = toneSelect ? toneSelect.value : 'formal';

    const body = JSON.stringify({
      emailId,
      tone,
    });

    const res = await api('/drafts', { method: 'POST', body });
    setStatus('Draft created.');
    await loadDrafts();

    if (res.draft && res.draft.id) {
      selectDraft(res.draft);
    }
  } catch (err) {
    console.error(err);
    setStatus(err.message);
  }
}

// ---------- Drafts ----------

async function loadDrafts() {
  setStatus('Loading drafts...');
  try {
    const statusSelect = document.getElementById('draftStatusSelect');
    const status = statusSelect ? statusSelect.value : 'created';

    const query = status
      ? '?status=' + encodeURIComponent(status)
      : '';

    const data = await api('/drafts' + query);
    const drafts = data.drafts || data || [];
    const tbody = document.getElementById('draftsBody');
    tbody.innerHTML = '';

    drafts.forEach((draft) => {
      const tr = document.createElement('tr');
      tr.dataset.id = draft.id;

      if (currentDraftId === draft.id) {
        tr.classList.add('selected');
      }

      const tdSubject = document.createElement('td');
      tdSubject.textContent = draft.subject || '(from email)';
      tr.appendChild(tdSubject);

      const tdTone = document.createElement('td');
      tdTone.textContent = draft.tone || '';
      tr.appendChild(tdTone);

      const tdStatus = document.createElement('td');
      tdStatus.textContent = draft.status || '';
      tr.appendChild(tdStatus);

      const tdActions = document.createElement('td');

      const btnView = document.createElement('button');
      btnView.textContent = 'View';
      btnView.className = 'secondary';
      btnView.onclick = (e) => {
        e.stopPropagation();
        fetchDraftById(draft.id);
      };
      tdActions.appendChild(btnView);

      if (draft.status === 'created') {
        const btnSend = document.createElement('button');
        btnSend.textContent = 'Approve & send';
        btnSend.className = 'primary';
        btnSend.onclick = (e) => {
          e.stopPropagation();
          approveDraft(draft.id);
        };
        tdActions.appendChild(btnSend);
      }

      const btnDelete = document.createElement('button');
      btnDelete.textContent = 'Delete';
      btnDelete.className = 'danger';
      btnDelete.onclick = (e) => {
        e.stopPropagation();
        deleteDraft(draft.id);
      };
      tdActions.appendChild(btnDelete);

      tr.appendChild(tdActions);

      // clicking row selects it and loads content
      tr.onclick = () => {
        fetchDraftById(draft.id);
      };

      tbody.appendChild(tr);
    });

    setStatus('Loaded ' + drafts.length + ' drafts.');
  } catch (err) {
    console.error(err);
    setStatus(err.message);
  }
}

async function fetchDraftById(draftId) {
  setStatus('Loading draft...');
  try {
    const data = await api('/drafts/' + draftId);
    const draft = data.draft || data;
    if (draft) {
      selectDraft(draft);
      setStatus('Draft loaded.');
    } else {
      setStatus('Draft not found.');
    }
  } catch (err) {
    console.error(err);
    setStatus(err.message);
  }
}

function selectDraft(draft) {
  currentDraftId = draft.id;
  document.getElementById('draftContent').value = draft.content || '';

  const meta = [];
  if (draft.id) meta.push('ID: ' + draft.id);
  if (draft.tone) meta.push('Tone: ' + draft.tone);
  if (draft.status) meta.push('Status: ' + draft.status);
  document.getElementById('draftMeta').textContent = meta.join(' | ');

  const tbody = document.getElementById('draftsBody');
  Array.from(tbody.querySelectorAll('tr')).forEach((row) => {
    if (row.dataset.id === draft.id) {
      row.classList.add('selected');
    } else {
      row.classList.remove('selected');
    }
  });
}

async function approveDraft(draftIdOverride) {
  const draftId = draftIdOverride || currentDraftId;
  if (!draftId) {
    setStatus('Select a draft first.');
    return;
  }

  setStatus('Approving draft and sending email...');
  try {
    const res = await api('/drafts/' + draftId + '/approve', {
      method: 'POST',
    });
    setStatus('Draft sent. Status: ' + res.draft.status);
    await loadDrafts();
  } catch (err) {
    console.error(err);
    setStatus(err.message);
  }
}

async function deleteDraft(draftId) {
  if (!draftId) {
    setStatus('No draft selected to delete.');
    return;
  }

  if (!confirm('Delete this draft?')) {
    return;
  }

  setStatus('Deleting draft...');
  try {
    await api('/drafts/' + draftId, { method: 'DELETE' });
    setStatus('Draft deleted.');
    if (currentDraftId === draftId) {
      currentDraftId = null;
      document.getElementById('draftContent').value = '';
      document.getElementById('draftMeta').textContent = '';
    }
    await loadDrafts();
  } catch (err) {
    console.error(err);
    setStatus(err.message);
  }
}

// ---------- Wiring buttons & initial load ----------

window.addEventListener('DOMContentLoaded', () => {
  document.getElementById('btnSync').addEventListener('click', syncInbox);
  document
    .getElementById('btnLoadEmails')
    .addEventListener('click', loadEmails);
  document
    .getElementById('btnLoadDrafts')
    .addEventListener('click', loadDrafts);
  document
    .getElementById('btnApprove')
    .addEventListener('click', () => approveDraft());

  const statusSelect = document.getElementById('draftStatusSelect');
  if (statusSelect) {
    statusSelect.addEventListener('change', loadDrafts);
  }

  // Initial load
  loadEmails();
  loadDrafts();
});
