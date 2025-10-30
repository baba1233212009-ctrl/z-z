
// Simple client-side JS for messenger
const $ = (id) => document.getElementById(id);
let socket = null;
let token = null;
let me = null;
let currentChatUserId = null;

// auth UI
$('show-login').onclick = () => { $('show-login').classList.add('active'); $('show-register').classList.remove('active'); $('login-form').classList.remove('hidden'); $('register-form').classList.add('hidden'); }
$('show-register').onclick = () => { $('show-register').classList.add('active'); $('show-login').classList.remove('active'); $('register-form').classList.remove('hidden'); $('login-form').classList.add('hidden'); }

// register
$('register-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = $('reg-username').value.trim();
  const password = $('reg-password').value.trim();
  $('reg-error').textContent = '';
  try {
    const res = await fetch('/api/register', { method:'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ username,password }) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Ошибка регистрации');
    token = data.token;
    me = data.user;
    startApp();
  } catch (err) {
    $('reg-error').textContent = err.message;
  }
});

// login
$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = $('login-username').value.trim();
  const password = $('login-password').value.trim();
  $('login-error').textContent = '';
  try {
    const res = await fetch('/api/login', { method:'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ username,password }) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Ошибка входа');
    token = data.token;
    me = data.user;
    startApp();
  } catch (err) {
    $('login-error').textContent = err.message;
  }
});

function showChatUI() {
  $('auth').classList.add('hidden');
  $('chat').classList.remove('hidden');
  $('me-name').textContent = me.username;
}

async function loadUsers() {
  const res = await fetch('/api/users', { headers: { 'Authorization': 'Bearer ' + token } });
  const data = await res.json();
  if (!res.ok) { console.error(data); return; }
  const ul = $('users-list');
  ul.innerHTML = '';
  data.users.forEach(u => {
    const li = document.createElement('li');
    li.className = 'user';
    li.textContent = u.username;
    li.dataset.id = u.id;
    li.onclick = () => selectUser(u.id, u.username, li);
    ul.appendChild(li);
  });
}

function selectUser(id, username, li) {
  currentChatUserId = id;
  // highlight
  document.querySelectorAll('li.user').forEach(n => n.classList.remove('active'));
  li.classList.add('active');
  $('chat-with').textContent = 'Чат с: ' + username;
  loadMessages(id);
}

async function loadMessages(otherId) {
  const res = await fetch('/api/messages/' + otherId, { headers: { 'Authorization': 'Bearer ' + token } });
  const data = await res.json();
  const container = $('messages');
  container.innerHTML = '';
  data.messages.forEach(m => {
    const div = document.createElement('div');
    div.className = 'msg ' + (m.from_user === me.id ? 'me' : '');
    div.innerHTML = '<div class="meta">' + (m.from_user === me.id ? 'Вы' : 'Партнёр') + ' • ' + new Date(m.created_at*1000).toLocaleString() + '</div><div class="content">'+escapeHtml(m.content)+'</div>';
    container.appendChild(div);
  });
  container.scrollTop = container.scrollHeight;
}

function escapeHtml(text){ return text.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])) }

async function startApp() {
  showChatUI();
  await loadUsers();
  connectSocket();
}

function connectSocket() {
  socket = io({ auth: { token } });
  socket.on('connect_error', (err) => {
    console.error('Socket connect error', err.message);
  });
  socket.on('connected', (payload) => {
    console.log('socket connected', payload);
  });
  socket.on('private_message', (msg) => {
    // if message belongs to current chat, append; otherwise you might show unread (not implemented)
    if (msg.from_user === currentChatUserId || msg.to_user === currentChatUserId) {
      appendMessage(msg);
    } else {
      // optional: show small notification
      console.log('new message for other conversation', msg);
    }
  });
}

function appendMessage(m) {
  const container = $('messages');
  const div = document.createElement('div');
  div.className = 'msg ' + (m.from_user === me.id ? 'me' : '');
  div.innerHTML = '<div class="meta">' + (m.from_user === me.id ? 'Вы' : 'Партнёр') + ' • ' + new Date(m.created_at*1000).toLocaleString() + '</div><div class="content">'+escapeHtml(m.content)+'</div>';
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
}

$('message-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const txt = $('message-input').value.trim();
  if (!txt || !currentChatUserId) return;
  socket.emit('private_message', { to: currentChatUserId, content: txt });
  $('message-input').value = '';
});

$('logout').onclick = () => {
  token = null;
  me = null;
  currentChatUserId = null;
  if (socket) socket.disconnect();
  $('chat').classList.add('hidden');
  $('auth').classList.remove('hidden');
};
