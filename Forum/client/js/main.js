const API_BASE = 'http://localhost:5000/api';

// Глобальные переменные
let currentPage = 1;
let totalPages = 1;
let currentPostId = null;
let currentMediaFiles = [];
let filesToDelete = [];
let newFiles = [];
let currentSearch = '';
let currentTag = '';
let currentCategoryId = '';
let followedUserIds = new Set();
let followedCategoryIds = new Set();
let followedTagIds = new Set();

function avatarUrl(avatar) {
  const raw = String(avatar || '').trim();
  if (!raw) return '/uploads/default-avatar.svg';
  if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('data:')) return raw;
  if (raw.startsWith('/uploads/')) return raw;
  // совместимость со старыми значениями
  if (raw === 'default-avatar.png') return '/uploads/default-avatar.svg';
  return `/uploads/${raw}`;
}

function normalizeImages(images) {
  if (!images) return [];
  if (Array.isArray(images)) return images;
  try {
    const parsed = JSON.parse(images);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// Проверка авторизации
async function checkAuth() {
  try {
    const response = await fetch(`${API_BASE}/auth/me`, {
      credentials: 'include',
    });
    const data = await response.json();
    return data.success ? data.user : null;
  } catch (error) {
    console.error('Auth check error:', error);
    return null;
  }
}

// Обновление шапки
async function updateHeader() {
  const user = await checkAuth();
  window.currentUser = user;

  const authButtons = document.querySelector('.auth-buttons');
  const userMenu = document.querySelector('.user-menu');

  if (user) {
    if (authButtons) authButtons.style.display = 'none';
    if (userMenu) {
      userMenu.style.display = 'flex';
      const usernameSpan = userMenu.querySelector('.username');
      const avatarImg = userMenu.querySelector('.avatar');
      if (usernameSpan) usernameSpan.textContent = user.username;
      if (avatarImg) avatarImg.src = avatarUrl(user.avatar);
    }
  } else {
    if (authButtons) authButtons.style.display = 'flex';
    if (userMenu) userMenu.style.display = 'none';
  }
}

// Выход
async function logout() {
  try {
    const response = await fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
    const data = await response.json();
    if (data.success) window.location.href = '/index.html';
  } catch (error) {
    console.error(error);
  }
}

async function refreshSubscriptionsState() {
  followedUserIds = new Set();
  followedCategoryIds = new Set();
  followedTagIds = new Set();

  if (!window.currentUser) return;
  try {
    const resp = await fetch(`${API_BASE}/subscriptions`, { credentials: 'include' });
    const data = await resp.json();
    if (!data?.success) return;

    for (const u of Array.isArray(data.users) ? data.users : []) followedUserIds.add(Number(u.id));
    for (const c of Array.isArray(data.categories) ? data.categories : []) followedCategoryIds.add(Number(c.id));
    for (const t of Array.isArray(data.tags) ? data.tags : []) followedTagIds.add(Number(t.id));
  } catch {
    // ignore
  }
}

async function toggleSubscription(kind, id) {
  if (!window.currentUser) {
    window.location.href = '/login.html';
    return false;
  }
  try {
    const resp = await fetch(`${API_BASE}/subscriptions/${kind}/${encodeURIComponent(id)}`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    });
    const data = await resp.json().catch(() => null);
    return !!data?.success;
  } catch {
    return false;
  }
}

// Загрузка постов
async function loadPosts(page = 1) {
  try {
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', '10');
    if (currentSearch) params.set('q', currentSearch);
    if (currentTag) params.set('tag', currentTag);
    if (currentCategoryId) params.set('categoryId', currentCategoryId);

    const response = await fetch(`${API_BASE}/posts?${params.toString()}`, {
      credentials: 'include',
    });
    const data = await response.json();

    if (data.success) {
      totalPages = data.totalPages || 1;
      currentPage = page;
      renderPosts(data.posts);
      renderPagination();
    } else {
      showError('Ошибка загрузки постов');
    }
  } catch (error) {
    console.error(error);
    showError('Ошибка загрузки постов');
  }
}

// Рендер постов
function renderPosts(posts) {
  const container = document.getElementById('posts-list');
  if (!container) return;

  if (!posts || posts.length === 0) {
    container.innerHTML = '<div class="empty-state">Пока нет постов. Будьте первым!</div>';
    return;
  }

  container.innerHTML = posts
    .map((post) => {
      const images = normalizeImages(post.images);
      const createdAt = post.createdAt ? new Date(post.createdAt).toLocaleDateString('ru-RU') : '';
      const likesArr = (() => {
        try {
          return JSON.parse(post.likes || '[]');
        } catch {
          return [];
        }
      })();
      const userLiked = window.currentUser ? likesArr.includes(window.currentUser.id) : false;
      return `
    <article class="post-card">
      <h2 class="post-title">${escapeHtml(post.title || '')}</h2>

      <div class="post-meta post-meta-row">
        <div class="post-author">
          <img src="${avatarUrl(post.author?.avatar)}" onerror="this.onerror=null;this.src='/uploads/default-avatar.svg';" alt="${escapeHtml(
        post.author?.username || 'Пользователь'
      )}">
          <span>${escapeHtml(post.author?.username || 'Удалён')}</span>
          ${
            window.currentUser && post.author?.id && window.currentUser.id !== post.author.id
              ? `<button type="button" class="follow-pill ${followedUserIds.has(Number(post.author.id)) ? 'is-active' : ''}" data-follow-user="${post.author.id}">
                  ${followedUserIds.has(Number(post.author.id)) ? 'Подписан' : 'Подписаться'}
                </button>`
              : ''
          }
        </div>
        <div class="post-date">${createdAt}</div>
        ${
          window.currentUser && window.currentUser.id === post.author?.id
            ? `
          <div class="post-actions">
            <button class="action-btn edit-btn" onclick="openEditPostModal(${post.id})">✏️ Редактировать</button>
            <button class="action-btn delete-btn" onclick="deletePost(${post.id})">🗑️ Удалить</button>
          </div>
        `
            : ''
        }
      </div>

      <div class="post-excerpt">
        ${escapeHtml(post.content || '').substring(0, 300)}${(post.content || '').length > 300 ? '...' : ''}
      </div>
      ${post.category
        ? `<div class="post-meta">Категория: <b>${escapeHtml(post.category.name)}</b>
             <button type="button" class="follow-pill ${followedCategoryIds.has(Number(post.category.id)) ? 'is-active' : ''}" data-follow-category="${post.category.id}">
               ${followedCategoryIds.has(Number(post.category.id)) ? 'Подписан' : 'Подписаться'}
             </button>
           </div>`
        : ''}
      ${Array.isArray(post.Tags) && post.Tags.length > 0
  ? `<div class="post-tags">
      ${post.Tags.map(t => `<button type="button" class="tag tag-btn" data-tag-id="${t.id || ''}" data-tag="${escapeHtml(t.name)}">#${escapeHtml(t.name)}</button>`).join('')}
    </div>`
  : ''
}

      ${
        images.length > 0
          ? `
        <div class="post-images">
          ${images
            .map(
              (img) => `
            <img src="${img}" alt="Изображение" onclick="window.open('${img}', '_blank')">
          `
            )
            .join('')}
        </div>
      `
          : ''
      }

     <div class="post-footer">
  <div class="post-stats">
    <button class="like-btn ${userLiked ? 'liked' : ''}" onclick="toggleLike(${post.id})">
      ${userLiked ? '💙' : '🤍'} ${post.likesCount || likesArr.length || 0}
    </button>
  </div>

  <div class="post-stats">
    <button class="comment-btn" onclick="toggleComments(${post.id})">
      💬 ${post.commentsCount || 0}
    </button>
  </div>
</div>
    </article>
  `;
    })
    .join('');

  // click tags for filtering
  container.querySelectorAll('.tag-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentTag = btn.dataset.tag || '';
      currentPage = 1;
      loadPosts(1);
      loadTagsCloud();
    });
  });

  container.querySelectorAll('[data-follow-user]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.getAttribute('data-follow-user'));
      if (!id) return;
      btn.disabled = true;
      const ok = await toggleSubscription('users', id);
      if (ok) {
        await refreshSubscriptionsState();
        await loadPosts(currentPage);
      }
      btn.disabled = false;
    });
  });

  container.querySelectorAll('[data-follow-category]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.getAttribute('data-follow-category'));
      if (!id) return;
      btn.disabled = true;
      const ok = await toggleSubscription('categories', id);
      if (ok) {
        await refreshSubscriptionsState();
        await loadPosts(currentPage);
        await loadCategories();
      }
      btn.disabled = false;
    });
  });

  container.querySelectorAll('.tag-btn[data-tag-id]').forEach((btn) => {
    btn.addEventListener('contextmenu', async (e) => {
      // Правая кнопка мыши на теге: подписка/отписка
      e.preventDefault();
      const id = Number(btn.getAttribute('data-tag-id'));
      if (!id) return;
      const ok = await toggleSubscription('tags', id);
      if (ok) {
        await refreshSubscriptionsState();
        await loadTagsCloud();
      }
    });
  });
}



