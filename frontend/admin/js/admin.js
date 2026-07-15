/* ===== CONFIG ===== */
const API_BASE = 'http://localhost:8082/api';
const PAGE_SIZE = 15;

const STATUS_COLORS = {
  pending: '#f59e0b',
  investigating: '#3b82f6',
  assigned: '#8b5cf6',
  resolved: '#22c55e',
  closed: '#6b7280',
};

const STATUS_ICONS = {
  pending: '⏳',
  investigating: '🔍',
  assigned: '👤',
  resolved: '✅',
  closed: '🔒',
};

const CATEGORY_ICONS = {
  theft: '💰',
  assault: '👊',
  robbery: '🔫',
  vandalism: '💢',
  fraud: '📄',
  drugs: '💊',
  traffic: '🚗',
  other: '❓',
};

const TOAST_ICONS = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };

/* ===== STATE ===== */
const state = {
  view: 'dashboard',
  incidents: { page: 1, status: '', category: '', priority: '', search: '', dateFrom: '', dateTo: '', data: [], total: 0 },
  users: { page: 1, search: '', role: '', data: [], total: 0 },
  logs: { page: 1, data: [], total: 0 },
  notifications: [],
  charts: { category: null, monthly: null, categoryBar: null, statusPie: null },
  map: null,
  markerCluster: null,
};

/* ===== API HELPER ===== */
const api = {
  getToken() { return localStorage.getItem('admin_token'); },
  setToken(t) { localStorage.setItem('admin_token', t); },
  getUser() {
    try { return JSON.parse(localStorage.getItem('admin_user')); } catch { return null; }
  },
  setUser(u) { localStorage.setItem('admin_user', JSON.stringify(u)); },
  clearAuth() { localStorage.removeItem('admin_token'); localStorage.removeItem('admin_user'); },

  async request(endpoint, options = {}) {
    const headers = { 'Content-Type': 'application/json', ...options.headers };
    const token = this.getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const config = { ...options, headers };
    if (config.body && typeof config.body === 'object' && !(config.body instanceof FormData)) {
      config.body = JSON.stringify(config.body);
    }
    let res;
    try {
      res = await fetch(`${API_BASE}${endpoint}`, config);
    } catch (err) {
      throw new Error('Network error — check your connection');
    }
    let data;
    try {
      data = await res.json();
    } catch {
      throw new Error(`Server returned ${res.status} with no JSON body`);
    }
    if (!res.ok || data.success === false) {
      throw new Error(data.message || `Request failed (${res.status})`);
    }
    return data;
  },

  get(endpoint) { return this.request(endpoint); },
  post(endpoint, body) { return this.request(endpoint, { method: 'POST', body }); },
  put(endpoint, body) { return this.request(endpoint, { method: 'PUT', body }); },
};

/* ===== AUTH ===== */
async function login(email, password, role) {
  const res = await api.post('/auth/login', { email, password, role });
  const data = res.data;
  if (!data.user || (data.user.role !== 'police' && data.user.role !== 'admin')) {
    throw new Error('Access denied. Only police and admin roles can access this portal.');
  }
  api.setToken(data.token);
  api.setUser(data.user);
  return data;
}

function logout() {
  api.clearAuth();
  window.location.href = 'index.html';
}

function requireAuth() {
  if (!api.getToken()) {
    window.location.href = 'index.html';
    return false;
  }
  const user = api.getUser();
  if (!user || (user.role !== 'police' && user.role !== 'admin')) {
    window.location.href = 'index.html';
    return false;
  }
  return true;
}

function isAdmin() {
  const user = api.getUser();
  return user && user.role === 'admin';
}

function isSystemAdmin() {
  const user = api.getUser();
  return !!(user && user.role === 'admin' && user.admin_type === 'system_admin');
}

const ADMIN_TYPE_LABELS = {
  system_admin: 'System Administrator',
  content_admin: 'Content Administrator',
  ops_admin: 'Operations Administrator',
};

function adminTypeLabel(type) {
  return ADMIN_TYPE_LABELS[type] || 'Administrator';
}

/* ===== LOADING OVERLAY ===== */
function showLoading() {
  const el = document.getElementById('loading-overlay');
  if (el) el.classList.add('active');
}

function hideLoading() {
  const el = document.getElementById('loading-overlay');
  if (el) el.classList.remove('active');
}

