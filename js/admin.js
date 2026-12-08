// ═══════════════════════════════════════════════════════════════════
// Guard: must be logged in AND admin
// ═══════════════════════════════════════════════════════════════════
function guardAdmin() {
  const user = getUser();
  if (!user) {
    location.href = 'login.html';
    return false;
  }
  if (user.role !== 'admin') {
    location.href = 'index.html';
    return false;
  }
  document.getElementById('navUser').textContent = user.full_name || user.email;
  document.getElementById('logoutLink').addEventListener('click', (e) => {
    e.preventDefault();
    clearAuth();
    location.href = 'index.html';
  });
  return true;
}

// ═══════════════════════════════════════════════════════════════════
// Utilities
// ═══════════════════════════════════════════════════════════════════
function categoryLabel(c) {
  return {
    safety: 'Safety',
    energy_saving: 'Energy Saving',
    battery_care: 'Battery Care',
    general: 'General'
  }[c] || c;
}

function showError(msg) {
  const box = document.getElementById('errorBox');
  box.innerHTML = `<div class="error">${escapeHtml(msg)}</div>`;
}

function clearError() {
  document.getElementById('errorBox').innerHTML = '';
}

// ═══════════════════════════════════════════════════════════════════
// SECTION 1: Metrics
// ═══════════════════════════════════════════════════════════════════
async function loadMetrics() {
  const grid = document.getElementById('metricsGrid');
  try {
    const m = await api.adminMetrics();
    grid.innerHTML = `
      <div class="metric-card">
        <div class="value">${m.total_reports}</div>
        <div class="label">Total Reports</div>
      </div>
      <div class="metric-card">
        <div class="value">${m.active_outage_areas}</div>
        <div class="label">Active Outage Areas</div>
      </div>
      <div class="metric-card">
        <div class="value">${m.registered_users}</div>
        <div class="label">Registered Users</div>
      </div>
      <div class="metric-card">
        <div class="value">${m.verified_reports}</div>
        <div class="label">Verified Reports</div>
      </div>
      <div class="metric-card">
        <div class="value">${m.total_tips}</div>
        <div class="label">Total Tips</div>
      </div>
    `;
  } catch (err) {
    grid.innerHTML = `<div class="metric-card"><div class="value">!</div><div class="label">Failed to load</div></div>`;
    showError(err.message);
  }
}

// ═══════════════════════════════════════════════════════════════════
// SECTION 2: Report moderation
// ═══════════════════════════════════════════════════════════════════
function reportCard(r) {
  const verifiedBadge = r.is_verified ? '<span class="badge verified">Verified</span>' : '';
  const verifyBtn = r.is_verified
    ? ''
    : `<button class="btn-outline" data-verify="${r.id}">✓ Verify</button>`;
  return `
    <div class="card report">
      <div class="meta">
        <span class="area">${escapeHtml(r.area)}</span>
        <span class="badge ${statusClass(r.status)}">${statusLabel(r.status)}</span>
        ${verifiedBadge}
        <span class="muted">${formatTime(r.created_at)}</span>
      </div>
      ${r.estimated_duration ? `<div class="muted">⏱ ${escapeHtml(r.estimated_duration)}</div>` : ''}
      ${r.notes ? `<div class="notes">${escapeHtml(r.notes)}</div>` : ''}
      <div class="report-actions">
        <span class="muted">by ${escapeHtml(r.reporter_name || 'Anonymous')} · ${r.confirm_count} confirms</span>
        ${verifyBtn}
        <button class="btn-danger" data-remove="${r.id}">Remove</button>
      </div>
    </div>
  `;
}

async function loadReports() {
  const list = document.getElementById('reportsList');
  try {
    const { reports } = await api.listReports('?sort=newest');
    if (!reports.length) {
      list.innerHTML = '<div class="empty">No active reports.</div>';
      return;
    }
    list.innerHTML = reports.map(reportCard).join('');
    attachReportHandlers();
  } catch (err) {
    list.innerHTML = '';
    showError(err.message);
  }
}

