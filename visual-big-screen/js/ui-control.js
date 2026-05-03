/* ============================================
   穹脊守望者 · 指挥中心可视化大屏
   界面控制模块 - 面板 / 弹窗 / 事件 / 初始化
   ============================================ */

import {
  store, generateMockData, generateAlert, generateTrackData,
  setupNetworkListeners, DeviceCommunicator
} from './data-handler.js';

import {
  showModal, hideModal, hideAllModals,
  flashScreenEdge, startFlashingScreenEdge, stopFlashingScreenEdge,
  vibrateAlert, playAlertSound, playWarningSound, showToast,
  startBreathe, createStatusBadge, updateBadgePosition, removeBadge, clearAllBadges
} from './animation.js';

import {
  initScene, createMemberModel, createDeviceModel,
  updateMemberPosition, updateMemberStatus, updateDeviceStatus,
  setView, zoomIn, zoomOut, getZoomLevel,
  onModelClick, worldToScreen,
  drawTrail, animateTrailDraw, clearTrails,
  getMemberModel, getDeviceModel
} from './three-init.js';

// --- Application State ---
let appData = { members: [], devices: [] };
let alertRecords = [];
let selectedMemberId = null;
let selectedTrackMember = null;
let trackPlaying = false;
let isLoggedIn = false;
let currentUser = null;
let mockUpdateInterval = null;

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
  initApp();
});

async function initApp() {
  setupScale();
  setupNetworkListeners(onNetworkOnline, onNetworkOffline);

  // Initialize 3D scene
  const container = document.getElementById('threeContainer');
  initScene(container);

  // Register 3D click handler
  onModelClick(onModelClicked);

  // Generate mock data
  const mock = generateMockData();
  appData = mock;

  // Create 3D models
  mock.members.forEach(m => createMemberModel(m));
  mock.devices.forEach(d => createDeviceModel(d));

  // Store in IndexedDB
  for (const m of mock.members) {
    await store.put('members', m).catch(() => {});
  }
  for (const d of mock.devices) {
    await store.put('devices', d).catch(() => {});
  }

  // Purge old data
  store.purgeOldData().catch(() => {});

  // Render UI panels
  renderMemberList();
  renderDeviceList();

  // Setup event listeners
  setupPanelTabs();
  setupViewControls();
  setupBottomButtons();
  setupModalButtons();
  setupFullscreen();
  setupClock();
  updateNetworkStatus();

  // Auto-login simulation (WeChat login stub)
  simulateLogin();

  // Start mock data updates
  startMockUpdates();

  // Initial scale
  handleResize();
  window.addEventListener('resize', handleResize);
}

// --- Responsive Scaling (maintain 16:9) ---
function setupScale() {
  window.addEventListener('resize', handleResize);
}

function handleResize() {
  const dashboard = document.getElementById('dashboard');
  const baseW = 1920;
  const baseH = 1080;

  if (document.fullscreenElement) {
    dashboard.classList.add('fullscreen');
    dashboard.style.transform = 'none';
    return;
  }

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const scaleX = vw / baseW;
  const scaleY = vh / baseH;
  const scale = Math.min(scaleX, scaleY);

  dashboard.classList.add('scaled');
  dashboard.style.transform = `scale(${scale})`;

  // Center the scaled dashboard
  const offsetX = (vw - baseW * scale) / 2;
  const offsetY = (vh - baseH * scale) / 2;
  dashboard.style.left = `${offsetX}px`;
  dashboard.style.top = `${offsetY}px`;
}

// --- Login Simulation ---
function simulateLogin() {
  // Simulate WeChat login for demo
  const mockUser = {
    id: 'wx-user-001',
    name: '张领队',
    avatar: '👤',
    role: 'leader',
  };
  loginUser(mockUser);
}

function loginUser(user) {
  isLoggedIn = true;
  currentUser = user;
  document.getElementById('userName').textContent = user.name;
  showToast(`已登录: ${user.name}`, 2000);
}