/* ===== TOAST ===== */
function showToast(message, type = 'info', duration = 4000) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${TOAST_ICONS[type] || 'ℹ️'}</span>
    <span class="toast-message">${escapeHtml(message)}</span>
    <button class="toast-close">✕</button>
  `;
  toast.querySelector('.toast-close').addEventListener('click', () => removeToast(toast));
  container.appendChild(toast);
  setTimeout(() => removeToast(toast), duration);
}

function removeToast(toast) {
  if (toast.parentNode) {
    toast.style.animation = 'slideOutRight 0.3s ease forwards';
    setTimeout(() => toast.remove(), 300);
  }
}

/* ===== MODAL ===== */
function openModal(title, bodyHtml, footerHtml) {
  const overlay = document.getElementById('modal-overlay');
  if (!overlay) return;
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = bodyHtml;
  document.getElementById('modal-footer').innerHTML = footerHtml || '';
  overlay.classList.add('open');
}

function closeModal(id) {
  if (id) {
    const m = document.getElementById(id);
    if (m) m.style.display = 'none';
    return;
  }
  const overlay = document.getElementById('modal-overlay');
  if (overlay) overlay.classList.remove('open');
}

/* ===== UTILITY ===== */
function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function formatDate(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatDateTime(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function statusBadge(status) {
  return `<span class="badge badge-${status}">${STATUS_ICONS[status] || ''} ${escapeHtml(status)}</span>`;
}

function priorityBadge(priority) {
  return `<span class="badge badge-${priority}">${escapeHtml(priority)}</span>`;
}

/* ===== SIDEBAR ===== */
function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('sidebar-overlay').classList.toggle('open');
}

function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-overlay').classList.remove('open');
}

/* ===== VIEW SWITCHING ===== */
function switchView(view) {
  state.view = view;

  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.view === view);
  });

  document.querySelectorAll('.view').forEach(el => {
    el.classList.toggle('active', el.id === `view-${view}`);
  });

  const titles = { dashboard: 'Dashboard', incidents: 'Incidents', users: 'Users', analytics: 'Analytics', logs: 'Logs', reports: 'Reports' };
  document.getElementById('page-title').textContent = titles[view] || 'Dashboard';

  // Nav gating by role:
  //  - police: no Users / Logs
  //  - admin (non-system): sees Users / Logs read-only
  //  - system_admin: full Users management
  const role = api.getUser()?.role;
  document.querySelectorAll('.nav-item').forEach(el => { el.style.display = ''; });
  if (role !== 'admin') {
    document.querySelectorAll('.nav-item[data-view="users"]').forEach(el => el.style.display = 'none');
    document.querySelectorAll('.nav-item[data-view="logs"]').forEach(el => el.style.display = 'none');
  }

  if (window.innerWidth <= 768) closeSidebar();

  switch (view) {
    case 'dashboard': loadDashboard(); break;
    case 'incidents': loadIncidents(); break;
    case 'users': loadUsers(); break;
    case 'analytics': loadAnalytics(); break;
    case 'logs': loadLogs(); break;
    case 'reports': loadReports(); break;
  }
}

/* ===== PAGINATION ===== */
function renderPagination(containerId, total, page, perPage, callback) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  if (totalPages <= 1) { container.innerHTML = ''; return; }

  let html = '';
  html += `<button class="page-btn" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>‹</button>`;

  let start = Math.max(1, page - 2);
  let end = Math.min(totalPages, page + 2);
  if (start > 1) { html += `<button class="page-btn" data-page="1">1</button>${start > 2 ? '<span class="page-info">…</span>' : ''}`; }
  for (let i = start; i <= end; i++) {
    html += `<button class="page-btn ${i === page ? 'active' : ''}" data-page="${i}">${i}</button>`;
  }
  if (end < totalPages) { html += `${end < totalPages - 1 ? '<span class="page-info">…</span>' : ''}<button class="page-btn" data-page="${totalPages}">${totalPages}</button>`; }

  html += `<button class="page-btn" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''}>›</button>`;
  html += `<span class="page-info">${total} total</span>`;

  container.innerHTML = html;
  container.querySelectorAll('.page-btn:not(:disabled)').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = parseInt(btn.dataset.page);
      if (p && p !== page) callback(p);
    });
  });
}

/* ===== DASHBOARD ===== */
async function loadDashboard() {
  try {
    showLoading();
    const res = await api.get('/admin/dashboard');
    renderStatsCards(res.data);
    renderRecentIncidents(res.data.recent_incidents || []);
    renderDashboardMap(res.data.hotspots || []);
    renderDashboardCategoryChart(res.data.incidents?.by_category || {});
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    hideLoading();
  }
}

function renderStatsCards(data) {
  const container = document.getElementById('stats-cards');
  if (!container) return;
  const inc = data.incidents || {};
  const users = data.users || {};
  const byStatus = inc.by_status || {};

  const cards = [
    { icon: '📊', iconClass: 'blue', number: inc.total ?? 0, label: 'Total Incidents' },
    { icon: '⏳', iconClass: 'orange', number: byStatus.pending ?? 0, label: 'Pending' },
    { icon: '🔍', iconClass: 'blue', number: byStatus.investigating ?? 0, label: 'Investigating' },
    { icon: '👤', iconClass: 'purple', number: byStatus.assigned ?? 0, label: 'Assigned' },
    { icon: '✅', iconClass: 'green', number: byStatus.resolved ?? 0, label: 'Resolved' },
    { icon: '👥', iconClass: 'gray', number: users.total ?? 0, label: 'Total Users' },
  ];

  container.innerHTML = cards.map(c => `
    <div class="stat-card">
      <div class="stat-icon ${c.iconClass}">${c.icon}</div>
      <div class="stat-info">
        <div class="stat-number">${c.number}</div>
        <div class="stat-label">${c.label}</div>
      </div>
    </div>
  `).join('');
}

function renderRecentIncidents(incidents) {
  const tbody = document.getElementById('recent-incidents-body');
  if (!tbody) return;
  if (!incidents.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="empty-state"><p>No recent incidents</p></td></tr>';
    return;
  }
  tbody.innerHTML = incidents.slice(0, 10).map(inc => `
    <tr>
      <td><a href="#" class="incident-link" onclick="switchView('incidents');return false;">${escapeHtml(inc.incident_number)}</a></td>
      <td>${CATEGORY_ICONS[inc.category] || '📌'} ${escapeHtml(inc.category || '-')}</td>
      <td>${statusBadge(inc.status)}</td>
      <td>${priorityBadge(inc.priority)}</td>
      <td>${formatDate(inc.created_at)}</td>
      <td>${escapeHtml(inc.location_name || inc.location || '-')}</td>
    </tr>
  `).join('');
}

function renderDashboardMap(hotspots) {
  const mapEl = document.getElementById('incident-map');
  if (!mapEl) return;

  if (state.map) {
    state.map.remove();
    state.map = null;
    state.markerCluster = null;
  }

  state.map = L.map('incident-map').setView([0, 0], 2);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 18,
  }).addTo(state.map);

  state.markerCluster = L.markerClusterGroup({
    maxClusterRadius: 50,
    spiderfyOnMaxZoom: true,
    showCoverageOnHover: false,
    zoomToBoundsOnClick: true,
  });

  const bounds = [];
  hotspots.forEach(h => {
    if (h.latitude == null || h.longitude == null) return;
    const lat = parseFloat(h.latitude);
    const lng = parseFloat(h.longitude);
    if (isNaN(lat) || isNaN(lng)) return;
    bounds.push([lat, lng]);

    const color = STATUS_COLORS[h.status] || '#6b7280';
    const icon = L.divIcon({
      html: `<div style="width:22px;height:22px;border-radius:50%;background:${color};border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;font-size:10px;color:white;font-weight:bold;">${(CATEGORY_ICONS[h.category] || '·')}</div>`,
      className: '',
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });

    const marker = L.marker([lat, lng], { icon });
    marker.bindPopup(`
      <strong>${escapeHtml(h.incident_number)}</strong><br>
      <b>${escapeHtml(h.category)}</b> — ${statusBadge(h.status)}<br>
      ${escapeHtml(h.location_name || '')}<br>
      <a href="#" onclick="switchView('incidents');return false;" style="color:#3b82f6;">View Details →</a>
    `);
    state.markerCluster.addLayer(marker);
  });

  state.map.addLayer(state.markerCluster);

  if (bounds.length > 0) {
    state.map.fitBounds(bounds, { padding: [30, 30] });
  } else {
    state.map.setView([20, 0], 2);
  }

  setTimeout(() => state.map.invalidateSize(), 300);
}

function renderDashboardCategoryChart(byCategory) {
  const canvas = document.getElementById('dashboard-category-chart');
  if (!canvas) return;
  if (state.charts.category) { state.charts.category.destroy(); state.charts.category = null; }

  const labels = Object.keys(byCategory);
  const values = Object.values(byCategory);
  if (!labels.length) {
    canvas.style.display = 'none';
    let msg = canvas.parentNode.querySelector('.empty-msg');
    if (!msg) { msg = document.createElement('p'); msg.className = 'text-center text-muted empty-msg'; msg.style.padding = '40px'; canvas.parentNode.appendChild(msg); }
    msg.textContent = 'No category data';
    return;
  }
  canvas.style.display = '';
  let msg = canvas.parentNode.querySelector('.empty-msg'); if (msg) msg.remove();

  const colors = ['#3b82f6', '#f59e0b', '#8b5cf6', '#22c55e', '#ef4444', '#ec4899', '#14b8a6', '#6b7280'];

  state.charts.category = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data: values,
        backgroundColor: colors.slice(0, labels.length),
        borderWidth: 2,
        borderColor: '#fff',
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'right',
          labels: { boxWidth: 12, padding: 12, font: { size: 12 } },
        },
      },
    },
  });
}

/* ===== INCIDENTS ===== */
async function loadIncidents(page) {
  if (page) state.incidents.page = page;
  const f = state.incidents;
  try {
    showLoading();
    const params = new URLSearchParams();
    if (f.page > 1) params.set('page', f.page);
    if (f.status) params.set('status', f.status);
    if (f.category) params.set('category', f.category);
    if (f.priority) params.set('priority', f.priority);
    if (f.search) params.set('search', f.search);
    if (f.dateFrom) params.set('date_from', f.dateFrom);
    if (f.dateTo) params.set('date_to', f.dateTo);
    params.set('per_page', PAGE_SIZE);

    const res = await api.get(`/admin/incidents?${params.toString()}`);
    state.incidents.data = res.data || [];
    state.incidents.total = res.meta?.total || 0;
    renderIncidents();
    renderPagination('incidents-pagination', state.incidents.total, state.incidents.page, PAGE_SIZE, p => loadIncidents(p));
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    hideLoading();
  }
}

function renderIncidents() {
  const tbody = document.getElementById('incidents-body');
  if (!tbody) return;
  const incidents = state.incidents.data;
  if (!incidents.length) {
    tbody.innerHTML = '<tr><td colspan="8" class="empty-state"><div class="empty-state-icon">📋</div><p>No incidents found</p></td></tr>';
    return;
  }
  tbody.innerHTML = incidents.map(inc => {
    const reporterName = inc.reported_by?.name || inc.reporter_name || 'Anonymous';
    return `
      <tr class="clickable" onclick="toggleIncidentDetail(this, ${inc.id})">
        <td><strong class="incident-link">${escapeHtml(inc.incident_number)}</strong></td>
        <td>${CATEGORY_ICONS[inc.category] || '📌'} ${escapeHtml(inc.category || '-')}</td>
        <td>${statusBadge(inc.status)}</td>
        <td>${priorityBadge(inc.priority)}</td>
        <td>${formatDate(inc.created_at)}</td>
        <td>${escapeHtml(inc.location_name || inc.location || '-')}</td>
        <td>${escapeHtml(reporterName)}</td>
        <td>
          <div class="action-btns">
            <button class="btn btn-sm btn-primary" onclick="event.stopPropagation();showUpdateStatusModal(${inc.id})">Update</button>
          </div>
        </td>
      </tr>
      <tr class="expanded-detail" id="incident-detail-${inc.id}">
        <td colspan="8">
          <div class="detail-grid">
            <div>
              <div class="detail-section">
                <h4>Description</h4>
                <p class="detail-description">${escapeHtml(inc.description || 'No description')}</p>
              </div>
              <div class="detail-section">
                <h4>Location Details</h4>
                <p>${escapeHtml(inc.location_name || inc.location || 'Not specified')}</p>
                ${inc.latitude && inc.longitude ? `<p class="text-muted">${inc.latitude}, ${inc.longitude}</p>` : ''}
              </div>
            </div>
            <div>
              <div class="detail-section">
                <h4>Status History</h4>
                ${inc.status_history && inc.status_history.length ? `
                  <ul class="status-history">
                    ${inc.status_history.map(h => `
                      <li>
                        <span class="history-time">${formatDateTime(h.created_at)}</span>
                        <span>${statusBadge(h.status)} ${h.remarks ? '— ' + escapeHtml(h.remarks) : ''} ${h.changed_by ? '<span class="text-muted">by ' + escapeHtml(h.changed_by) + '</span>' : ''}</span>
                      </li>
                    `).join('')}
                  </ul>
                ` : '<p class="text-muted">No history available</p>'}
              </div>
              <div class="detail-section">
                <h4>Evidence (${(inc.evidences || []).length})</h4>
                ${inc.evidences && inc.evidences.length ? `
                  <ul class="evidence-list">
                    ${inc.evidences.map(e => `<li>${escapeHtml(e.description || e.file_path || 'File')}</li>`).join('')}
                  </ul>
                ` : '<p class="text-muted">No evidence uploaded</p>'}
              </div>
              <div class="detail-section">
                <h4>Reporter</h4>
                <p>${escapeHtml(inc.reported_by?.name || inc.reporter_name || 'Anonymous')}${inc.reported_by?.email ? ' (' + escapeHtml(inc.reported_by.email) + ')' : ''}</p>
              </div>
            </div>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function toggleIncidentDetail(row, id) {
  const detailRow = document.getElementById(`incident-detail-${id}`);
  if (!detailRow) return;
  const isOpen = detailRow.classList.contains('open');
  document.querySelectorAll('.expanded-detail.open').forEach(el => el.classList.remove('open'));
  if (!isOpen) detailRow.classList.add('open');
}