function attachReportHandlers() {
  document.querySelectorAll('[data-verify]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      try {
        await api.adminVerifyReport(btn.dataset.verify);
        await refreshAll();
      } catch (err) {
        alert(err.message);
        btn.disabled = false;
      }
    });
  });

  document.querySelectorAll('[data-remove]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('Remove this report? It will disappear from the public feed.')) return;
      btn.disabled = true;
      try {
        await api.adminRemoveReport(btn.dataset.remove);
        await refreshAll();
      } catch (err) {
        alert(err.message);
        btn.disabled = false;
      }
    });
  });
}

// ═══════════════════════════════════════════════════════════════════
// SECTION 3: Advisory (tips) management
// ═══════════════════════════════════════════════════════════════════
let editingTipId = null;

function tipRow(t) {
  const badge = t.is_official
    ? '<span class="badge verified">Official</span>'
    : '<span class="badge status-on">Community</span>';
  return `
    <div class="card report">
      <div class="meta">
        <span class="area">${escapeHtml(t.title)}</span>
        ${badge}
        <span class="muted">${categoryLabel(t.category)}</span>
      </div>
      <div class="notes">${escapeHtml(t.content)}</div>
      <div class="report-actions">
        <div class="tip-row-actions">
          <button class="btn-outline" data-edit-tip="${t.id}">Edit</button>
          <button class="btn-danger" data-delete-tip="${t.id}">Delete</button>
        </div>
      </div>
    </div>
  `;
}

async function loadTips() {
  const list = document.getElementById('tipsList');
  try {
    const { tips } = await api.listTips();
    if (!tips.length) {
      list.innerHTML = '<div class="empty">No tips yet. Create one above.</div>';
      return;
    }
    list.innerHTML = tips.map(tipRow).join('');
    attachTipHandlers();
  } catch (err) {
    list.innerHTML = '';
    showError(err.message);
  }
}

function attachTipHandlers() {
  document.querySelectorAll('[data-edit-tip]').forEach((btn) => {
    btn.addEventListener('click', () => startEditTip(btn.dataset.editTip));
  });

  document.querySelectorAll('[data-delete-tip]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('Delete this tip permanently?')) return;
      btn.disabled = true;
      try {
        await api.adminDeleteTip(btn.dataset.deleteTip);
        await loadTips();
        await loadMetrics();
      } catch (err) {
        alert(err.message);
        btn.disabled = false;
      }
    });
  });
}

async function startEditTip(id) {
  // Find the tip in the DOM we already have — re-fetch just this tip's data is overkill; use the list
  try {
    const { tips } = await api.listTips();
    const tip = tips.find(t => String(t.id) === String(id));
    if (!tip) return;

    editingTipId = tip.id;
    const form = document.getElementById('tipForm');
    form.title.value = tip.title;
    form.content.value = tip.content;
    form.category.value = tip.category;

    document.getElementById('tipFormTitle').textContent = 'Edit Advisory';
    document.getElementById('tipSubmitBtn').textContent = 'Save Changes';
    document.getElementById('tipCancelBtn').style.display = 'inline-block';
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (err) {
    alert(err.message);
  }
}

function resetTipForm() {
  editingTipId = null;
  document.getElementById('tipForm').reset();
  document.getElementById('tipFormTitle').textContent = 'Publish New Advisory';
  document.getElementById('tipSubmitBtn').textContent = 'Publish';
  document.getElementById('tipCancelBtn').style.display = 'none';
}

function wireTipForm() {
  const form = document.getElementById('tipForm');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError();
    const fd = new FormData(form);
    const body = {
      title: fd.get('title'),
      content: fd.get('content'),
      category: fd.get('category')
    };

    try {
      if (editingTipId) {
        await api.adminUpdateTip(editingTipId, body);
      } else {
        await api.adminCreateTip(body);
      }
      resetTipForm();
      await loadTips();
      await loadMetrics();
    } catch (err) {
      showError(err.message);
    }
  });

  document.getElementById('tipCancelBtn').addEventListener('click', resetTipForm);
}

// ═══════════════════════════════════════════════════════════════════
// Boot
// ═══════════════════════════════════════════════════════════════════
async function refreshAll() {
  await Promise.all([loadMetrics(), loadReports(), loadTips()]);
}

document.addEventListener('DOMContentLoaded', () => {
  if (!guardAdmin()) return;
  wireTipForm();
  refreshAll();
});