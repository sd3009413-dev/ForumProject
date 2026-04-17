const API = {
  me: '/api/auth/me',
  conversations: '/api/conversations',
  conversation: (userId) => `/api/messages/${encodeURIComponent(userId)}`,
  send: '/api/messages',
};

function qs(id) {
  return document.getElementById(id);
}

function show(el, visible) {
  if (!el) return;
  el.style.display = visible ? '' : 'none';
}

function setText(el, text) {
  if (!el) return;
  el.textContent = text ?? '';
}

function showError(el, message) {
  if (!el) return;
  el.textContent = message || 'Ошибка';
  el.style.display = 'block';
}

function clearError(el) {
  if (!el) return;
  el.textContent = '';
  el.style.display = 'none';
}

async function apiJson(url, options = {}) {
  const resp = await fetch(url, { credentials: 'include', ...options });
  const data = await resp.json().catch(() => null);
  return { resp, data };
}

function formatDate(value) {
  const d = value ? new Date(value) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('ru-RU', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function parseJsonArray(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function snippetFromMessage(m) {
  const text = String(m?.content || '').trim();
  if (text) return text.length > 60 ? `${text.slice(0, 60)}…` : text;
  const at = parseJsonArray(m?.attachments);
  if (at.length) return `Вложения: ${at.length}`;
  return '(без текста)';
}

function attachmentLink(att) {
  const a = document.createElement('a');
  a.href = att.url;
  a.target = '_blank';
  a.rel = 'noreferrer';
  a.textContent = att.type ? `${att.type}: ${att.url}` : att.url;
  return a;
}

let me = null;
let activeUserId = null;
let refreshTimer = null;

function stopAutoRefresh() {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
}

function startAutoRefresh() {
  stopAutoRefresh();
  if (!activeUserId) return;
  refreshTimer = setInterval(() => {
    loadConversation(activeUserId, { silent: true });
  }, 5000);
}

function renderConversationItem(item) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.style.border = '0';
  btn.style.textAlign = 'left';
  btn.style.width = '100%';
  btn.style.padding = '12px 14px';
  btn.style.background = 'transparent';
  btn.style.cursor = 'pointer';

  const top = document.createElement('div');
  top.style.display = 'flex';
  top.style.alignItems = 'center';
  top.style.justifyContent = 'space-between';
  top.style.gap = '12px';

  const name = document.createElement('div');
  name.style.fontWeight = '700';
  name.textContent = item.user?.username || `User ${item.user?.id}`;

  const badge = document.createElement('div');
  badge.className = 'post-meta';
  if (item.unreadCount > 0) {
    badge.textContent = `Новых: ${item.unreadCount}`;
    badge.style.color = '#b91c1c';
  } else {
    badge.textContent = '';
  }

  top.append(name, badge);

  const bottom = document.createElement('div');
  bottom.className = 'post-meta';
  bottom.style.marginTop = '6px';
  bottom.textContent = item.lastMessage ? snippetFromMessage(item.lastMessage) : '(нет сообщений)';

  btn.append(top, bottom);

  btn.addEventListener('click', () => {
    loadConversation(item.user.id);
  });

  return btn;
}

async function ensureAuth() {
  const { resp, data } = await apiJson(API.me);
  if (!resp.ok || !data?.success) {
    window.location.href = './login.html';
    return null;
  }
  return data.user;
}

async function loadConversations() {
  const list = qs('conversations-list');
  const err = qs('conversations-error');
  clearError(err);
  if (list) list.innerHTML = '';

  const { resp, data } = await apiJson(API.conversations);
  if (!resp.ok || !data?.success) {
    showError(err, data?.error || 'Не удалось загрузить диалоги');
    return [];
  }

  const items = Array.isArray(data.conversations) ? data.conversations : [];
  for (const item of items) {
    list?.append(renderConversationItem(item));
  }
  return items;
}

function renderMessageBubble(m) {
  const wrap = document.createElement('div');
  const mine = Number(m.senderId) === Number(me?.id);

  wrap.style.display = 'grid';
  wrap.style.justifyItems = mine ? 'end' : 'start';

  const bubble = document.createElement('div');
  bubble.className = 'card';
  bubble.style.padding = '10px 12px';
  bubble.style.maxWidth = '85%';
  bubble.style.background = mine ? '#dbeafe' : '#fff';

  const meta = document.createElement('div');
  meta.className = 'post-meta';
  meta.textContent = `${mine ? 'Вы' : m.sender?.username || 'Собеседник'} • ${formatDate(m.createdAt)}`;

  const text = document.createElement('div');
  text.style.whiteSpace = 'pre-wrap';
  text.textContent = String(m.content || '').trim();

  bubble.append(meta);
  if (text.textContent) bubble.append(text);

  const attachments = parseJsonArray(m.attachments);
  if (attachments.length) {
    const block = document.createElement('div');
    block.style.marginTop = '8px';
    block.style.display = 'grid';
    block.style.gap = '6px';
    for (const att of attachments) {
      block.append(attachmentLink(att));
    }
    bubble.append(block);
  }

  wrap.append(bubble);
  return wrap;
}

async function loadConversation(userId, { silent = false } = {}) {
  const title = qs('chat-title');
  const subtitle = qs('chat-subtitle');
  const err = qs('chat-error');
  const list = qs('messages-list');
  const receiver = qs('receiverId');
  const sendErr = qs('send-error');

  if (!silent) {
    clearError(err);
    clearError(sendErr);
  }

  activeUserId = Number(userId);
  if (receiver) receiver.value = String(activeUserId);

  const { resp, data } = await apiJson(API.conversation(activeUserId));
  if (!resp.ok || !data?.success) {
    if (!silent) showError(err, data?.error || 'Не удалось загрузить переписку');
    return;
  }

  const messages = Array.isArray(data.messages) ? data.messages : [];

  // Set title from the first message sender/receiver info if present
  let otherName = `User ${activeUserId}`;
  const first = messages[0];
  if (first?.sender && Number(first.sender.id) === activeUserId) otherName = first.sender.username;
  else if (first?.receiver && Number(first.receiver.id) === activeUserId) otherName = first.receiver.username;

  setText(title, otherName);
  setText(subtitle, `Сообщений: ${messages.length}`);

  if (list) {
    list.innerHTML = '';
    for (const m of messages) list.append(renderMessageBubble(m));
    // scroll to bottom
    list.scrollTop = list.scrollHeight;
  }

  // refresh conversations list to update unread counters / last message
  if (!silent) {
    await loadConversations();
  }

  startAutoRefresh();
}

function initSendForm() {
  const form = qs('send-form');
  const btn = qs('send-btn');
  const err = qs('send-error');

  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError(err);

    const receiverId = qs('receiverId')?.value;
    if (!receiverId) return showError(err, 'Выберите диалог слева');

    const fd = new FormData(form);
    // Ensure receiverId is present even if hidden input is empty
    fd.set('receiverId', receiverId);

    try {
      if (btn) btn.disabled = true;

      const resp = await fetch(API.send, {
        method: 'POST',
        credentials: 'include',
        body: fd,
      });
      const data = await resp.json().catch(() => null);

      if (!resp.ok || !data?.success) {
        return showError(err, data?.error || 'Не удалось отправить сообщение');
      }

      // Clear text + files
      const content = qs('content');
      const attachments = qs('attachments');
      if (content) content.value = '';
      if (attachments) attachments.value = '';

      await loadConversation(receiverId, { silent: true });
      await loadConversations();
    } catch (_e2) {
      showError(err, 'Не удалось отправить запрос. Проверьте сервер.');
    } finally {
      if (btn) btn.disabled = false;
    }
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  me = await ensureAuth();
  if (!me) return;

  initSendForm();
  await loadConversations();

  // If user navigates away, stop polling
  window.addEventListener('beforeunload', stopAutoRefresh);
});