function showUpdateStatusModal(incidentId) {
  const bodyHtml = `
    <div class="form-group">
      <label for="modal-status">Status</label>
      <select id="modal-status">
        <option value="pending">Pending</option>
        <option value="investigating">Investigating</option>
        <option value="assigned">Assigned</option>
        <option value="resolved">Resolved</option>
        <option value="closed">Closed</option>
      </select>
    </div>
    <div class="form-group">
      <label for="modal-remarks">Remarks</label>
      <textarea id="modal-remarks" placeholder="Add remarks about this status change..."></textarea>
    </div>
  `;
  const footerHtml = `
    <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" id="modal-submit-btn">Update Status</button>
  `;
  openModal('Update Incident Status', bodyHtml, footerHtml);

  document.getElementById('modal-submit-btn').addEventListener('click', async () => {
    const status = document.getElementById('modal-status').value;
    const remarks = document.getElementById('modal-remarks').value.trim();
    if (!status) { showToast('Please select a status', 'warning'); return; }
    try {
      showLoading();
      await api.put(`/admin/incidents/${incidentId}/status`, { status, remarks });
      showToast('Status updated successfully', 'success');
      closeModal();
      loadIncidents();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      hideLoading();
    }
  });
}

/* ===== USERS ===== */
async function loadUsers(page) {
  if (!isAdmin()) {
    const v = document.getElementById('view-users');
    if (v) v.innerHTML = '<div class="card"><div class="card-body"><div class="empty-state"><div class="empty-state-icon">🔒</div><p>Access restricted to administrators only.</p></div></div></div>';
    return;
  }
  // Only system admins can create users
  const cbtn = document.getElementById('create-user-btn');
  if (cbtn) cbtn.style.display = isSystemAdmin() ? '' : 'none';
  if (page) state.users.page = page;
  const f = state.users;
  try {
    showLoading();
    const params = new URLSearchParams();
    if (f.page > 1) params.set('page', f.page);
    if (f.search) params.set('search', f.search);
    if (f.role) params.set('role', f.role);
    params.set('per_page', PAGE_SIZE);
    const res = await api.get(`/admin/users?${params.toString()}`);
    state.users.data = res.data || [];
    state.users.total = res.meta?.total || 0;
    renderUsers();
    renderPagination('users-pagination', state.users.total, state.users.page, PAGE_SIZE, p => loadUsers(p));
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    hideLoading();
  }
}

