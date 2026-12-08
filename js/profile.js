// ---------- Auth guard + nav ----------
function renderNav() {
  const user = getUser();
  const adminLink = document.getElementById('adminLink');
  const navUser = document.getElementById('navUser');
  if (user) {
    navUser.textContent = user.full_name || user.email;
    if (user.role === 'admin') adminLink.style.display = 'inline';
  }
  document.getElementById('logoutLink').style.display = 'inline';
  document.getElementById('logoutLink').addEventListener('click', (e) => {
    e.preventDefault();
    clearAuth();
    location.href = 'index.html';
  });
}

function backupLabel(s) {
  return {
    inverter: 'Inverter',
    solar: 'Solar',
    power_bank: 'Power Bank',
    none: 'None'
  }[s] || 'None';
}

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString();
}

// ---------- Load and render profile ----------
async function loadProfile() {
  const errorBox = document.getElementById('errorBox');
  errorBox.innerHTML = '';
  try {
    const { user } = await api.getProfile();

    document.getElementById('viewName').textContent = user.full_name || '(no name)';
    document.getElementById('viewRole').textContent = user.role === 'admin' ? 'Admin' : 'User';
    document.getElementById('viewRole').className =
      'badge ' + (user.role === 'admin' ? 'verified' : 'status-on');
    document.getElementById('viewEmail').textContent = user.email;
    document.getElementById('viewLocation').textContent =
      [user.suburb, user.city].filter(Boolean).join(', ') || '—';
    document.getElementById('viewBackup').textContent = backupLabel(user.backup_setup);
    document.getElementById('viewJoined').textContent = formatDate(user.created_at);
    document.getElementById('viewUpdated').textContent = formatDate(user.updated_at);

    // Pre-fill the edit form
    const form = document.getElementById('editForm');
    form.full_name.value = user.full_name || '';
    form.city.value = user.city || '';
    form.suburb.value = user.suburb || '';
    form.backup_setup.value = user.backup_setup || 'none';
  } catch (err) {
    errorBox.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
  }
}

// ---------- Wire up ----------
document.addEventListener('DOMContentLoaded', () => {
  if (!getUser()) {
    location.href = 'login.html';
    return;
  }
  renderNav();
  loadProfile();

  const viewCard = document.getElementById('viewCard');
  const editCard = document.getElementById('editCard');
  const editForm = document.getElementById('editForm');
  const errorBox = document.getElementById('errorBox');
  const successBox = document.getElementById('successBox');

  document.getElementById('editBtn').addEventListener('click', () => {
    errorBox.innerHTML = '';
    successBox.innerHTML = '';
    viewCard.style.display = 'none';
    editCard.style.display = 'block';
  });

  document.getElementById('cancelBtn').addEventListener('click', () => {
    editCard.style.display = 'none';
    viewCard.style.display = 'block';
    loadProfile(); // reset form to server values
  });

  editForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorBox.innerHTML = '';
    successBox.innerHTML = '';

    const fd = new FormData(editForm);
    const body = {
      full_name: fd.get('full_name'),
      city: fd.get('city') || null,
      suburb: fd.get('suburb') || null,
      backup_setup: fd.get('backup_setup') || 'none'
    };

    try {
      const { user } = await api.updateProfile(body);
      // Update cached user so nav reflects new name
      setAuth(user, getToken());
      successBox.innerHTML = '<div class="error" style="background:#c6f6d5;color:#22543d">Profile updated successfully.</div>';
      editCard.style.display = 'none';
      viewCard.style.display = 'block';
      await loadProfile();
      document.getElementById('navUser').textContent = user.full_name || user.email;
    } catch (err) {
      errorBox.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
    }
  });
});