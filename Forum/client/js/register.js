function showError(message) {
  const el = document.getElementById('form-error');
  if (!el) return;
  el.textContent = message || 'Ошибка';
  el.style.display = 'block';
}

function clearError() {
  const el = document.getElementById('form-error');
  if (!el) return;
  el.textContent = '';
  el.style.display = 'none';
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('register-form');
  const submitBtn = document.getElementById('submit-btn');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError();

    const fd = new FormData(form);
    const username = String(fd.get('username') || '').trim();
    const email = String(fd.get('email') || '').trim();
    const password = String(fd.get('password') || '');
    const confirmPassword = String(fd.get('confirm_password') || '');

    if (!username) return showError('Введите имя пользователя');
    if (!isValidEmail(email)) return showError('Введите корректный email');
    if (password.length < 6) return showError('Пароль должен быть минимум 6 символов');
    if (password !== confirmPassword) return showError('Пароли не совпадают');

    try {
      if (submitBtn) submitBtn.disabled = true;

      const resp = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ username, email, password }),
      });

      const data = await resp.json().catch(() => null);

      if (!resp.ok || !data?.success) {
        return showError(data?.error || 'Ошибка регистрации');
      }

      window.location.href = './login.html';
    } catch (_err) {
      showError('Не удалось отправить запрос. Проверьте сервер.');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
});
