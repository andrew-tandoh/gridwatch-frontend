// ⚠️ CHANGE THIS to your actual Render backend URL
const API_BASE = 'https://gridwatch-backend-6i0v.onrender.com/api';

// ---------- Auth storage ----------
function getToken() { return localStorage.getItem('token'); }
function getUser() {
  const raw = localStorage.getItem('user');
  return raw ? JSON.parse(raw) : null;
}
function setAuth(user, token) {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
}
function clearAuth() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

// ---------- Core fetch helper ----------
async function apiRequest(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  let data = {};
  try { data = await res.json(); } catch (_) {}

  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

// ---------- Public API surface ----------
const api = {
  // Auth
  register: (body) => apiRequest('/auth/register', { method: 'POST', body }),
  login: (body) => apiRequest('/auth/login', { method: 'POST', body }),
  me: () => apiRequest('/auth/me'),

  // Profile
  getProfile: () => apiRequest('/profile'),
  updateProfile: (body) => apiRequest('/profile', { method: 'PUT', body }),

  // Reports
  listReports: (query = '') => apiRequest(`/reports${query}`),
  createReport: (body) => apiRequest('/reports', { method: 'POST', body }),
  confirmReport: (id) => apiRequest(`/reports/${id}/confirm`, { method: 'POST' }),
  reportSummary: (hours = 24) => apiRequest(`/reports/summary?hours=${hours}`),

  // Tips
  listTips: (query = '') => apiRequest(`/tips${query}`),
  bookmarks: () => apiRequest('/tips/bookmarks'),
  bookmarkTip: (id) => apiRequest(`/tips/${id}/bookmark`, { method: 'POST' }),
  unbookmarkTip: (id) => apiRequest(`/tips/${id}/bookmark`, { method: 'DELETE' }),

  // Admin
  adminMetrics: () => apiRequest('/admin/metrics'),
  adminVerifyReport: (id) => apiRequest(`/admin/reports/${id}/verify`, { method: 'PATCH' }),
  adminRemoveReport: (id) => apiRequest(`/admin/reports/${id}/remove`, { method: 'PATCH' }),
  adminCreateTip: (body) => apiRequest('/admin/tips', { method: 'POST', body }),
  adminUpdateTip: (id, body) => apiRequest(`/admin/tips/${id}`, { method: 'PUT', body }),
  adminDeleteTip: (id) => apiRequest(`/admin/tips/${id}`, { method: 'DELETE' })
};

// ---------- Shared UI helpers ----------
function formatTime(iso) {
  const d = new Date(iso);
  const diffMin = Math.floor((Date.now() - d) / 60000);
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return d.toLocaleDateString();
}

function statusLabel(s) {
  return { power_on: 'Power On', outage: 'Outage', low_voltage: 'Low Voltage' }[s] || s;
}

function statusClass(s) {
  return { power_on: 'status-on', outage: 'status-out', low_voltage: 'status-low' }[s] || '';
}

function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}