// ГЛОБАЛЬНО


// открыть комменты
function toggleComments(postId) {
  currentPostId = postId;
  window.replyToCommentId = null;
  const input = document.getElementById('modalCommentInput');
  if (input) input.placeholder = 'Написать комментарий...';

  const modal = document.getElementById('commentsModal');
  modal.classList.remove('hidden');

  loadModalComments(postId);
}

// закрыть
function closeComments() {
  document.getElementById('commentsModal').classList.add('hidden');
}

// загрузка комментов
async function loadModalComments(postId) {
  try {
    const res = await fetch(`${API_BASE}/posts/${postId}/comments`, { credentials: 'include' });

    const data = await res.json();

    const container = document.getElementById('modalCommentsList');

    const comments = Array.isArray(data.comments) ? data.comments : [];

    if (!comments || comments.length === 0) {
      container.innerHTML = '<div>Нет комментариев</div>';
      return;
    }

    const renderNode = (c, depth = 0) => {
      const pad = Math.min(28, depth * 14);
      const author = c.User?.username || 'user';
      const avatar = avatarUrl(c.User?.avatar);
      const liked = !!c.userLiked;
      const replies = Array.isArray(c.replies) ? c.replies : [];
      return `
        <div class="comment" style="margin-left:${pad}px">
          <div style="display:flex; gap:10px; align-items:flex-start">
            <img src="${avatar}" onerror="this.onerror=null;this.src='/uploads/default-avatar.svg';" alt="${escapeHtml(author)}" style="width:28px;height:28px;border-radius:999px;object-fit:cover">
            <div style="flex:1">
              <div><b>${escapeHtml(author)}</b></div>
              <div style="margin-top:4px">${escapeHtml(c.content || '')}</div>
              <div style="display:flex; gap:10px; margin-top:8px; align-items:center">
                <button class="like-btn ${liked ? 'liked' : ''}" data-like-comment="${c.id}" type="button">
                  ${liked ? '💙' : '🤍'} ${c.likesCount || 0}
                </button>
                <button class="reply-btn" data-reply-comment="${c.id}" type="button">Ответить</button>
              </div>
            </div>
          </div>
        </div>
        ${replies.map(r => renderNode(r, depth + 1)).join('')}
      `;
    };

    container.innerHTML = comments.map((c) => renderNode(c, 0)).join('');

    // Like handlers
    container.querySelectorAll('[data-like-comment]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!window.currentUser) {
          window.location.href = '/login.html';
          return;
        }
        const id = btn.getAttribute('data-like-comment');
        await fetch(`${API_BASE}/posts/comments/${encodeURIComponent(id)}/like`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
        });
        loadModalComments(currentPostId);
        loadPosts(currentPage);
      });
    });

    // Reply handlers
    container.querySelectorAll('[data-reply-comment]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-reply-comment');
        window.replyToCommentId = id ? Number(id) : null;
        const input = document.getElementById('modalCommentInput');
        if (input) {
          input.placeholder = `Ответить...`;
          input.focus();
        }
      });
    });

  } catch (e) {
    console.error(e);
  }
}

    