function logoutUser() {
  isLoggedIn = false;
  currentUser = null;
  document.getElementById('userName').textContent = '未登录';
  store.clear('members').catch(() => {});
  store.clear('devices').catch(() => {});
  store.clear('tracks').catch(() => {});
  showToast('已退出登录，本地数据已清除', 2000);
}

// --- Panel Tabs ---
function setupPanelTabs() {
  const tabs = document.querySelectorAll('.panel-tab');
  const panels = document.querySelectorAll('.panel-content');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const panelName = tab.dataset.panel;

      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      panels.forEach(p => p.classList.remove('active'));
      const panel = document.getElementById(`panel-${panelName}`);
      if (panel) panel.classList.add('active');
    });
  });
}

function switchToAlertPanel() {
  const alertTab = document.querySelector('.panel-tab[data-panel="alerts"]');
  if (alertTab) alertTab.click();
}

// --- View Controls ---
function setupViewControls() {
  document.querySelectorAll('.view-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const view = btn.dataset.view;
      if (view === 'focus') {
        const focusId = selectedMemberId || appData.members[0]?.id;
        setView('focus', focusId);
      } else if (view === 'camp') {
        setView('camp');
      } else {
        setView('overview');
      }
    });
  });

  document.getElementById('zoomIn').addEventListener('click', () => {
    zoomIn();
    document.getElementById('zoomLevel').textContent = getZoomLevel();
  });

  document.getElementById('zoomOut').addEventListener('click', () => {
    zoomOut();
    document.getElementById('zoomLevel').textContent = getZoomLevel();
  });

  document.getElementById('viewToggle').addEventListener('click', toggleViewMode);
}

// --- 3D / List view toggle ---
let isListView = false;

function toggleViewMode() {
  isListView = !isListView;
  const toggleBtn = document.getElementById('viewToggle');
  const overlay = document.getElementById('listViewOverlay');

  if (isListView) {
    toggleBtn.querySelector('.vt-label').textContent = '🌐';
    if (!overlay) {
      createListViewOverlay();
    } else {
      overlay.classList.add('active');
    }
  } else {
    toggleBtn.querySelector('.vt-label').textContent = '📋';
    if (overlay) overlay.classList.remove('active');
  }
}

function createListViewOverlay() {
  const scenePanel = document.getElementById('scenePanel');
  const overlay = document.createElement('div');
  overlay.className = 'list-view-overlay active';
  overlay.id = 'listViewOverlay';

  const table = document.createElement('table');
  table.className = 'list-view-table';
  table.innerHTML = `
    <thead>
      <tr>
        <th>优先级</th><th>队员</th><th>状态</th><th>海拔(m)</th>
        <th>设备电量</th><th>信号</th><th>最后更新</th>
      </tr>
    </thead>
    <tbody id="listViewBody"></tbody>
  `;
  overlay.appendChild(table);
  scenePanel.appendChild(overlay);
  renderListView();
}

function renderListView() {
  const tbody = document.getElementById('listViewBody');
  if (!tbody) return;

  // Sort by priority: danger > lagging > normal > offline
  const priority = { danger: 0, lagging: 1, normal: 2, offline: 3 };
  const sorted = [...appData.members].sort((a, b) =>
    (priority[a.status] ?? 2) - (priority[b.status] ?? 2)
  );

  tbody.innerHTML = sorted.map(m => `
    <tr class="${m.status === 'danger' ? 'priority-danger' : m.status === 'lagging' ? 'priority-warn' : ''}">
      <td>${m.status === 'danger' ? '🔴' : m.status === 'lagging' ? '🟡' : m.status === 'offline' ? '⚫' : '🟢'}</td>
      <td><strong>${m.name}</strong><br><small>${m.note}</small></td>
      <td><span class="member-status-tag tag-${m.status === 'danger' ? 'danger' : m.status === 'lagging' ? 'warn' : m.status === 'offline' ? 'offline' : 'ok'}">${statusLabel(m.status)}</span></td>
      <td>${m.position.alt.toFixed(0)}</td>
      <td>${m.battery}%</td>
      <td>${m.signal}%</td>
      <td>${formatTime(m.lastUpdate)}</td>
    </tr>
  `).join('');
}

