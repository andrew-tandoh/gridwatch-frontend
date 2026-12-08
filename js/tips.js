let currentTab = 'all';          // 'all' | 'bookmarks'
let bookmarkedIds = new Set();   // ids the current user has bookmarked

// ---------- Nav ----------
function renderNav() {
  const user = getUser();
  const navUser = document.getElementById('navUser');
  const logoutLink = document.getElementById('logoutLink');

  if (user) {
    navUser.textContent = user.full_name || user.email;
    logoutLink.style.display = 'inline';
    if (user.role === 'admin') {
      document.getElementById('adminLink').style.display = 'inline';
    }
    logoutLink.addEventListener('click', (e) => {
      e.preventDefault();
      clearAuth();
      location.href = 'index.html';
    });
  } else {
    document.getElementById('loginLink').style.display = 'inline';
    document.getElementById('registerLink').style.display = 'inline';
  }
}

// ---------- Helpers ----------
function categoryLabel(c) {
  return {
    safety: 'Safety',
    energy_saving: 'Energy Saving',
    battery_care: 'Battery Care',
    general: 'General'
  }[c] || c;
}

async function refreshBookmarkSet() {
  if (!getUser()) {
    bookmarkedIds = new Set();
    return;
  }
  try {
    const { tips } = await api.bookmarks();
    bookmarkedIds = new Set(tips.map(t => t.id));
  } catch (_) {
    bookmarkedIds = new Set();
  }
}

// ---------- Render ----------
function renderTip(t) {
  const isBookmarked = bookmarkedIds.has(t.id);
  const canBookmark = !!getUser();
  const bookmarkBtn = canBookmark
    ? `<button class="${isBookmarked ? 'btn-danger' : 'btn-outline'}" data-bookmark="${t.id}">
         ${isBookmarked ? '★ Unbookmark' : '☆ Bookmark'}
       </button>`
    : `<span class="muted">Log in to bookmark</span>`;

  return `
    <div class="card report">
      <div class="meta">
        <span class="area">${escapeHtml(t.title)}</span>
        <span class="badge ${t.is_official ? 'verified' : 'status-on'}">
          ${t.is_official ? 'Official' : 'Community'}
        </span>
        <span class="muted">${categoryLabel(t.category)}</span>
      </div>
      <div class="notes">${escapeHtml(t.content)}</div>
      <div class="report-actions">
        ${bookmarkBtn}
      </div>
    </div>
  `;
}

async function loadTips() {
  const list = document.getElementById('tipsList');
  const errorBox = document.getElementById('errorBox');
  errorBox.innerHTML = '';
  list.innerHTML = '<p class="muted">Loading...</p>';

  try {
    await refreshBookmarkSet();

    let tips;

    if (currentTab === 'bookmarks') {
      if (!getUser()) {
        list.innerHTML = '<div class="empty">Log in to view your bookmarks.</div>';
        return;
      }
      const data = await api.bookmarks();
      tips = data.tips;
    } else {
      const search = document.getElementById('searchInput').value.trim();
      const category = document.getElementById('categorySelect').value;

      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (category) params.append('category', category);
      const query = params.toString() ? `?${params.toString()}` : '';

      const data = await api.listTips(query);
      tips = data.tips;
    }

    if (!tips.length) {
      list.innerHTML = '<div class="empty">No tips match your filters.</div>';
      return;
    }
    list.innerHTML = tips.map(renderTip).join('');
    attachBookmarkHandlers();
  } catch (err) {
    list.innerHTML = '';
    errorBox.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
  }
}

function attachBookmarkHandlers() {
  document.querySelectorAll('[data-bookmark]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.bookmark;
      btn.disabled = true;
      try {
        if (bookmarkedIds.has(Number(id))) {
          await api.unbookmarkTip(id);
        } else {
          await api.bookmarkTip(id);
        }
        await loadTips();
      } catch (err) {
        alert(err.message);
        btn.disabled = false;
      }
    });
  });
}

// ---------- Tabs ----------
function setTab(tab) {
  currentTab = tab;
  document.getElementById('tabAll').classList.toggle('active', tab === 'all');
  document.getElementById('tabAll').classList.toggle('btn-outline', tab !== 'all');
  document.getElementById('tabBookmarks').classList.toggle('active', tab === 'bookmarks');
  document.getElementById('tabBookmarks').classList.toggle('btn-outline', tab !== 'bookmarks');
  document.getElementById('filterBar').style.display = tab === 'all' ? 'flex' : 'none';
  loadTips();
}

// ---------- Wire up ----------
document.addEventListener('DOMContentLoaded', () => {
  renderNav();
  setTab('all');

  document.getElementById('tabAll').addEventListener('click', () => setTab('all'));
  document.getElementById('tabBookmarks').addEventListener('click', () => setTab('bookmarks'));
  document.getElementById('searchBtn').addEventListener('click', loadTips);
  document.getElementById('searchInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') loadTips();
  });
  document.getElementById('categorySelect').addEventListener('change', loadTips);
});