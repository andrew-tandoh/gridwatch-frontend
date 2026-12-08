document.addEventListener('DOMContentLoaded', () => {
  // If already logged in, redirect to feed
  if (getUser()) {
    location.href = 'index.html';
    return;
  }

  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(loginForm);
      const body = {
        email: fd.get('email'),
        password: fd.get('password')
      };
      await handleSubmit('/auth/login flow', async () => {
        const { user, token } = await api.login(body);
        setAuth(user, token);
        location.href = 'index.html';
      });
    });
  }

  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(registerForm);
      const body = {
        full_name: fd.get('full_name'),
        email: fd.get('email'),
        password: fd.get('password'),
        city: fd.get('city') || null,
        suburb: fd.get('suburb') || null,
        backup_setup: fd.get('backup_setup') || 'none'
      };
      await handleSubmit('register', async () => {
        const { user, token } = await api.register(body);
        setAuth(user, token);
        location.href = 'index.html';
      });
    });
  }
});

async function handleSubmit(label, fn) {
  const errorBox = document.getElementById('errorBox');
  errorBox.innerHTML = '';
  try {
    await fn();
  } catch (err) {
    errorBox.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
  }
}