function statusLabel(s) {
  return { normal: '正常', lagging: '掉队', danger: '遇险', offline: '离线' }[s] || '未知';
}

// --- Bottom Buttons ---
function setupBottomButtons() {
  document.getElementById('btnSelfCheck').addEventListener('click', startSelfCheck);
  document.getElementById('btnTrackPlayback').addEventListener('click', () => showModal('trackModal'));
  document.getElementById('btnDismissAlert').addEventListener('click', dismissAllAlerts);
  document.getElementById('btnTeamManage').addEventListener('click', () => showModal('teamModal'));
}

// --- Modal Buttons ---
function setupModalButtons() {
  // Close buttons
  document.querySelectorAll('.modal-close').forEach(btn => {
    btn.addEventListener('click', () => {
      hideAllModals();
    });
  });

  // Click overlay to close
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) hideAllModals();
    });
  });

  // Alert modal actions
  document.getElementById('btnLocateAlert').addEventListener('click', () => {
    if (selectedMemberId) {
      setView('focus', selectedMemberId);
      document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'));
      const focusBtn = document.querySelector('.view-btn[data-view="focus"]');
      if (focusBtn) focusBtn.classList.add('active');
    }
    hideAllModals();
  });

  document.getElementById('btnNotifyTeam').addEventListener('click', () => {
    showToast('团队提醒已发送', 2000);
    hideAllModals();
  });

  document.getElementById('btnConfirmAlert').addEventListener('click', () => {
    resolveCurrentAlert();
  });

  // Track modal
  document.querySelectorAll('.speed-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.speed-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  document.getElementById('btnStartTrack').addEventListener('click', startTrackPlayback);
  document.getElementById('btnStopTrack').addEventListener('click', stopTrackPlayback);

  // Team modal
  document.getElementById('btnCopyCode').addEventListener('click', () => {
    const code = document.getElementById('teamCode').textContent;
    navigator.clipboard?.writeText(code).then(() => {
      showToast('邀请码已复制', 1500);
    }).catch(() => {
      showToast('复制失败，请手动复制', 1500);
    });
  });

  document.getElementById('btnJoinTeam').addEventListener('click', () => {
    const input = document.getElementById('joinCodeInput');
    const code = input.value.trim();
    if (code) {
      showToast(`已加入团队: ${code}`, 2000);
      input.value = '';
      hideAllModals();
    }
  });

  // Close member modal
  document.getElementById('closeMemberModal').addEventListener('click', () => hideModal('memberModal'));

  // Populate track member select
  const select = document.getElementById('trackMemberSelect');
  appData.members.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = m.name;
    select.appendChild(opt);
  });

  // Populate team role list
  renderTeamRoles();
}

// --- Fullscreen ---
function setupFullscreen() {
  document.getElementById('fullscreenBtn').addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', handleResize);
  document.addEventListener('webkitfullscreenchange', handleResize);

  // F11 support
  document.addEventListener('keydown', (e) => {
    if (e.key === 'F11') {
      e.preventDefault();
      toggleFullscreen();
    }
  });
}

function toggleFullscreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen();
  } else {
    document.documentElement.requestFullscreen();
  }
}

// --- Clock ---
function setupClock() {
  updateClock();
  setInterval(updateClock, 1000);
}

function updateClock() {
  const now = new Date();
  const str = now.toLocaleTimeString('zh-CN', { hour12: false });
  document.getElementById('clockDisplay').textContent = str;
}

