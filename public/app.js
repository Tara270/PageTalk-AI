const $ = (id) => document.getElementById(id);
let docId = null;

function addMessage(text, who) {
  const el = document.createElement('div');
  el.className = `msg ${who}`;
  el.textContent = text; // textContent prevents script injection
  $('chat').appendChild(el);
  $('chat').scrollTop = $('chat').scrollHeight;
  return el;
}

async function call(url, options) {
  const res = await fetch(url, options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

$('file').onchange = async () => {
  const file = $('file').files[0];
  if (!file) return;
  const form = new FormData();
  form.append('file', file);
  $('status').textContent = 'Reading your document…';
  try {
    const data = await call('/upload', { method: 'POST', body: form });
    docId = data.id;
    $('fileName').textContent = data.name;
    $('status').textContent = 'Ready. Ask away!';
    $('question').disabled = $('send').disabled = false;
  } catch (e) {
    $('status').textContent = e.message;
  }
};

async function ask() {
  const question = $('question').value.trim();
  if (!question || $('send').disabled) return;
  addMessage(question, 'user');
  $('question').value = '';
  $('send').disabled = true;
  const reply = addMessage('Thinking…', 'bot');
  try {
    const data = await call('/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: docId, question }),
    });
    reply.textContent = data.answer;
    const box = document.createElement('details');
    box.appendChild(document.createElement('summary')).textContent = 'Passages used';
    data.sources.forEach((s) => {
      box.appendChild(document.createElement('p')).textContent = `Page ${s.page}: ${s.text.slice(0, 220)}…`;
    });
    reply.appendChild(box);
  } catch (e) {
    reply.textContent = e.message;
  }
  $('send').disabled = false;
}

$('send').onclick = ask;
$('question').onkeydown = (e) => { if (e.key === 'Enter') ask(); };