function renderUsers() {
  const tbody = document.getElementById('users-body');
  if (!tbody) return;
  const users = state.users.data;
  if (!users.length) {
    tbody.innerHTML = '<tr><td colspan="8" class="empty-state"><div class="empty-state-icon">👥</div><p>No users found</p></td></tr>';
    return;
  }
  tbody.innerHTML = users.map(u => `
    <tr>
      <td>${escapeHtml(u.id_number || u.id || '-')}</td>
      <td><strong>${escapeHtml(u.name || 'Unknown')}</strong></td>
      <td>${escapeHtml(u.email || '-')}</td>
      <td>${escapeHtml(u.phone || '-')}</td>
      <td>
        ${isSystemAdmin() ? `
          <select class="role-select-inline" onchange="changeUserRole(${u.id}, this.value)">
            <option value="citizen" ${u.role === 'citizen' ? 'selected' : ''}>Citizen</option>
            <option value="police" ${u.role === 'police' ? 'selected' : ''}>Police</option>
            <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Admin</option>
          </select>
        ` : `<span class="badge badge-${u.role}">${escapeHtml(u.role)}</span>`}
        ${u.role === 'admin' && u.admin_type ? `<div class="text-muted" style="font-size:11px;margin-top:2px;">${escapeHtml(adminTypeLabel(u.admin_type))}</div>` : ''}
      </td>
      <td><span class="badge ${u.is_active ? 'badge-active' : 'badge-banned'}">${u.is_active ? 'Active' : 'Banned'}</span></td>
      <td>${formatDate(u.created_at)}</td>
      <td>
        ${isSystemAdmin() ? `
        <div class="action-btns">
          <button class="btn btn-sm ${u.is_active ? 'btn-warning' : 'btn-success'}" onclick="toggleUserActive(${u.id}, ${u.is_active ? 0 : 1})">
            ${u.is_active ? 'Ban' : 'Activate'}
          </button>
        </div>
        ` : `<span class="text-muted">—</span>`}
      </td>
    </tr>
  `).join('');
}

async function toggleUserActive(userId, isActive) {
  const action = isActive ? 'activate' : 'ban';
  if (!confirm(`Are you sure you want to ${action} this user?`)) return;
  try {
    showLoading();
    await api.put(`/admin/users/${userId}`, { is_active: isActive });
    showToast(`User ${action}d successfully`, 'success');
    loadUsers();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    hideLoading();
  }
}