// отправка
async function sendModalComment() {
  const input = document.getElementById('modalCommentInput');
  const content = input.value.trim();

  if (!content) return;

  try {
    const res = await fetch(`${API_BASE}/posts/${currentPostId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ content, parentId: window.replyToCommentId || null })
    });

    const data = await res.json();

    input.value = '';
    window.replyToCommentId = null;
    input.placeholder = 'Написать комментарий...';
    loadModalComments(currentPostId);

  } catch (e) {
    console.error(e);
  }
  loadPosts();
}
// Пагинация
function renderPagination() {
  const container = document.getElementById('pagination');
  if (!container) return;

  if (totalPages <= 1) {
    container.innerHTML = '';
    return;
  }

  let buttons = '';
  buttons += `<button class="page-btn" onclick="loadPosts(${currentPage - 1})" ${
    currentPage === 1 ? 'disabled' : ''
  }>←</button>`;

  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || (i >= currentPage - 2 && i <= currentPage + 2)) {
      buttons += `<button class="page-btn ${i === currentPage ? 'active' : ''}" onclick="loadPosts(${i})">${i}</button>`;
    } else if (i === currentPage - 3 || i === currentPage + 3) {
      buttons += `<span class="page-dots">...</span>`;
    }
  }

  buttons += `<button class="page-btn" onclick="loadPosts(${currentPage + 1})" ${
    currentPage === totalPages ? 'disabled' : ''
  }>→</button>`;
  container.innerHTML = buttons;
}

// Лайк поста
async function toggleLike(postId) {
  try {
    const response = await fetch(`${API_BASE}/posts/${postId}/like`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    });

    const data = await response.json();
    if (data.success) {
      loadPosts(currentPage);
    } else if (data.error === 'Not authorized') {
      window.location.href = '/login.html';
    } else {
      showError(data.error || 'Не удалось поставить лайк');
    }
  } catch (error) {
    console.error('Like error:', error);
    showError('Ошибка при лайке');
  }
}

// Открыть модальное окно для создания поста
function openCreatePostModal() {
  currentPostId = null;
  document.getElementById('modal-title').textContent = 'Создать дискуссию';
  document.getElementById('post-form').reset();
  document.getElementById('post-id').value = '';
  document.getElementById('current-media').style.display = 'none';
  document.getElementById('media-preview').innerHTML = '';
  currentMediaFiles = [];
  filesToDelete = [];
  newFiles = [];
  const newFilesPreview = document.getElementById('new-files-preview');
  if (newFilesPreview) newFilesPreview.innerHTML = '';
  const newMediaSection = document.getElementById('new-media-section');
  if (newMediaSection) newMediaSection.style.display = 'none';
  document.getElementById('post-modal').style.display = 'flex';
}

// Открыть модальное окно для редактирования поста
async function openEditPostModal(postId) {
  try {
    const response = await fetch(`${API_BASE}/posts/${postId}`, {
      credentials: 'include',
    });
    const data = await response.json();

    if (data.success) {
      currentPostId = postId;
      document.getElementById('modal-title').textContent = 'Редактировать дискуссию';
      document.getElementById('post-title').value = data.post.title || '';
      document.getElementById('post-content').value = data.post.content || '';
      document.getElementById('post-id').value = postId;
      const categorySelect = document.getElementById('post-category');
      if (categorySelect) categorySelect.value = data.post.categoryId ? String(data.post.categoryId) : '';

      if (Array.isArray(data.post.Tags)) {
  const tagsString = data.post.Tags.map(t => t.name).join(', ');
  const tagsInput = document.getElementById('post-tags');
  if (tagsInput) tagsInput.value = tagsString;
}

      // Загружаем текущие медиафайлы
      currentMediaFiles = normalizeImages(data.post.images || []);
      filesToDelete = [];
      newFiles = [];

      if (currentMediaFiles.length > 0) {
        showMediaPreview(currentMediaFiles, 'current');
        document.getElementById('current-media').style.display = 'block';
      } else {
        document.getElementById('current-media').style.display = 'none';
      }

      const newFilesPreview = document.getElementById('new-files-preview');
      if (newFilesPreview) newFilesPreview.innerHTML = '';
      const newMediaSection = document.getElementById('new-media-section');
      if (newMediaSection) newMediaSection.style.display = 'none';

      document.getElementById('post-modal').style.display = 'flex';
    }
  } catch (error) {
    console.error('Load post for edit error:', error);
    showError('Не удалось загрузить пост для редактирования');
  }
}

// Показать предпросмотр медиафайлов
function showMediaPreview(files, type = 'current') {
  const container = document.getElementById('media-preview');
  container.innerHTML = '';

  files.forEach((file, index) => {
    const mediaItem = document.createElement('div');
    mediaItem.className = 'media-item';

    // Определяем тип файла по расширению или URL
    const isVideo = file.match(/\.(mp4|webm)$/i) || file.includes('video');
    const isAudio = file.match(/\.(mp3|wav)$/i) || file.includes('audio');
    const isImage = !isVideo && !isAudio;

    if (isVideo) {
      mediaItem.innerHTML = `
        <video src="${file}" controls></video>
        <button class="remove-media" data-index="${index}" data-type="${type}">×</button>
      `;
    } else if (isAudio) {
      mediaItem.innerHTML = `
        <audio src="${file}" controls></audio>
        <button class="remove-media" data-index="${index}" data-type="${type}">×</button>
      `;
    } else if (isImage) {
      mediaItem.innerHTML = `
        <img src="${file}" alt="media">
        <button class="remove-media" data-index="${index}" data-type="${type}">×</button>
      `;
    }

    container.appendChild(mediaItem);
  });

  // Навешиваем обработчики на кнопки удаления
  document.querySelectorAll('.remove-media').forEach((btn) => {
    btn.addEventListener('click', () => {
      const index = parseInt(btn.dataset.index, 10);
      const mediaType = btn.dataset.type;
      removeMediaItem(index, mediaType);
    });
  });
}

// Удалить медиафайл
function removeMediaItem(index, type) {
  if (type === 'current') {
    // Помечаем файл на удаление
    const fileUrl = currentMediaFiles[index];
    if (fileUrl) filesToDelete.push(fileUrl);
    currentMediaFiles.splice(index, 1);
    showMediaPreview(currentMediaFiles, 'current');
  } else if (type === 'new') {
    // Удаляем из новых файлов
    newFiles.splice(index, 1);
    showNewFilesPreview();
  }

  if (currentMediaFiles.length === 0 && newFiles.length === 0) {
    document.getElementById('current-media').style.display = 'none';
  }
  const newMediaSection = document.getElementById('new-media-section');
  if (newMediaSection && newFiles.length === 0) newMediaSection.style.display = 'none';
}

// Показать превью новых файлов
function showNewFilesPreview() {
  const container = document.getElementById('new-files-preview');
  if (!container) return;

  container.innerHTML = '';

  newFiles.forEach((file, index) => {
    const mediaItem = document.createElement('div');
    mediaItem.className = 'media-item';

    const url = URL.createObjectURL(file);
    const isVideo = file.type.startsWith('video/');
    const isAudio = file.type.startsWith('audio/');

    if (isVideo) {
      mediaItem.innerHTML = `
        <video src="${url}" controls></video>
        <button class="remove-media" data-index="${index}" data-type="new">×</button>
      `;
    } else if (isAudio) {
      mediaItem.innerHTML = `
        <audio src="${url}" controls></audio>
        <button class="remove-media" data-index="${index}" data-type="new">×</button>
      `;
    } else {
      mediaItem.innerHTML = `
        <img src="${url}" alt="preview">
        <button class="remove-media" data-index="${index}" data-type="new">×</button>
      `;
    }

    container.appendChild(mediaItem);
  });

  // Навешиваем обработчики на новые кнопки
  document.querySelectorAll('.remove-media[data-type="new"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const index = parseInt(btn.dataset.index, 10);
      removeMediaItem(index, 'new');
    });
  });
}

// Обработка выбора файлов
function handleFileSelect(event) {
  const files = Array.from(event.target.files || []);
  newFiles.push(...files);
  showNewFilesPreview();

  if (newFiles.length > 0) {
    const section = document.getElementById('new-media-section');
    if (section) section.style.display = 'block';
    document.getElementById('current-media').style.display = 'block';
  }
}

// Отправить пост (создать или обновить)
async function submitPost(event) {
  event.preventDefault();

  const title = document.getElementById('post-title').value;
  const content = document.getElementById('post-content').value;
  const postId = document.getElementById('post-id').value;
  const formData = new FormData();
  formData.append('title', title);
  formData.append('content', content);
  const categoryId = document.getElementById('post-category')?.value || '';
  formData.append('categoryId', categoryId);
  formData.append('existingImages', JSON.stringify(currentMediaFiles));
  formData.append('filesToDelete', JSON.stringify(filesToDelete));
  const tagsValue = document.getElementById('post-tags')?.value || '';
  if (tagsValue) formData.append('tags', tagsValue);

  // Добавляем новые файлы
  for (let i = 0; i < newFiles.length; i++) {
    formData.append('images', newFiles[i]);
  }

  try {
    let url = `${API_BASE}/posts`;
    let method = 'POST';
    if (postId) {
      url = `${API_BASE}/posts/${postId}`;
      method = 'PUT';
    }

    const response = await fetch(url, {
      method,
      credentials: 'include',
      body: formData,
    });
    const data = await response.json();

    if (data.success) {
      closeModal();
      loadPosts(currentPage);
      showSuccess('Пост успешно сохранён!');
    } else {
      showError(data.error || 'Ошибка при сохранении поста');
    }
  } catch (error) {
    console.error('Submit post error:', error);
    showError('Ошибка при сохранении поста');
  }
}

// Удалить пост
async function deletePost(postId) {
  if (!confirm('Вы уверены, что хотите удалить этот пост?')) return;
  try {
    const response = await fetch(`${API_BASE}/posts/${postId}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    const data = await response.json();
    if (data.success) {
      loadPosts(currentPage);
      showSuccess('Пост удалён');
    } else {
      showError(data.error || 'Ошибка при удалении');
    }
  } catch (error) {
    console.error('Delete post error:', error);
    showError('Ошибка при удалении поста');
  }
}

// Закрыть модальное окно
function closeModal() {
  document.getElementById('post-modal').style.display = 'none';
  document.getElementById('post-form').reset();
  currentPostId = null;
  currentMediaFiles = [];
  filesToDelete = [];
  newFiles = [];

  // Очищаем превью
  const mediaPreview = document.getElementById('media-preview');
  const newFilesPreview = document.getElementById('new-files-preview');
  if (mediaPreview) mediaPreview.innerHTML = '';
  if (newFilesPreview) newFilesPreview.innerHTML = '';

  document.getElementById('current-media').style.display = 'none';
  const newMediaSection = document.getElementById('new-media-section');
  if (newMediaSection) newMediaSection.style.display = 'none';
}

function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function showError(message) {
  const errorDiv = document.getElementById('error-message');
  if (errorDiv) {
    errorDiv.textContent = message;
    errorDiv.style.backgroundColor = '#f44336';
    errorDiv.style.display = 'block';
    setTimeout(() => {
      errorDiv.style.display = 'none';
    }, 3000);
  } else {
    alert(message);
  }
}

// Показать сообщение об успехе
function showSuccess(message) {
  const errorDiv = document.getElementById('error-message');
  if (errorDiv) {
    errorDiv.textContent = message;
    errorDiv.style.backgroundColor = '#4caf50';
    errorDiv.style.display = 'block';
    setTimeout(() => {
      errorDiv.style.display = 'none';
      errorDiv.style.backgroundColor = '#f44336';
    }, 3000);
  }
}

async function loadCategories() {
  try {
    const res = await fetch(`${API_BASE}/categories`);
    const data = await res.json();
    if (!data.success) return;

    // modal select
    const select = document.getElementById('post-category');
    if (select) {
      select.innerHTML = `<option value="">Выберите категорию</option>` +
        data.categories
          .map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`)
          .join('');
    }

    // sidebar list
    const list = document.getElementById('categories-list');
    if (list) {
      list.innerHTML =
        `<li><a href="#" data-category="">Все дискуссии</a><span class="category-count"></span></li>` +
        data.categories
          .map(
            (c) =>
              `<li>
                 <a href="#" data-category="${c.id}">${escapeHtml(c.name)}</a>
                 <button type="button" class="follow-pill ${followedCategoryIds.has(Number(c.id)) ? 'is-active' : ''}" data-follow-category-item="${c.id}">
                   ${followedCategoryIds.has(Number(c.id)) ? 'Подписан' : 'Подписаться'}
                 </button>
               </li>`
          )
          .join('');

      list.querySelectorAll('a[data-category]').forEach((a) => {
        a.addEventListener('click', (e) => {
          e.preventDefault();
          currentCategoryId = a.dataset.category || '';
          currentPage = 1;
          loadPosts(1);
        });
      });

      list.querySelectorAll('[data-follow-category-item]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = Number(btn.getAttribute('data-follow-category-item'));
          if (!id) return;
          btn.disabled = true;
          const ok = await toggleSubscription('categories', id);
          if (ok) {
            await refreshSubscriptionsState();
            await loadCategories();
          }
          btn.disabled = false;
        });
      });
    }
  } catch {
    // ignore
  }
}

async function loadTagsCloud() {
  try {
    const res = await fetch(`${API_BASE}/tags?limit=20`);
    const data = await res.json();
    if (!data.success) return;
    const cloud = document.getElementById('tags-cloud');
    if (!cloud) return;

    cloud.innerHTML = data.tags
      .map((t) => {
        const active = currentTag && currentTag === t.name;
        const followed = followedTagIds.has(Number(t.id));
        return `<span class="tag-row">
          <button type="button" class="tag tag-btn ${active ? 'tag-active' : ''} ${followed ? 'tag-followed' : ''}" data-tag-id="${t.id}" data-tag="${escapeHtml(
            t.name
          )}">#${escapeHtml(t.name)} <span class="post-meta" style="margin-left:6px">(${t.postsCount})</span></button>
          <button type="button" class="follow-pill ${followed ? 'is-active' : ''}" data-follow-tag="${t.id}">
            ${followed ? 'Подписан' : 'Подписаться'}
          </button>
        </span>`;
      })
      .join('');

    cloud.querySelectorAll('.tag-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentTag = btn.dataset.tag || '';
        currentPage = 1;
        loadPosts(1);
        loadTagsCloud();
      });
    });

    cloud.querySelectorAll('[data-follow-tag]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.getAttribute('data-follow-tag'));
        if (!id) return;
        btn.disabled = true;
        const ok = await toggleSubscription('tags', id);
        if (ok) {
          await refreshSubscriptionsState();
          await loadTagsCloud();
        }
        btn.disabled = false;
      });
    });
  } catch {
    // ignore
  }
}

// Инициализация
document.addEventListener('DOMContentLoaded', async () => {
  console.log('DOM loaded');

  // Получаем текущего пользователя
  window.currentUser = await checkAuth();

  // Обновляем шапку
  await updateHeader();
  await refreshSubscriptionsState();

  // Загружаем посты только на странице ленты
  if (document.getElementById('posts-list')) {
    await loadCategories();
    await loadTagsCloud();
    await loadPosts(1);
  }

  // Навешиваем обработчики
  const createBtn = document.getElementById('create-post-btn');
  if (createBtn) {
    createBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (window.currentUser) {
        openCreatePostModal();
      } else {
        window.location.href = '/login.html';
      }
    });
  }

  // Модалка поста нужна только на index.html
  if (document.getElementById('post-modal')) {
    const modalClose = document.querySelector('.modal-close');
    if (modalClose) {
      modalClose.addEventListener('click', closeModal);
    }

    const modalCancel = document.getElementById('modal-cancel');
    if (modalCancel) {
      modalCancel.addEventListener('click', closeModal);
    }

    const postForm = document.getElementById('post-form');
    if (postForm) {
      postForm.addEventListener('submit', submitPost);
    }

    // Закрытие модального окна при клике вне его
    const modal = document.getElementById('post-modal');
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          closeModal();
        }
      });
    }
  }

  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      logout();
    });
  }

  // search
  const searchInput = document.getElementById('search-input');
  const searchBtn = document.getElementById('search-btn');
  const doSearch = () => {
    currentSearch = String(searchInput?.value || '').trim();
    currentPage = 1;
    loadPosts(1);
  };
  searchBtn?.addEventListener('click', (e) => {
    e.preventDefault();
    doSearch();
  });
  searchInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      doSearch();
    }
  });
});

window.api = { checkAuth, logout };
window.loadPosts = loadPosts;
window.toggleLike = toggleLike;
window.openEditPostModal = openEditPostModal;
window.deletePost = deletePost;
window.removeMediaItem = removeMediaItem;