// --- Network ---
function updateNetworkStatus() {
  const netEl = document.getElementById('netStatus');
  const icon = netEl.querySelector('.stat-icon');
  if (navigator.onLine) {
    icon.className = 'stat-icon net-online';
    icon.textContent = '◉';
    netEl.title = '在线';
    document.getElementById('offlineBanner').classList.remove('active');
  } else {
    icon.className = 'stat-icon net-offline';
    icon.textContent = '◉';
    netEl.title = '离线';
    document.getElementById('offlineBanner').classList.add('active');
    document.getElementById('lastOnlineTime').textContent = formatTime(Date.now());
  }
}

function onNetworkOnline() {
  updateNetworkStatus();
  showToast('网络已连接，同步数据中...', 2000);
  syncOfflineData();
}

function onNetworkOffline() {
  updateNetworkStatus();
  showToast('网络已断开，切换至离线模式', 3000);
}

async function syncOfflineData() {
  try {
    const localAlerts = await store.getAll('alerts');
    console.log(`[Sync] Syncing ${localAlerts.length} alerts to cloud`);
    // In production: send to server
  } catch (err) {
    console.warn('[Sync] Sync failed:', err);
  }
}

// --- Member List Rendering ---
function renderMemberList() {
  const container = document.getElementById('memberList');
  const priority = { danger: 0, lagging: 1, normal: 2, offline: 3 };
  const sorted = [...appData.members].sort((a, b) =>
    (priority[a.status] ?? 2) - (priority[b.status] ?? 2)
  );

  document.getElementById('memberCount').textContent = `${appData.members.length}人`;

  container.innerHTML = sorted.map(m => `
    <li class="member-card status-${m.status === 'danger' ? 'danger' : m.status === 'lagging' ? 'warn' : m.status === 'offline' ? 'offline' : ''}"
        data-member-id="${m.id}" data-status="${m.status}">
      <div class="member-avatar ${m.status === 'danger' ? 'danger' : m.status === 'lagging' ? 'warn' : m.status === 'offline' ? 'offline' : ''}">
        ${m.name.charAt(0)}
      </div>
      <div class="member-info">
        <div class="member-name">${m.name}</div>
        <div class="member-meta">
          <span>${m.note}</span>
          <span class="member-status-tag tag-${m.status === 'danger' ? 'danger' : m.status === 'lagging' ? 'warn' : m.status === 'offline' ? 'offline' : 'ok'}">
            ${statusLabel(m.status)}
          </span>
        </div>
      </div>
      <div class="member-actions-row">
        <button class="member-action-btn btn-locate" data-member-id="${m.id}">📍</button>
        <button class="member-action-btn btn-detail" data-member-id="${m.id}">详情</button>
      </div>
    </li>
  `).join('');

  // Add event listeners
  container.querySelectorAll('.member-card').forEach(card => {
    card.addEventListener('click', (e) => {
      // Don't trigger if clicking action buttons
      if (e.target.closest('.member-action-btn')) return;
      const memberId = card.dataset.memberId;
      focusMember(memberId);
      showMemberDetail(memberId);
    });
  });

  container.querySelectorAll('.btn-locate').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      focusMember(btn.dataset.memberId);
    });
  });

  container.querySelectorAll('.btn-detail').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      showMemberDetail(btn.dataset.memberId);
    });
  });
}

function focusMember(memberId) {
  selectedMemberId = memberId;
  setView('focus', memberId);
  document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'));
  const focusBtn = document.querySelector('.view-btn[data-view="focus"]');
  if (focusBtn) focusBtn.classList.add('active');
}