function showCreateUserStationField() {
  const role = document.getElementById('cu-role')?.value;
  const stationGroup = document.getElementById('cu-station-group');
  const typeGroup = document.getElementById('cu-admin-type-group');
  if (stationGroup) stationGroup.style.display = role === 'police' ? '' : 'none';
  if (typeGroup) typeGroup.style.display = role === 'admin' ? '' : 'none';
}

async function changeUserRole(userId, role) {
  try {
    showLoading();
    await api.put(`/admin/users/${userId}`, { role });
    showToast('Role updated successfully', 'success');
    loadUsers();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    hideLoading();
  }
}

/* ===== ANALYTICS ===== */
async function loadAnalytics() {
  try {
    showLoading();
    const res = await api.get('/admin/analytics');
    renderAnalyticsCharts(res.data);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    hideLoading();
  }
}

function renderAnalyticsCharts(data) {
  if (!data) return;

  // Monthly line chart
  const monthlyCanvas = document.getElementById('monthly-chart');
  if (monthlyCanvas) {
    if (state.charts.monthly) { state.charts.monthly.destroy(); state.charts.monthly = null; }
    const months = (data.by_month || []).map(m => m.month);
    const counts = (data.by_month || []).map(m => m.cnt);
    if (months.length) {
      monthlyCanvas.style.display = '';
      let msg = monthlyCanvas.parentNode.querySelector('.empty-msg'); if (msg) msg.remove();
      state.charts.monthly = new Chart(monthlyCanvas, {
        type: 'line',
        data: {
          labels: months,
          datasets: [{
            label: 'Incidents',
            data: counts,
            borderColor: '#3b82f6',
            backgroundColor: 'rgba(59,130,246,0.1)',
            fill: true,
            tension: 0.3,
            pointBackgroundColor: '#3b82f6',
            pointRadius: 4,
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { beginAtZero: true, ticks: { stepSize: 1 } },
            x: { grid: { display: false } },
          },
        },
      });
    } else {
      monthlyCanvas.style.display = 'none';
      let msg = monthlyCanvas.parentNode.querySelector('.empty-msg');
      if (!msg) { msg = document.createElement('p'); msg.className = 'text-center text-muted empty-msg'; msg.style.padding = '40px'; monthlyCanvas.parentNode.appendChild(msg); }
      msg.textContent = 'No monthly data';
    }
  }

  // Category bar chart
  const catBarCanvas = document.getElementById('category-bar-chart');
  if (catBarCanvas) {
    if (state.charts.categoryBar) { state.charts.categoryBar.destroy(); state.charts.categoryBar = null; }
    const catData = data.by_category || {};
    const labels = Object.keys(catData);
    const values = Object.values(catData);
    if (labels.length) {
      catBarCanvas.style.display = '';
      let msg = catBarCanvas.parentNode.querySelector('.empty-msg'); if (msg) msg.remove();
      const colors = ['#3b82f6', '#f59e0b', '#8b5cf6', '#22c55e', '#ef4444', '#ec4899', '#14b8a6', '#6b7280'];
      state.charts.categoryBar = new Chart(catBarCanvas, {
        type: 'bar',
        data: {
          labels,
          datasets: [{
            label: 'Incidents',
            data: values,
            backgroundColor: colors.slice(0, labels.length),
            borderRadius: 4,
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { beginAtZero: true, ticks: { stepSize: 1 } },
            x: { grid: { display: false } },
          },
        },
      });
    } else {
      catBarCanvas.style.display = 'none';
      let msg = catBarCanvas.parentNode.querySelector('.empty-msg');
      if (!msg) { msg = document.createElement('p'); msg.className = 'text-center text-muted empty-msg'; msg.style.padding = '40px'; catBarCanvas.parentNode.appendChild(msg); }
      msg.textContent = 'No category data';
    }
  }

  // Status pie chart
  const pieCanvas = document.getElementById('status-pie-chart');
  if (pieCanvas) {
    if (state.charts.statusPie) { state.charts.statusPie.destroy(); state.charts.statusPie = null; }
    const statusData = data.by_status || {};
    const labels = Object.keys(statusData);
    const values = Object.values(statusData);
    if (labels.length) {
      pieCanvas.style.display = '';
      let msg = pieCanvas.parentNode.querySelector('.empty-msg'); if (msg) msg.remove();
      const colors = ['#f59e0b', '#3b82f6', '#8b5cf6', '#22c55e', '#6b7280'];
      state.charts.statusPie = new Chart(pieCanvas, {
        type: 'pie',
        data: {
          labels,
          datasets: [{
            data: values,
            backgroundColor: colors.slice(0, labels.length),
            borderWidth: 2,
            borderColor: '#fff',
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom', labels: { boxWidth: 12, padding: 12, font: { size: 12 } } },
          },
        },
      });
    } else {
      pieCanvas.style.display = 'none';
      let msg = pieCanvas.parentNode.querySelector('.empty-msg');
      if (!msg) { msg = document.createElement('p'); msg.className = 'text-center text-muted empty-msg'; msg.style.padding = '40px'; pieCanvas.parentNode.appendChild(msg); }
      msg.textContent = 'No status data';
    }
  }
}

/* ===== LOGS ===== */
async function loadLogs(page) {
  if (!isAdmin()) {
    document.getElementById('view-logs').innerHTML = '<div class="card"><div class="card-body"><div class="empty-state"><div class="empty-state-icon">🔒</div><p>Access restricted to administrators only.</p></div></div></div>';
    return;
  }
  if (page) state.logs.page = page;
  try {
    showLoading();
    const params = new URLSearchParams();
    if (state.logs.page > 1) params.set('page', state.logs.page);
    params.set('per_page', PAGE_SIZE);
    const res = await api.get(`/admin/logs?${params.toString()}`);
    state.logs.data = res.data || [];
    state.logs.total = res.meta?.total || 0;
    renderLogs();
    renderPagination('logs-pagination', state.logs.total, state.logs.page, PAGE_SIZE, p => loadLogs(p));
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    hideLoading();
  }
}

function renderLogs() {
  const tbody = document.getElementById('logs-body');
  if (!tbody) return;
  const logs = state.logs.data;
  if (!logs.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-state"><div class="empty-state-icon">📝</div><p>No log entries</p></td></tr>';
    return;
  }
  tbody.innerHTML = logs.map(log => `
    <tr>
      <td style="white-space:nowrap;">${formatDateTime(log.created_at)}</td>
      <td>${escapeHtml(log.user || log.user_name || '-')}</td>
      <td><span class="badge badge-${log.action === 'delete' ? 'danger' : log.action === 'create' ? 'success' : 'investigating'}">${escapeHtml(log.action || '-')}</span></td>
      <td>${escapeHtml(log.target || '-')}</td>
      <td>${formatLogDetails(log)}</td>
    </tr>
  `).join('');
}

function formatLogDetails(log) {
  let raw = log.details;
  if (!raw) return '<span class="text-muted">—</span>';
  let obj;
  if (typeof raw === 'string') {
    try { obj = JSON.parse(raw); } catch { return escapeHtml(raw); }
  } else {
    obj = raw;
  }
  if (!obj || typeof obj !== 'object' || !Object.keys(obj).length) {
    return '<span class="text-muted">—</span>';
  }

  const labels = {
    old: 'Previous', new: 'Updated to', remarks: 'Remarks',
    note: 'Note', email: 'Email', role: 'Role', admin_type: 'Admin Type',
    action: 'Action', status: 'Status', assigned_to: 'Assigned To',
    priority: 'Priority', station: 'Station',
  };
  const pretty = {
    old: v => escapeHtml(String(v)),
    new: v => `<span class="badge badge-investigating">${escapeHtml(String(v))}</span>`,
    admin_type: v => escapeHtml(adminTypeLabel(v)),
    role: v => escapeHtml(String(v)),
  };

  const rows = Object.entries(obj).map(([k, v]) => {
    const label = labels[k] || k.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    const val = pretty[k] ? pretty[k](v) : escapeHtml(typeof v === 'object' ? JSON.stringify(v) : String(v));
    return `<div class="log-detail-row"><span class="log-detail-key">${label}:</span> ${val}</div>`;
  }).join('');
  return `<div class="log-details">${rows}</div>`;
}

/* ===== REPORTS — multiple report types (CSV-like, printable) ===== */
let allIncidentsForReport = [];
let currentReportType = 'all';

const CATEGORY_LABELS = {
  theft:'Theft',assault:'Assault',burglary:'Burglary',robbery:'Robbery',
  vandalism:'Vandalism',fraud:'Fraud',drug_offence:'Drug Offence',
  domestic_violence:'Domestic Violence',traffic_offence:'Traffic Offence',
  missing_person:'Missing Person',homicide:'Homicide',other:'Other'
};

async function loadReports() {
  try {
    showLoading();
    const res = await api.get('/admin/incidents?per_page=1000');
    allIncidentsForReport = res.data || [];
    bindReportTabs();
    renderReportsView();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    hideLoading();
  }
}

function bindReportTabs() {
  document.querySelectorAll('.report-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.report-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      currentReportType = tab.dataset.report;
      renderReportsView();
    });
  });
  document.getElementById('reports-print-btn').onclick = printAdminReport;
  document.getElementById('reports-csv-btn').onclick = exportAdminCsv;
}

