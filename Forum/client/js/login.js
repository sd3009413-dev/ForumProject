document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('login-form');
  const errorBox = document.getElementById('form-error');

  form.addEventListener('submit', async (e) => {
    e.preventDefault(); // ❗ ОТКЛЮЧАЕМ стандартную отправку

    const email = form.email.value;
    const password = form.password.value;

    errorBox.style.display = 'none';
    errorBox.textContent = '';

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include', // 🔥 важно для cookie
        body: JSON.stringify({ email, password })
      });

      const data = await res.json();

      if (!data.success) {
        errorBox.textContent = data.error || 'Ошибка входа';
        errorBox.style.display = 'block';
        return;
      }

      // ✅ УСПЕХ → редирект
      window.location.href = '/index.html';

    } catch (err) {
      console.error(err);
      errorBox.textContent = 'Ошибка сети';
      errorBox.style.display = 'block';
    }
  });
});