const PROFILE_API_BASE = 'http://localhost:5000/api';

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

function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = String(text);
  return div.innerHTML;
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

function showBox(id, message) {
  const el = qs(id);
  if (!el) return;
  el.textContent = message || '';
  el.style.display = message ? 'block' : 'none';
}

function renderMedia(items) {
  if (!items.length) return '';
  const mediaHtml = items
    .map((raw) => {
      const url = String(raw || '').trim();
      if (!url) return '';
      const safe = escapeHtml(url);
      const lower = url.toLowerCase();
      if (/\.(mp4|webm|mov|mkv)(\?|#|$)/i.test(lower)) {
        return `<video src="${safe}" controls style="max-width:100%;max-height:220px;border-radius:8px;background:#000"></video>`;
      }
      if (/\.(mp3|wav|ogg|m4a)(\?|#|$)/i.test(lower)) {
        return `<audio src="${safe}" controls style="width:100%;max-width:320px"></audio>`;
      }
      return `<img src="${safe}" alt="media" style="max-width:100%;max-height:220px;border-radius:8px;object-fit:cover;border:1px solid rgba(17,24,39,.08)">`;
    })
    .filter(Boolean)
    .join('');

  return mediaHtml ? `<div style="margin-top:10px;display:grid;gap:8px">${mediaHtml}</div>` : '';
}

async function deleteMyPost(postId, userId) {
  if (!postId) return;
  const ok = window.confirm('Удалить этот пост?');
  if (!ok) return;

  const { resp, data } = await apiJson(`${PROFILE_API_BASE}/posts/${encodeURIComponent(postId)}`, {
    method: 'DELETE',
  });
  if (!resp.ok || !data?.success) {
    window.alert(data?.error || 'Не удалось удалить пост');
    return;
  }
  await loadMyPosts(userId);
}

async function editMyPost(postId, userId) {
  if (!postId) return;

  const { resp: getResp, data: getData } = await apiJson(
    `${PROFILE_API_BASE}/posts/${encodeURIComponent(postId)}`
  );
  if (!getResp.ok || !getData?.success || !getData?.post) {
    window.alert('Не удалось загрузить пост для редактирования');
    return;
  }

  const post = getData.post;
  const nextTitle = window.prompt('Новый заголовок', post.title || '');
  if (nextTitle === null) return;
  const nextContent = window.prompt('Новый текст поста', post.content || '');
  if (nextContent === null) return;

  const fd = new FormData();
  fd.append('title', String(nextTitle).trim());
  fd.append('content', String(nextContent).trim());
  fd.append('categoryId', post.categoryId ? String(post.categoryId) : '');
  fd.append('existingImages', JSON.stringify(parseJsonArray(post.images)));
  fd.append('filesToDelete', JSON.stringify([]));
  fd.append(
    'tags',
    Array.isArray(post.Tags) ? post.Tags.map((t) => String(t.name || '').trim()).filter(Boolean).join(', ') : ''
  );

  const { resp: putResp, data: putData } = await apiJson(
    `${PROFILE_API_BASE}/posts/${encodeURIComponent(postId)}`,
    {
      method: 'PUT',
      body: fd,
    }
  );

  if (!putResp.ok || !putData?.success) {
    window.alert(putData?.error || 'Не удалось обновить пост');
    return;
  }
  await loadMyPosts(userId);
}

async function loadMyPosts(userId) {
  const list = qs('my-posts-list');
  const empty = qs('my-posts-empty');
  if (!list || !empty || !userId) return;

  list.innerHTML = '';
  empty.style.display = 'none';

  try {
    const { resp, data } = await apiJson(
      `${PROFILE_API_BASE}/posts?authorId=${encodeURIComponent(userId)}&page=1&limit=20`
    );
    if (!resp.ok || !data?.success) {
      empty.textContent = 'Не удалось загрузить посты';
      empty.style.display = 'block';
      return;
    }

    const posts = Array.isArray(data.posts) ? data.posts : [];
    if (!posts.length) {
      empty.textContent = 'Пока нет постов';
      empty.style.display = 'block';
      return;
    }

    list.innerHTML = posts
      .map((p) => {
        const createdAt = p.createdAt ? new Date(p.createdAt).toLocaleDateString('ru-RU') : '';
        const category = p.category?.name ? ` • ${escapeHtml(p.category.name)}` : '';
        const media = renderMedia(parseJsonArray(p.images));
        return `
          <article class="card" style="padding: 12px">
            <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;flex-wrap:wrap">
              <div style="font-weight: 700">${escapeHtml(p.title || 'Без названия')}</div>
              <div style="display:flex;gap:8px">
                <button type="button" data-edit-post="${p.id}" style="padding:6px 10px;font-size:12px">Редактировать</button>
                <button type="button" data-delete-post="${p.id}" style="padding:6px 10px;font-size:12px;background:#dc2626">Удалить</button>
              </div>
            </div>
            <div class="post-meta" style="margin-top: 4px">${createdAt}${category}</div>
            <div style="margin-top: 8px; white-space: pre-wrap">${escapeHtml(String(p.content || '').slice(0, 220))}${
          String(p.content || '').length > 220 ? '...' : ''
        }</div>
            ${media}
          </article>
        `;
      })
      .join('');

    list.querySelectorAll('[data-delete-post]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const postId = Number(btn.getAttribute('data-delete-post'));
        btn.disabled = true;
        try {
          await deleteMyPost(postId, userId);
        } finally {
          btn.disabled = false;
        }
      });
    });

    list.querySelectorAll('[data-edit-post]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const postId = Number(btn.getAttribute('data-edit-post'));
        btn.disabled = true;
        try {
          await editMyPost(postId, userId);
        } finally {
          btn.disabled = false;
        }
      });
    });
  } catch {
    empty.textContent = 'Не удалось загрузить посты';
    empty.style.display = 'block';
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  // load profile
  const { resp, data } = await apiJson(`${PROFILE_API_BASE}/profile/me`);
  if (!resp.ok || !data?.success) {
    window.location.href = './login.html';
    return;
  }

  const me = data.user;
  setText(qs('username'), me.username);
  setText(qs('email'), me.email);
  const usernameInput = qs('username-input');
  if (usernameInput) usernameInput.value = me.username || '';
  await loadMyPosts(me.id);

  const avatar = qs('avatar');
  if (avatar) {
    avatar.src = avatarUrl(me.avatar);
    avatar.onerror = () => {
      avatar.onerror = null;
      avatar.src = '/uploads/default-avatar.svg';
    };
  }

  const form = qs('avatar-form');
  const submitBtn = qs('avatar-submit');
  const usernameForm = qs('username-form');
  const usernameSubmit = qs('username-submit');

  function syncHeaderUser(updatedUser) {
    const menuName = document.querySelector('.user-menu .username');
    const menuAvatar = document.querySelector('.user-menu .avatar');
    if (menuName && updatedUser?.username) menuName.textContent = updatedUser.username;
    if (menuAvatar && updatedUser?.avatar) menuAvatar.src = avatarUrl(updatedUser.avatar);
  }

  usernameForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    showBox('username-error', '');
    showBox('username-success', '');

    const value = String(qs('username-input')?.value || '').trim();
    if (!value) {
      showBox('username-error', 'Введите ник');
      return;
    }
    if (value.length < 3 || value.length > 32) {
      showBox('username-error', 'Ник должен быть от 3 до 32 символов');
      return;
    }

    try {
      if (usernameSubmit) usernameSubmit.disabled = true;
      const { resp: uResp, data: uData } = await apiJson(`${PROFILE_API_BASE}/profile/username`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: value }),
      });

      if (!uResp.ok || !uData?.success) {
        showBox('username-error', uData?.error || 'Не удалось обновить ник');
        return;
      }

      const updatedUser = uData.user;
      setText(qs('username'), updatedUser.username);
      if (usernameInput) usernameInput.value = updatedUser.username || '';
      syncHeaderUser(updatedUser);
      showBox('username-success', 'Ник обновлён');
      await loadMyPosts(updatedUser.id);
    } finally {
      if (usernameSubmit) usernameSubmit.disabled = false;
    }
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    showBox('avatar-error', '');
    showBox('avatar-success', '');

    const file = qs('avatar-file')?.files?.[0];
    if (!file) {
      showBox('avatar-error', 'Выберите файл');
      return;
    }

    const fd = new FormData();
    fd.append('avatar', file);

    try {
      if (submitBtn) submitBtn.disabled = true;
      const resp2 = await fetch(`${PROFILE_API_BASE}/profile/avatar`, {
        method: 'POST',
        credentials: 'include',
        body: fd,
      });
      const data2 = await resp2.json().catch(() => null);
      if (!resp2.ok || !data2?.success) {
        showBox('avatar-error', data2?.error || 'Не удалось загрузить аватар');
        return;
      }

      const u = data2.user;
      if (avatar) avatar.src = avatarUrl(u.avatar);
      syncHeaderUser(u);
      showBox('avatar-success', 'Аватар обновлён');
      await loadMyPosts(u.id);
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
});