function groupBy(keyFn) {
  const map = {};
  allIncidentsForReport.forEach(inc => {
    const k = keyFn(inc) || 'Unknown';
    (map[k] = map[k] || []).push(inc);
  });
  return map;
}

function reportTitle(type) {
  return {
    all: 'All Incidents Report',
    status: 'Incidents by Status',
    category: 'Incidents by Category',
    station: 'Incidents by Police Station',
    month: 'Incidents by Month',
    priority: 'Incidents by Priority',
  }[type] || 'Report';
}

function renderReportsView() {
  const container = document.getElementById('reports-content');
  if (!container) return;
  if (!allIncidentsForReport.length) {
    container.innerHTML = '<div class="empty-state"><p>No incidents found</p></div>';
    return;
  }

  if (currentReportType === 'all') {
    container.innerHTML = renderDetailedTable(allIncidentsForReport);
    return;
  }

  // Summary report: group + per-group mini tables / counts
  let keyFn, labelFn;
  switch (currentReportType) {
    case 'status':   keyFn = i => i.status; labelFn = v => v; break;
    case 'category': keyFn = i => i.category; labelFn = v => CATEGORY_LABELS[v] || v; break;
    case 'station':  keyFn = i => i.station || 'Unassigned'; labelFn = v => v; break;
    case 'priority': keyFn = i => i.priority; labelFn = v => v; break;
    case 'month':    keyFn = i => (i.date_of_incident || '').slice(0, 7); labelFn = v => v; break;
    default:         keyFn = i => i.status; labelFn = v => v;
  }

  const groups = groupBy(keyFn);
  const order = Object.keys(groups).sort((a, b) => groups[b].length - groups[a].length);

  let html = `<div class="report-summary">`;
  html += `<div class="report-summary-cards">` + order.map(k =>
    `<div class="summary-card"><div class="summary-count">${groups[k].length}</div><div class="summary-label">${escapeHtml(labelFn(k))}</div></div>`
  ).join('') + `</div>`;

  order.forEach(k => {
    html += `<h4 class="report-group-title">${escapeHtml(labelFn(k))} <span class="badge badge-investigating">${groups[k].length}</span></h4>`;
    html += renderDetailedTable(groups[k], false);
  });
  html += `</div>`;
  container.innerHTML = html;
}