function showMemberDetail(memberId) {
  const member = appData.members.find(m => m.id === memberId);
  if (!member) return;

  const device = appData.devices.find(d => d.memberId === memberId);

  document.getElementById('modalMemberName').textContent = member.name;
  document.getElementById('modalMemberBody').innerHTML = `
    <div class="member-detail-grid">
      <div class="member-detail-item">
        <div class="member-detail-label">状态</div>
        <div class="member-detail-value" style="color: ${getStatusTextColor(member.status)}">${statusLabel(member.status)}</div>
      </div>
      <div class="member-detail-item">
        <div class="member-detail-label">角色</div>
        <div class="member-detail-value">${member.role === 'leader' ? '领队' : '队员'}</div>
      </div>
      <div class="member-detail-item">
        <div class="member-detail-label">海拔</div>
        <div class="member-detail-value">${member.position.alt.toFixed(0)} m</div>
      </div>
      <div class="member-detail-item">
        <div class="member-detail-label">坐标</div>
        <div class="member-detail-value" style="font-size:12px;font-family:monospace">${member.position.lat.toFixed(6)}, ${member.position.lng.toFixed(6)}</div>
      </div>
      <div class="member-detail-item">
        <div class="member-detail-label">设备</div>
        <div class="member-detail-value">${device ? device.name : '未绑定'}</div>
      </div>
      <div class="member-detail-item">
        <div class="member-detail-label">电量</div>
        <div class="member-detail-value" style="color: ${member.battery <= 20 ? 'var(--color-danger)' : 'var(--color-ok)'}">${member.battery}%</div>
      </div>
    </div>
  `;

  showModal('memberModal');
}

// --- Device List Rendering ---
function renderDeviceList() {
  const container = document.getElementById('deviceList');
  document.getElementById('devicePanelCount').textContent = `${appData.devices.length}台`;

  container.innerHTML = appData.devices.map(d => `
    <li class="device-card">
      <div class="device-icon ${d.batteryLevel === 'low' ? 'warn' : d.status === 'disconnected' ? 'offline' : ''}">
        🎒
      </div>
      <div class="device-info">
        <div class="device-name">${d.name} <small style="color:var(--color-text-muted)">· ${d.memberName}</small></div>
        <div class="device-meta">
          <span class="device-battery">
            ⚡ ${d.battery}%
            <span class="battery-bar"><span class="battery-fill ${d.batteryLevel}" style="width:${d.battery}%"></span></span>
          </span>
          <span class="device-signal">📶 ${d.signal}%</span>
          <span class="member-status-tag tag-${d.status === 'connected' ? 'ok' : 'offline'}">${d.status === 'connected' ? '已连接' : '离线'}</span>
        </div>
      </div>
    </li>
  `).join('');
}

// --- Alert Management ---
function triggerAlert(typeIndex = 0) {
  const alert = generateAlert(typeIndex);
  alertRecords.unshift(alert);

  // Store in IndexedDB
  store.put('alerts', alert).catch(() => {});

  // Update UI
  renderAlertList();
  updateAlertBadge();

  // Flash screen and play sound
  if (alert.level === 'danger') {
    flashScreenEdge();
    startFlashingScreenEdge();
    vibrateAlert();
    playAlertSound();

    // Auto-stop flashing after 3s
    setTimeout(stopFlashingScreenEdge, 3000);
  } else {
    playWarningSound();
  }

  // Show alert modal for danger
  if (alert.level === 'danger') {
    showAlertModal(alert);
  }

  // Focus on affected member in 3D
  if (alert.memberId) {
    selectedMemberId = alert.memberId;
    setView('focus', alert.memberId);

    // Update member status
    const member = appData.members.find(m => m.id === alert.memberId);
    if (member) {
      member.status = alert.type === 'fall' || alert.type === 'water' ? 'danger' : 'lagging';
      updateMemberStatus(alert.memberId, member.status);
      renderMemberList();
      if (isListView) renderListView();
    }
  }

  // Auto-switch to alert panel
  switchToAlertPanel();

  return alert;
}

let currentResolvingAlert = null;

