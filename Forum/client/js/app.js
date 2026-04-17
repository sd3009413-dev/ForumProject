const API = {
  me: '/api/auth/me',
  login: '/api/auth/login',
  logout: '/api/auth/logout',
  posts: (page = 1) => `/api/posts?page=${page}`,
  likePost: (id) => `/api/posts/${encodeURIComponent(id)}/like`,
  createPost: '/api/posts',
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
  el.textContent = text;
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

function formatDate(value) {
  const d = value ? new Date(value) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('ru-RU', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

async function apiJson(url, options = {}) {
  const resp = await fetch(url, { credentials: 'include', ...options });
  const data = await resp.json().catch(() => null);
  return { resp, data };
}

async function getMe() {
  const { resp, data } = await apiJson(API.me);
  if (!resp.ok || !data?.success) return null;
  return data.user;
}

function renderAuth(me) {
  const authArea = qs('auth-area');
  if (!authArea) return;

  authArea.innerHTML = '';

  if (!me) {
    const wrap = document.createElement('div');
    wrap.className = 'auth-actions';

    const login = document.createElement('a');
    login.href = './login.html';
    login.className = 'auth-link-btn';
    login.textContent = 'Вход';

    const reg = document.createElement('a');
    reg.href = './register.html';
    reg.className = 'auth-link-btn';
    reg.textContent = 'Регистрация';

    wrap.append(login, reg);
    authArea.append(wrap);
    return;
  }

  const menu = document.createElement('div');
  menu.className = 'user-menu';

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'user-menu-toggle';

  const avatar = document.createElement('img');
  avatar.className = 'user-avatar';
  avatar.src = me.avatar ? `/uploads/${me.avatar}` : '/uploads/default-avatar.svg';
  avatar.alt = 'avatar';

  const name = document.createElement('span');
  name.textContent = me.username || 'Пользователь';

  toggle.append(avatar, name);

  const panel = document.createElement('div');
  panel.className = 'user-menu-panel';
  panel.hidden = true;

  const profile = document.createElement('a');
  profile.href = './profile.html';
  profile.textContent = 'Профиль';

  const messages = document.createElement('a');
  messages.href = './messages.html';
  messages.textContent = 'Мои сообщения';

  const logoutBtn = document.createElement('button');
  logoutBtn.type = 'button';
  logoutBtn.textContent = 'Выйти';
  logoutBtn.addEventListener('click', async () => {
    try {
      await apiJson(API.logout, { method: 'POST' });
    } finally {
      localStorage.removeItem('authUser');
      window.location.reload();
    }
  });

  panel.append(profile, messages, logoutBtn);
  menu.append(toggle, panel);
  authArea.append(menu);

  toggle.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
  });

  document.addEventListener('click', (e) => {
    if (!menu.contains(e.target)) panel.hidden = true;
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

function postCard(post, me) {
  const card = document.createElement('div');
  card.className = 'post-card';

  const title = document.createElement('div');
  title.className = 'post-title';
  title.textContent = post.title || '(без заголовка)';

  const meta = document.createElement('div');
  meta.className = 'post-meta';
  const author = post.author?.username || 'unknown';
  const date = formatDate(post.createdAt);
  meta.textContent = `${author}${date ? ` • ${date}` : ''}`;

  const content = document.createElement('div');
  content.className = 'post-content';
  content.textContent = post.content || '';

  const footer = document.createElement('div');
  footer.style.display = 'flex';
  footer.style.alignItems = 'center';
  footer.style.justifyContent = 'space-between';
  footer.style.gap = '12px';
  footer.style.marginTop = '12px';

  const likes = document.createElement('div');
  likes.className = 'post-meta';
  likes.textContent = `Лайки: ${post.likesCount ?? parseJsonArray(post.likes).length}`;

  const likeBtn = document.createElement('button');
  likeBtn.type = 'button';
  likeBtn.textContent = 'Лайк';
  likeBtn.disabled = !me;
  likeBtn.addEventListener('click', async () => {
    if (!me) return;
    likeBtn.disabled = true;
    try {
      const { resp, data } = await apiJson(API.likePost(post.id), { method: 'POST' });
      if (!resp.ok || !data?.success) {
        return;
      }
      likes.textContent = `Лайки: ${data.likesCount}`;
    } finally {
      likeBtn.disabled = false;
    }
  });

  const images = parseJsonArray(post.images);
  if (images.length) {
    const gallery = document.createElement('div');
    gallery.style.display = 'grid';
    gallery.style.gridTemplateColumns = 'repeat(auto-fill, minmax(140px, 1fr))';
    gallery.style.gap = '10px';
    gallery.style.marginTop = '12px';
    for (const url of images.slice(0, 8)) {
      const img = document.createElement('img');
      img.src = url;
      img.alt = 'post image';
      img.loading = 'lazy';
      img.style.width = '100%';
      img.style.height = '140px';
      img.style.objectFit = 'cover';
      img.style.borderRadius = '12px';
      gallery.append(img);
    }
    card.append(title, meta, content, gallery, footer);
  } else {
    card.append(title, meta, content, footer);
  }

  footer.append(likes, likeBtn);
  return card;
}

async function loadPosts(page, me) {
  const list = qs('posts-list');
  const err = qs('posts-error');
  const pag = qs('pagination');
  clearError(err);
  if (list) list.innerHTML = '';
  setText(pag, '');

  const { resp, data } = await apiJson(API.posts(page));
  if (!resp.ok || !data?.success) {
    showError(err, data?.error || 'Не удалось загрузить посты');
    return;
  }

  const posts = Array.isArray(data.posts) ? data.posts : [];
  for (const p of posts) {
    list?.append(postCard(p, me));
  }
  setText(pag, `Страница ${data.page || page} из ${data.totalPages || 1}`);
}

function initCreatePost(me) {
  const section = qs('create-post-section');
  const form = qs('create-post-form');
  const btn = qs('create-post-btn');
  const err = qs('create-post-error');

  show(section, !!me);
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError(err);
    if (!me) return;

    const fd = new FormData(form);
    const title = String(fd.get('title') || '').trim();
    const content = String(fd.get('content') || '').trim();

    if (!title || !content) {
      return showError(err, 'Заполните заголовок и текст');
    }

    try {
      if (btn) btn.disabled = true;

      const resp = await fetch(API.createPost, {
        method: 'POST',
        credentials: 'include',
        body: fd, // title, content, images[]
      });

      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data?.success) {
        return showError(err, data?.error || 'Не удалось создать пост');
      }

      form.reset();
      await loadPosts(1, me);
    } catch (_e2) {
      showError(err, 'Не удалось отправить запрос. Проверьте сервер.');
    } finally {
      if (btn) btn.disabled = false;
    }
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  let me = null;
  try {
    me = await getMe();
    if (me) localStorage.setItem('authUser', JSON.stringify(me));
    else localStorage.removeItem('authUser');
  } catch {
    me = null;
  }

  renderAuth(me);
  initCreatePost(me);

  const reloadBtn = qs('reload-posts-btn');
  reloadBtn?.addEventListener('click', () => loadPosts(1, me));

  await loadPosts(1, me);
});