function renderDetailedTable(rows, withFooter = true) {
  let html = '<div class="report-table-wrap"><table class="report-table">';
  html += '<thead><tr>';
  html += '<th>#</th><th>Incident No.</th><th>Category</th><th>Date</th><th>Location</th><th>Status</th><th>Priority</th><th>Reporter</th><th>Station</th>';
  html += '</tr></thead><tbody>';

  rows.forEach((inc, i) => {
    html += `<tr>
      <td>${i + 1}</td>
      <td class="mono">${escapeHtml(inc.incident_number)}</td>
      <td>${escapeHtml(CATEGORY_LABELS[inc.category] || inc.category)}</td>
      <td>${formatDateTime(inc.date_of_incident)}</td>
      <td>${escapeHtml(inc.location_name || '-')}</td>
      <td><span class="status-pill status-${inc.status}">${escapeHtml(inc.status)}</span></td>
      <td>${escapeHtml(inc.priority)}</td>
      <td>${escapeHtml(inc.reporter_name || (inc.is_anonymous ? 'Anonymous' : '-'))}</td>
      <td>${escapeHtml(inc.station || '-')}</td>
    </tr>`;
  });

  html += '</tbody></table>';
  if (withFooter) {
    html += `<div class="report-footer">
      <p>Total incidents: <strong>${rows.length}</strong></p>
      <p>Generated: ${new Date().toLocaleString('en-KE')}</p>
      <p>Crime Tracker — Nairobi County | Admin Report</p>
    </div>`;
  }
  html += '</div>';
  return html;
}

function printAdminReport() {
  const content = document.getElementById('reports-content').innerHTML;
  const win = window.open('', '', 'width=900,height=700');
  win.document.write('<html><head><title>Crime Tracker Admin Report</title>');
  win.document.write('<style>');
  win.document.write('body{font-family:Arial,sans-serif;padding:20px;font-size:12px}');
  win.document.write('h2{text-align:center;margin-bottom:4px}');
  win.document.write('.report-header-print{text-align:center;margin-bottom:16px;border-bottom:2px solid #333;padding-bottom:8px}');
  win.document.write('table{width:100%;border-collapse:collapse;margin-top:8px}');
  win.document.write('th,td{border:1px solid #333;padding:6px 8px;text-align:left;font-size:11px}');
  win.document.write('th{background:#f0f0f0;font-weight:bold}');
  win.document.write('tr:nth-child(even){background:#f9f9f9}');
  win.document.write('.status-pill{padding:2px 8px;border-radius:10px;color:white;font-size:10px}');
  win.document.write('.mono{font-family:monospace}');
  win.document.write('.report-footer{margin-top:16px;border-top:1px solid #ccc;padding-top:8px;font-size:10px;color:#666}');
  win.document.write('.report-footer p{margin:2px 0}');
  win.document.write('.card-header-actions,.no-print,.report-menu,.report-tab{display:none}');
  win.document.write('.report-group-title{margin:18px 0 6px;font-size:13px}');
  win.document.write('</style></head><body>');
  win.document.write('<div class="report-header-print"><h2>Crime Tracker — Nairobi County</h2>');
  win.document.write('<p>' + reportTitle(currentReportType) + ' | Generated: ' + new Date().toLocaleString('en-KE') + '</p></div>');
  win.document.write(content);
  win.document.write('</body></html>');
  win.document.close();
  win.print();
}