function showAlertModal(alert) {
  currentResolvingAlert = alert;
  document.getElementById('modalAlertBody').innerHTML = `
    <p style="font-size:var(--fs-core);font-weight:700;color:var(--color-danger);margin-bottom:8px;">${alert.title}</p>
    <p style="margin-bottom:4px;"><strong>队员:</strong> ${alert.memberName}</p>
    <p style="margin-bottom:4px;"><strong>时间:</strong> ${formatTime(alert.timestamp)}</p>
    <p style="margin-bottom:4px;"><strong>详情:</strong> ${alert.detail}</p>
    ${alert.position ? `<p style="margin-bottom:4px;"><strong>位置:</strong> ${alert.position.lat.toFixed(6)}, ${alert.position.lng.toFixed(6)} 海拔 ${alert.position.alt?.toFixed(0) || '--'}m</p>` : ''}
  `;
  showModal('alertModal');
}

function resolveCurrentAlert() {
  if (currentResolvingAlert) {
    currentResolvingAlert.resolved = true;
    store.put('alerts', currentResolvingAlert).catch(() => {});
    renderAlertList();
    updateAlertBadge();
    stopFlashingScreenEdge();
    currentResolvingAlert = null;
    hideAllModals();
    showToast('预警已解除', 2000);
  }
}

function dismissAllAlerts() {
  alertRecords.forEach(a => { a.resolved = true; });
  stopFlashingScreenEdge();
  currentResolvingAlert = null;
  renderAlertList();
  updateAlertBadge();
  hideAllModals();
  showToast('所有预警已解除', 2000);
}

function renderAlertList() {
  const container = document.getElementById('alertList');
  const unresolved = alertRecords.filter(a => !a.resolved);

  if (alertRecords.length === 0) {
    container.innerHTML = '<li class="alert-empty">暂无预警记录</li>';
  } else {
    container.innerHTML = alertRecords.map(a => `
      <li class="alert-card ${a.resolved ? '' : 'unresolved'}">
        <div class="alert-card__header">
          <span class="alert-card__type ${a.level === 'danger' ? 'type-danger' : 'type-warn'}">${a.title}</span>
          <span class="alert-card__time">${formatTime(a.timestamp)}</span>
        </div>
        <div class="alert-card__info">
          <span>👤 ${a.memberName}</span>
          <span>📍 ${a.position ? a.position.alt?.toFixed(0) + 'm' : '--'}</span>
          <span>${a.resolved ? '✅ 已处理' : '🔴 未处理'}</span>
        </div>
        <div class="alert-card__actions">
          <button class="alert-action-btn btn-locate-alert" data-member-id="${a.memberId}">📍 定位</button>
          <button class="alert-action-btn btn-resolve-alert" data-alert-id="${a.id}" ${a.resolved ? 'disabled' : ''}>${a.resolved ? '已解除' : '✓ 解除'}</button>
        </div>
      </li>
    `).join('');

    // Add event listeners
    container.querySelectorAll('.btn-locate-alert').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (btn.dataset.memberId) focusMember(btn.dataset.memberId);
      });
    });
    container.querySelectorAll('.btn-resolve-alert').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const alertId = btn.dataset.alertId;
        const alert = alertRecords.find(a => a.id === alertId);
        if (alert) {
          alert.resolved = true;
          stopFlashingScreenEdge();
          currentResolvingAlert = null;
          renderAlertList();
          updateAlertBadge();
          showToast('预警已解除', 2000);
        }
      });
    });
  }

  // Update top bar stats
  document.getElementById('onlineCount').textContent = appData.members.filter(m => m.online).length;
  document.getElementById('offlineCount').textContent = appData.members.filter(m => !m.online).length;
}

function updateAlertBadge() {
  const unresolved = alertRecords.filter(a => !a.resolved).length;
  const badge = document.getElementById('alertTabBadge');
  badge.textContent = unresolved;
  badge.style.display = unresolved > 0 ? 'inline-block' : 'none';
}

// --- 3D Model Click Handler ---
function onModelClicked(userData) {
  if (!userData) {
    // Deselect
    selectedMemberId = null;
    return;
  }

  if (userData.type === 'member') {
    showMemberDetail(userData.memberId);
    focusMember(userData.memberId);
  } else if (userData.type === 'device') {
    const device = appData.devices.find(d => d.id === userData.deviceId);
    if (device) {
      showToast(`设备: ${device.name} · 电量: ${device.battery}% · 信号: ${device.signal}%`, 3000);
    }
  }
}

