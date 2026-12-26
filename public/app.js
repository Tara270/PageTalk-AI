
const $ = (id) => document.getElementById(id);

let docId = null;
let conversationId = null;

function addMessage(text, who) {
  const el = document.createElement('div');
  el.className = `msg ${who}`;
  el.textContent = text;
  $('chat').appendChild(el);
  $('chat').scrollTop = $('chat').scrollHeight;
  return el;
}

async function call(url, options) {
  const res = await fetch(url, options);
  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong.');
  }

  return data;
}

// Restore the latest uploaded document
async function restoreDocument() {
  try {
    const data = await call('/documents');

    if (data.documents.length > 0) {
      const doc = data.documents[0];

      docId = String(doc.id);
      $('fileName').textContent = doc.name;
      $('status').textContent = 'Previous document restored. Ask away!';
      $('question').disabled = false;
      $('send').disabled = false;
    }
  } catch (e) {
    console.error('Could not restore document:', e);
  }
}

// Load conversations into the left sidebar
async function loadHistory() {
  try {
    const data = await call('/conversations');
    const history = $('history');

    history.replaceChildren();

    if (data.conversations.length === 0) {
      const empty = document.createElement('p');
      empty.textContent = 'No previous chats yet.';
      history.appendChild(empty);
      return;
    }

    data.conversations.forEach((chat) => {
      const button = document.createElement('button');

      button.type = 'button';
      button.className = 'history-item';
      button.textContent = chat.title;
      button.dataset.id = chat.id;

      if (String(chat.id) === String(conversationId)) {
        button.classList.add('active');
      }

      button.onclick = () => openConversation(chat.id);

      history.appendChild(button);
    });
  } catch (e) {
    console.error('Could not load chat history:', e);
  }
}

// Open an existing conversation
async function openConversation(id) {
  try {
    const data = await call(`/conversations/${id}`);

    conversationId = String(data.conversation.id);
    docId = data.conversation.documentId
      ? String(data.conversation.documentId)
      : null;

    $('chat').replaceChildren();

    if (data.conversation.documentName) {
      $('fileName').textContent = data.conversation.documentName;
      $('status').textContent = 'Previous conversation restored.';
    }

    if (!docId) {
      $('status').textContent = 'This conversation has no linked document.';
    }

    $('question').disabled = !docId;
    $('send').disabled = !docId;

    if (data.messages.length === 0) {
      addMessage('Hi! Add a document, then ask me a question about it.', 'bot');
    } else {
      data.messages.forEach((message) => {
        addMessage(
          message.content,
          message.role === 'user' ? 'user' : 'bot'
        );
      });
    }

    await loadHistory();
  } catch (e) {
    alert(e.message);
  }
}

// Start a new chat
function newChat() {
  conversationId = null;

  $('chat').replaceChildren();
  addMessage('Hi! Ask me a question about your document.', 'bot');

  $('question').value = '';
  $('question').disabled = !docId;
  $('send').disabled = !docId;

  $('status').textContent = docId
    ? 'New chat ready. Ask away!'
    : 'Upload a document to get started.';

  loadHistory();
}

// Upload a document
$('file').onchange = async () => {
  const file = $('file').files[0];

  if (!file) return;

  const form = new FormData();
  form.append('file', file);

  $('status').textContent = 'Reading your document…';

  try {
    const data = await call('/upload', {
      method: 'POST',
      body: form
    });

    docId = String(data.id);
    $('fileName').textContent = data.name;
    $('status').textContent = 'Ready. Ask away!';

    $('question').disabled = false;
    $('send').disabled = false;
  } catch (e) {
    $('status').textContent = e.message;
  }
};

// Ask a question
async function ask() {
  const question = $('question').value.trim();

  if (!question || $('send').disabled || !docId) return;

  addMessage(question, 'user');

  $('question').value = '';
  $('send').disabled = true;

  const reply = addMessage('Thinking…', 'bot');

  try {
    // Create a conversation when the first question is asked
    if (!conversationId) {
      const chat = await call('/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentId: docId })
      });

      conversationId = String(chat.id);
    }

    const data = await call('/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: docId,
        question,
        conversationId
      })
    });

    reply.textContent = data.answer;

    const box = document.createElement('details');
    const summary = document.createElement('summary');

    summary.textContent = 'Passages used';
    box.appendChild(summary);

    data.sources.forEach((source) => {
      const paragraph = document.createElement('p');

      paragraph.textContent =
        `Page ${source.page}: ${source.text.slice(0, 220)}…`;

      box.appendChild(paragraph);
    });

    reply.appendChild(box);

    await loadHistory();
  } catch (e) {
    reply.textContent = e.message;
  }

  $('send').disabled = false;
}

// Button events
$('send').onclick = ask;
$('newChat').onclick = newChat;

$('question').onkeydown = (e) => {
  if (e.key === 'Enter') ask();
};

// Restore everything when the page opens
restoreDocument();
loadHistory();