function exportAdminCsv() {
  const rows = currentReportType === 'all'
    ? allIncidentsForReport
    : Object.values(groupBy(k => {
        if (currentReportType === 'status') return k.status;
        if (currentReportType === 'category') return k.category;
        if (currentReportType === 'station') return k.station || 'Unassigned';
        if (currentReportType === 'priority') return k.priority;
        if (currentReportType === 'month') return (k.date_of_incident || '').slice(0, 7);
        return k.status;
      })).flat();

  if (!rows.length) { showToast('No data to export', 'error'); return; }

  const headers = ['#','Incident Number','Category','Description','Date of Incident','Location','Lat','Lng','Status','Priority','Reporter','Station'];
  const out = [headers.join(',')];
  rows.forEach((inc, i) => {
    out.push([
      i + 1,
      `"${inc.incident_number || ''}"`,
      `"${inc.category || ''}"`,
      `"${(inc.description || '').replace(/"/g, '""')}"`,
      `"${inc.date_of_incident || ''}"`,
      `"${inc.location_name || ''}"`,
      inc.latitude || '',
      inc.longitude || '',
      `"${inc.status || ''}"`,
      `"${inc.priority || ''}"`,
      `"${inc.reporter_name || ''}"`,
      `"${inc.station || ''}"`
    ].join(','));
  });
  const csv = '\uFEFF' + out.join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `crime_tracker_${currentReportType}_report_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('CSV exported', 'success');
}

/* ===== NOTIFICATIONS ===== */
async function loadNotifications() {
  try {
    const res = await api.get('/notifications');
    state.notifications = res.data || [];
    renderNotifications();
    updateNotifBadge();
  } catch (err) {
    console.warn('Notifications load failed:', err.message);
  }
}

function renderNotifications() {
  const body = document.getElementById('notif-panel-body');
  if (!body) return;
  if (!state.notifications.length) {
    body.innerHTML = '<div class="notif-empty"><div class="notif-empty-icon">🔔</div><p>No notifications yet</p></div>';
    return;
  }
  body.innerHTML = state.notifications.map(n => `
    <div class="notif-item ${n.is_read ? '' : 'unread'}" onclick="markNotifRead(${n.id})">
      <div class="notif-item-icon">${n.icon || '🔔'}</div>
      <div class="notif-item-content">
        <div class="notif-item-title">${escapeHtml(n.title || 'Notification')}</div>
        <div class="notif-item-message">${escapeHtml(n.message || '')}</div>
        <div class="notif-item-time">${formatDateTime(n.created_at)}</div>
      </div>
    </div>
  `).join('');
}

function updateNotifBadge() {
  const dot = document.getElementById('notif-dot');
  if (!dot) return;
  const unread = state.notifications.filter(n => !n.is_read).length;
  dot.classList.toggle('has-unread', unread > 0);
}

async function markNotifRead(id) {
  try {
    await api.put(`/notifications/${id}/read`);
    const notif = state.notifications.find(n => n.id === id);
    if (notif) notif.is_read = true;
    renderNotifications();
    updateNotifBadge();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function markAllNotifRead() {
  try {
    await api.put('/notifications/read-all');
    state.notifications.forEach(n => n.is_read = true);
    renderNotifications();
    updateNotifBadge();
    showToast('All notifications marked as read', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function toggleNotifPanel() {
  const panel = document.getElementById('notif-panel');
  if (!panel) return;
  panel.classList.toggle('open');
  if (panel.classList.contains('open')) loadNotifications();
}

/* ===== INIT ===== */
document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;
      const role = document.getElementById('role').value;
      const errorEl = document.getElementById('login-error');
      const btn = document.getElementById('login-btn');

      if (!email || !password || !role) {
        errorEl.textContent = 'Please fill in all fields';
        return;
      }

      errorEl.textContent = '';
      btn.disabled = true;
      btn.textContent = 'Signing in...';

      try {
        await login(email, password, role);
        window.location.href = 'dashboard.html';
      } catch (err) {
        errorEl.textContent = err.message;
        btn.disabled = false;
        btn.textContent = 'Sign In';
      }
    });

    const roleSelect = document.getElementById('role');
    if (roleSelect) {
      roleSelect.addEventListener('change', () => {
        const errEl = document.getElementById('login-error');
        if (roleSelect.value === 'citizen') {
          errEl.textContent = 'Citizens cannot access the admin portal. Select Police or Admin.';
        } else {
          errEl.textContent = '';
        }
      });
    }
    return;
  }

  // Dashboard page
  if (!requireAuth()) return;

  const user = api.getUser();
  if (user) {
    document.getElementById('sidebar-name').textContent = user.name || 'User';
    const roleEl = document.getElementById('sidebar-role');
    if (user.role === 'admin') {
      roleEl.textContent = adminTypeLabel(user.admin_type);
    } else {
      roleEl.textContent = user.role === 'police' ? 'Police Officer' : (user.role || '');
    }
    document.getElementById('sidebar-avatar').textContent = (user.name || 'A')[0].toUpperCase();
  }

  // Hamburger
  document.getElementById('hamburger-btn').addEventListener('click', toggleSidebar);
  document.getElementById('sidebar-overlay').addEventListener('click', closeSidebar);

  // Nav items
  document.querySelectorAll('.nav-item').forEach(el => {
    el.addEventListener('click', () => switchView(el.dataset.view));
  });

  // Logout
  document.getElementById('logout-btn').addEventListener('click', logout);

  // Modal close
  document.getElementById('modal-close-btn').addEventListener('click', closeModal);
  document.getElementById('modal-overlay').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeModal();
  });

  // Incidents filter
  document.getElementById('incidents-search-btn').addEventListener('click', () => {
    state.incidents.status = document.getElementById('filter-status').value;
    state.incidents.category = document.getElementById('filter-category').value;
    state.incidents.priority = document.getElementById('filter-priority').value;
    state.incidents.search = document.getElementById('filter-search').value.trim();
    state.incidents.dateFrom = document.getElementById('filter-date-from').value;
    state.incidents.dateTo = document.getElementById('filter-date-to').value;
    state.incidents.page = 1;
    loadIncidents();
  });

  // Users filter
  document.getElementById('users-search-btn').addEventListener('click', () => {
    state.users.search = document.getElementById('users-search').value.trim();
    state.users.role = document.getElementById('users-role-filter').value;
    state.users.page = 1;
    loadUsers();
  });

  // Create User (system admin)
  const cuBtn = document.getElementById('create-user-btn');
  if (cuBtn) {
    cuBtn.addEventListener('click', () => {
      document.getElementById('create-user-form').reset();
      document.getElementById('create-user-error').textContent = '';
      showCreateUserStationField();
      document.getElementById('create-user-modal').style.display = 'flex';
    });
  }
  const cuRole = document.getElementById('cu-role');
  if (cuRole) cuRole.addEventListener('change', showCreateUserStationField);
  const cuSubmit = document.getElementById('create-user-submit');
  if (cuSubmit) {
    cuSubmit.addEventListener('click', async () => {
      const payload = {
        id_number: document.getElementById('cu-id').value.trim(),
        full_name: document.getElementById('cu-name').value.trim(),
        email: document.getElementById('cu-email').value.trim(),
        phone: document.getElementById('cu-phone').value.trim() || null,
        role: document.getElementById('cu-role').value,
        password: document.getElementById('cu-password').value,
      };
      if (payload.role === 'admin') payload.admin_type = document.getElementById('cu-admin-type').value;
      if (payload.role === 'police') payload.station = document.getElementById('cu-station').value.trim() || null;
      const errEl = document.getElementById('create-user-error');
      errEl.textContent = '';
      try {
        showLoading();
        await api.post('/admin/users', payload);
        showToast('User created successfully', 'success');
        closeModal('create-user-modal');
        loadUsers();
      } catch (err) {
        errEl.textContent = err.message;
      } finally {
        hideLoading();
      }
    });
  }

  // Notifications
  document.getElementById('notif-btn').addEventListener('click', toggleNotifPanel);
  document.getElementById('notif-panel-close').addEventListener('click', toggleNotifPanel);
  document.getElementById('mark-all-read-btn').addEventListener('click', markAllNotifRead);

  // Enter key on filter search fields
  document.getElementById('filter-search').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') document.getElementById('incidents-search-btn').click();
  });
  document.getElementById('users-search').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') document.getElementById('users-search-btn').click();
  });

  // Initial load
  switchView('dashboard');
  loadNotifications();

  // Poll notifications every 60s
  setInterval(loadNotifications, 60000);
});
