// ---------- Navigation state ----------
function renderNav() {
  const user = getUser();
  const loginLink = document.getElementById('loginLink');
  const registerLink = document.getElementById('registerLink');
  const logoutLink = document.getElementById('logoutLink');
  const navUser = document.getElementById('navUser');
  const adminLink = document.getElementById('adminLink');
  const postForm = document.getElementById('postForm');

  if (user) {
    loginLink.style.display = 'none';
    registerLink.style.display = 'none';
    logoutLink.style.display = 'inline';
    navUser.textContent = user.full_name || user.email;
    if (user.role === 'admin') adminLink.style.display = 'inline';
    postForm.style.display = 'block';
  } else {
    loginLink.style.display = 'inline';
    registerLink.style.display = 'inline';
    logoutLink.style.display = 'none';
    navUser.textContent = '';
    adminLink.style.display = 'none';
    postForm.style.display = 'none';
  }

  logoutLink.addEventListener('click', (e) => {
    e.preventDefault();
    clearAuth();
    location.reload();
  });
}

// ---------- Load + render reports ----------
async function loadReports() {
  const area = document.getElementById('areaInput').value.trim();
  const status = document.getElementById('statusSelect').value;
  const sort = document.getElementById('sortSelect').value;

  const params = new URLSearchParams();
  if (area) params.append('area', area);
  if (status) params.append('status', status);
  if (sort) params.append('sort', sort);
  const query = params.toString() ? `?${params.toString()}` : '';

  const feed = document.getElementById('feed');
  const errorBox = document.getElementById('errorBox');
  errorBox.innerHTML = '';
  feed.innerHTML = '<p class="muted">Loading...</p>';

  try {
    const { reports } = await api.listReports(query);
    if (!reports.length) {
      feed.innerHTML = '<div class="empty">No reports match your filters.</div>';
      return;
    }
    feed.innerHTML = reports.map(renderReportCard).join('');
    attachReportHandlers();
  } catch (err) {
    feed.innerHTML = '';
    errorBox.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
  }
}

function renderReportCard(r) {
  const user = getUser();
  const verified = r.is_verified ? '<span class="badge verified">Verified</span>' : '';
  const confirmBtn = user
    ? `<button class="btn-outline" data-id="${r.id}">Confirm (${r.confirm_count})</button>`
    : `<span class="muted">Log in to confirm</span>`;

  return `
    <div class="card report">
      <div class="meta">
        <span class="area">${escapeHtml(r.area)}</span>
        <span class="badge ${statusClass(r.status)}">${statusLabel(r.status)}</span>
        ${verified}
        <span>${formatTime(r.created_at)}</span>
      </div>
      ${r.estimated_duration ? `<div class="muted">⏱ ${escapeHtml(r.estimated_duration)}</div>` : ''}
      ${r.notes ? `<div class="notes">${escapeHtml(r.notes)}</div>` : ''}
      <div class="report-actions">
        <span class="muted">by ${escapeHtml(r.reporter_name || 'Anonymous')}</span>
        ${confirmBtn}
      </div>
    </div>
  `;
}

function attachReportHandlers() {
  document.querySelectorAll('[data-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      btn.disabled = true;
      try {
        const { confirm_count } = await api.confirmReport(id);
        btn.textContent = `Confirm (${confirm_count})`;
      } catch (err) {
        if (err.status === 409) {
          btn.textContent = 'Already confirmed';
        } else {
          alert(err.message);
        }
        btn.disabled = true;
      }
    });
  });
}

// ---------- Create report ----------
function setupReportForm() {
  const form = document.getElementById('reportForm');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const body = {
      area: fd.get('area'),
      status: fd.get('status'),
      estimated_duration: fd.get('estimated_duration') || null,
      notes: fd.get('notes') || null
    };
    try {
      await api.createReport(body);
      form.reset();
      loadReports();
    } catch (err) {
      alert(err.message);
    }
  });
}
async function loadSummary() {
  if (!getUser()) {
    document.getElementById('summaryCard').style.display = 'none';
    return;
  }
  try {
    const s = await api.reportSummary(24);
    const area = [s.area.suburb, s.area.city].filter(Boolean).join(', ');
    document.getElementById('summaryContent').innerHTML = `
      <p class="muted" style="margin-bottom:8px">Showing activity in <strong>${escapeHtml(area)}</strong></p>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:8px">
        <span class="badge status-on">Power On: ${s.by_status.power_on}</span>
        <span class="badge status-out">Outage: ${s.by_status.outage}</span>
        <span class="badge status-low">Low Voltage: ${s.by_status.low_voltage}</span>
      </div>
      <p class="muted">${s.total_reports} report(s) in your area in the last ${s.hours}h.</p>
    `;
    document.getElementById('summaryCard').style.display = 'block';
  } catch (err) {
    // Hide silently if user hasn't set an area yet (backend returns 400)
    document.getElementById('summaryCard').style.display = 'none';
  }
}

// ---------- Wire up ----------
document.addEventListener('DOMContentLoaded', () => {
  renderNav();
  setupReportForm();
  loadSummary();
  document.getElementById('applyBtn').addEventListener('click', loadReports);
  document.getElementById('areaInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') loadReports();
  });
  loadReports();
});