// --- Self Check ---
async function startSelfCheck() {
  showToast('正在自检...', 1500);

  // Simulate checking animation on device models
  for (const d of appData.devices) {
    const model = getDeviceModel(d.id);
    if (!model) continue;
    const light = model.getObjectByName('signalLight');
    if (light) {
      light.material.color.set('#FF9F1C');
      light.material.emissive.set('#FF9F1C');
      light.material.emissiveIntensity = 1.2;
    }
  }

  // Wait for "check" to complete
  await new Promise(resolve => setTimeout(resolve, 2500));

  // Generate results
  const results = appData.devices.map(d => ({
    name: d.name,
    memberName: d.memberName,
    passed: d.selfCheckPassed,
    items: d.selfCheckItems,
  }));

  // Reset device lights
  for (const device of appData.devices) {
    const model = getDeviceModel(device.id);
    if (!model) continue;
    const light = model.getObjectByName('signalLight');
    if (light && device) {
      const color = device.status === 'connected'
        ? (device.batteryLevel === 'low' ? '#F4A261' : '#2A9D8F')
        : '#6C757D';
      light.material.color.set(color);
      light.material.emissive.set(color);
      light.material.emissiveIntensity = 0.8;
    }
  }

  // Update report panel
  renderReportPanel(results);

  // Switch to report panel
  const reportTab = document.querySelector('.panel-tab[data-panel="report"]');
  if (reportTab) reportTab.click();

  const allPassed = results.every(r => r.passed);
  if (allPassed) {
    showToast('自检完成: 全部正常', 2000);
  } else {
    const failCount = results.filter(r => !r.passed).length;
    showToast(`自检完成: ${failCount} 台设备异常`, 3000);
  }
}

function renderReportPanel(results) {
  const body = document.getElementById('reportBody');
  body.innerHTML = results.map(r => `
    <div class="report-item">
      <div>
        <div class="report-item__name">${r.name} · ${r.memberName}</div>
        <div style="font-size:12px;color:var(--color-text-muted);margin-top:4px">
          ${r.items.map(i => `${i.ok ? '✅' : '❌'} ${i.name}`).join(' · ')}
        </div>
      </div>
      <div class="report-item__status ${r.passed ? 'ok' : 'fail'}">
        ${r.passed ? '✓ 正常' : '✕ 异常'}
      </div>
    </div>
  `).join('');
}

// --- Track Playback ---
async function startTrackPlayback() {
  if (trackPlaying) return;

  const select = document.getElementById('trackMemberSelect');
  const memberId = select.value;
  const speedBtn = document.querySelector('.speed-btn.active');
  const speed = speedBtn ? parseFloat(speedBtn.dataset.speed) : 1;

  const trackData = generateTrackData(memberId === 'all' ? appData.members[0].id : memberId, 300);
  selectedTrackMember = memberId;

  document.getElementById('btnStartTrack').disabled = true;
  document.getElementById('btnStopTrack').disabled = false;
  trackPlaying = true;

  // Clear previous trail
  clearTrails();

  const color = memberId === 'all' ? '#FF9F1C' : '#2A9D8F';
  const trail = drawTrail(trackData, color);

  const duration = 10000 / speed;
  const startTime = performance.now();

  document.getElementById('trackInfo').textContent =
    `回放中 · ${memberId === 'all' ? '全部队员' : appData.members.find(m => m.id === memberId)?.name || memberId} · ${speed}× 速度`;

  function playbackLoop(now) {
    if (!trackPlaying) return;

    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / duration);
    document.getElementById('trackProgressBar').style.width = `${progress * 100}%`;

    if (progress < 1) {
      requestAnimationFrame(playbackLoop);
    } else {
      stopTrackPlayback();
    }
  }

  await animateTrailDraw(trail, duration);
  requestAnimationFrame(playbackLoop);
}

