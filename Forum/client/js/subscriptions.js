const API_BASE = 'http://localhost:5000/api';

function qs(id) {
  return document.getElementById(id);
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

function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = String(text);
  return div.innerHTML;
}

async function apiJson(url, options = {}) {
  const resp = await fetch(url, { credentials: 'include', ...options });
  const data = await resp.json().catch(() => null);
  return { resp, data };
}

function avatarUrl(avatar) {
  const raw = String(avatar || '').trim();
  if (!raw) return '/uploads/default-avatar.svg';
  if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('data:')) return raw;
  if (raw.startsWith('/uploads/')) return raw;
  if (raw === 'default-avatar.png') return '/uploads/default-avatar.svg';
  return `/uploads/${raw}`;
}

function userRow(u) {
  const wrap = document.createElement('div');
  wrap.style.display = 'flex';
  wrap.style.alignItems = 'center';
  wrap.style.justifyContent = 'space-between';
  wrap.style.gap = '10px';

  const left = document.createElement('div');
  left.style.display = 'flex';
  left.style.alignItems = 'center';
  left.style.gap = '10px';

  const img = document.createElement('img');
  img.src = avatarUrl(u.avatar);
  img.alt = u.username || 'user';
  img.onerror = () => {
    img.onerror = null;
    img.src = '/uploads/default-avatar.svg';
  };
  img.style.width = '32px';
  img.style.height = '32px';
  img.style.borderRadius = '999px';
  img.style.objectFit = 'cover';

  const name = document.createElement('div');
  name.style.fontWeight = '700';
  name.textContent = u.username || `User ${u.id}`;

  left.append(img, name);

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'follow-btn';
  btn.textContent = 'Отписаться';
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      await apiJson(`${API_BASE}/subscriptions/users/${encodeURIComponent(u.id)}`, { method: 'POST' });
      await loadAll();
    } finally {
      btn.disabled = false;
    }
  });

  wrap.append(left, btn);
  return wrap;
}

function categoryRow(c) {
  const wrap = document.createElement('div');
  wrap.style.display = 'flex';
  wrap.style.alignItems = 'center';
  wrap.style.justifyContent = 'space-between';
  wrap.style.gap = '10px';

  const name = document.createElement('div');
  name.style.fontWeight = '700';
  name.textContent = c.name || `Category ${c.id}`;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'follow-btn';
  btn.textContent = 'Отписаться';
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      await apiJson(`${API_BASE}/subscriptions/categories/${encodeURIComponent(c.id)}`, { method: 'POST' });
      await loadAll();
    } finally {
      btn.disabled = false;
    }
  });

  wrap.append(name, btn);
  return wrap;
}

function tagPill(t) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'tag tag-btn tag-active';
  btn.innerHTML = `#${escapeHtml(t.name)}`;
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      await apiJson(`${API_BASE}/subscriptions/tags/${encodeURIComponent(t.id)}`, { method: 'POST' });
      await loadAll();
    } finally {
      btn.disabled = false;
    }
  });
  return btn;
}

function postCard(p) {
  const card = document.createElement('article');
  card.className = 'post-card';
  const title = document.createElement('div');
  title.className = 'post-title';
  title.textContent = p.title || '(без заголовка)';
  const meta = document.createElement('div');
  meta.className = 'post-meta';
  meta.textContent = `${p.author?.username || 'unknown'}${p.category?.name ? ` • ${p.category.name}` : ''}`;
  const content = document.createElement('div');
  content.className = 'post-excerpt';
  content.textContent = String(p.content || '').slice(0, 240);
  card.append(title, meta, content);
  return card;
}

async function loadAll() {
  const subsErr = qs('subs-error');
  const feedErr = qs('feed-error');
  clearError(subsErr);
  clearError(feedErr);

  // subs
  const { resp, data } = await apiJson(`${API_BASE}/subscriptions`);
  if (!resp.ok || !data?.success) {
    showError(subsErr, data?.error || 'Не удалось загрузить подписки');
    return;
  }

  const users = Array.isArray(data.users) ? data.users : [];
  const categories = Array.isArray(data.categories) ? data.categories : [];
  const tags = Array.isArray(data.tags) ? data.tags : [];

  const usersEl = qs('subs-users');
  const catsEl = qs('subs-categories');
  const tagsEl = qs('subs-tags');
  if (usersEl) {
    usersEl.innerHTML = '';
    if (!users.length) usersEl.innerHTML = '<div class="post-meta">Пока нет.</div>';
    else users.forEach((u) => usersEl.append(userRow(u)));
  }
  if (catsEl) {
    catsEl.innerHTML = '';
    if (!categories.length) catsEl.innerHTML = '<div class="post-meta">Пока нет.</div>';
    else categories.forEach((c) => catsEl.append(categoryRow(c)));
  }
  if (tagsEl) {
    tagsEl.innerHTML = '';
    if (!tags.length) tagsEl.innerHTML = '<div class="post-meta">Пока нет.</div>';
    else tags.forEach((t) => tagsEl.append(tagPill(t)));
  }

  // feed
  const { resp: r2, data: d2 } = await apiJson(`${API_BASE}/subscriptions/feed?page=1&limit=15`);
  if (!r2.ok || !d2?.success) {
    showError(feedErr, d2?.error || 'Не удалось загрузить ленту');
    return;
  }
  const feed = Array.isArray(d2.posts) ? d2.posts : [];
  const feedEl = qs('feed-list');
  if (feedEl) {
    feedEl.innerHTML = '';
    if (!feed.length) feedEl.innerHTML = '<div class="post-meta">Пока пусто. Подпишитесь на теги/категории/пользователей.</div>';
    else feed.forEach((p) => feedEl.append(postCard(p)));
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  // require auth
  const me = window.currentUser || (await (window.api?.checkAuth?.() ?? Promise.resolve(null)));
  if (!me) {
    window.location.href = './login.html';
    return;
  }
  await loadAll();
});