function stopTrackPlayback() {
  trackPlaying = false;
  document.getElementById('btnStartTrack').disabled = false;
  document.getElementById('btnStopTrack').disabled = true;
  document.getElementById('trackInfo').textContent = '回放已停止';
}

// --- Team Roles ---
function renderTeamRoles() {
  const container = document.getElementById('teamRoleList');
  container.innerHTML = appData.members.map(m => `
    <li class="team-role-item">
      <span class="team-role-name">${m.name}</span>
      <span class="team-role-badge ${m.role === 'leader' ? 'role-leader' : 'role-member'}">${m.role === 'leader' ? '领队' : '队员'}</span>
    </li>
  `).join('');
}

// --- Mock Data Updates (simulate real-time positioning) ---
function startMockUpdates() {
  // Update positions every 2 seconds
  mockUpdateInterval = setInterval(() => {
    const now = Date.now();

    appData.members.forEach(m => {
      if (m.status === 'offline') return;

      // Slight position drift
      m.position.lat += (Math.random() - 0.5) * 0.0002;
      m.position.lng += (Math.random() - 0.5) * 0.0002;
      m.position.alt += (Math.random() - 0.5) * 4;
      m.position.alt = Math.max(2400, Math.min(3500, m.position.alt));
      m.heading = (m.heading + (Math.random() - 0.5) * 15) % 360;
      m.speed = Math.max(0.3, Math.min(5, m.speed + (Math.random() - 0.5) * 0.4));
      m.lastUpdate = now;

      // Update 3D model position
      updateMemberPosition(m.id, m.position);

      // Update device battery slowly
      const device = appData.devices.find(d => d.memberId === m.id);
      if (device) {
        device.battery = Math.max(5, device.battery - Math.random() * 0.05);
        device.batteryLevel = device.battery > 60 ? 'high' : device.battery > 20 ? 'mid' : 'low';
        device.signal = Math.max(20, Math.min(100, device.signal + (Math.random() - 0.5) * 5));
        m.battery = Math.round(device.battery);
        m.signal = Math.round(device.signal);
        updateDeviceStatus(device.id, device);
      }
    });

    // Update device list battery displays (throttle)
    if (Math.random() < 0.3) {
      renderDeviceList();
    }

    // Update member list data
    if (Math.random() < 0.2) {
      renderMemberList();
      if (isListView) renderListView();
    }

    // Update stats
    updateStats();
  }, 2000);

  // Randomly trigger alerts for demo (every 15-45 seconds)
  scheduleRandomAlert();
}

function scheduleRandomAlert() {
  const delay = 15000 + Math.random() * 30000;
  setTimeout(() => {
    const typeIndex = Math.floor(Math.random() * 3); // 0=lagging, 1=fall, 2=water
    triggerAlert(typeIndex);
    scheduleRandomAlert();
  }, delay);
}

function updateStats() {
  document.getElementById('deviceCount').textContent = appData.devices.filter(d => d.status === 'connected').length;
  document.getElementById('onlineCount').textContent = appData.members.filter(m => m.online).length;
  document.getElementById('offlineCount').textContent = appData.members.filter(m => !m.online).length;
}

// --- Helpers ---
function formatTime(ts) {
  const d = new Date(ts);
  return d.toLocaleTimeString('zh-CN', { hour12: false }) +
    '.' + String(d.getMilliseconds()).padStart(3, '0').slice(0, 2);
}

function getStatusTextColor(status) {
  switch (status) {
    case 'normal': return 'var(--color-ok)';
    case 'lagging': return 'var(--color-warn)';
    case 'danger': return 'var(--color-danger)';
    case 'offline': return 'var(--color-offline)';
    default: return 'var(--color-text-primary)';
  }
}

// --- Export for console debugging ---
window.__app = {
  data: appData,
  alerts: alertRecords,
  triggerAlert,
  focusMember,
  setView,
  dismissAllAlerts,
};
