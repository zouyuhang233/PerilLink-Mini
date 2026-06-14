import { api } from './api.js'
import { SSEClient } from './sse-client.js'
import { POLL_INTERVAL } from './config.js'
import {
  initScene, createMemberModel, createDeviceModel, createCampMarker,
  updateMemberPosition, updateMemberStatus, updateDeviceStatus,
  drawTrail, clearTrails, setView, focusMember, zoomIn, zoomOut, removeModel,
  drawAlertMarker, removeAlertMarker
} from './amap-scene.js'
import {
  updateTopStats, renderTeamSelector, renderTeamInfo, renderMemberList, updateMemberCount,
  renderAlertList, updateAlertCount, renderDeviceList,
  renderDataOverview, renderTrackList, renderModal, closeModal
} from './panel.js'

let sse = null
let pollTimer = null
let currentTheme = localStorage.getItem('theme') || 'dark'
let appData = {
  teams: [],
  selectedTeamId: 'all',
  members: [],
  users: [],
  alerts: [],
  devices: [],
  stats: null,
  tracks: [],
  envData: []
}

// 获取当前筛选后的成员列表
function getFilteredMembers() {
  if (appData.selectedTeamId === 'all') return appData.members
  return appData.members.filter(m => String(m.teamId) === String(appData.selectedTeamId))
}

// 状态判定
function determineStatus(member) {
  if (!member.updated_at) return 'offline'
  const age = Date.now() - new Date(member.updated_at).getTime()
  if (age > 300000) return 'offline'
  if (member.battery != null && member.battery < 20) return 'lagging'
  const danger = appData.alerts.find(a =>
    a.user_id === member.id && a.status === 'active' &&
    ['fall', 'slip', 'help'].includes(a.type)
  )
  if (danger) return 'danger'
  return 'normal'
}

// 转换后端数据为大屏成员格式
function transformLocation(row) {
  return {
    id: row.id,
    name: row.nick_name || row.username,
    role: row.team_role || 'member',
    status: determineStatus(row),
    online: row.updated_at && (Date.now() - new Date(row.updated_at).getTime()) < 300000,
    position: { lat: parseFloat(row.latitude), lng: parseFloat(row.longitude), alt: parseFloat(row.altitude) || 0 },
    speed: parseFloat(row.speed) || 0,
    battery: row.battery,
    teamName: row.team_name,
    teamId: row.team_id,
    lastUpdate: row.updated_at,
    deviceId: row.device_id,
    connectionType: row.connection_type || 'none',
    deviceOnline: !!row.device_online
  }
}

// 初始化
async function init() {
  // 初始化主题
  document.documentElement.dataset.theme = currentTheme
  updateThemeButton()

  const container = document.getElementById('scene-container')
  initScene(container, currentTheme)

  await loadAllData()
  syncModels()

  // 连接 SSE
  sse = new SSEClient()
  sse.on('connect', () => updateNetworkStatus(true))
  sse.on('disconnect', () => {
    updateNetworkStatus(false)
  })
  sse.on('location', handleLocationUpdate)
  sse.on('alert', handleAlertUpdate)
  sse.on('device', handleDeviceUpdate)
  sse.on('track', handleTrackUpdate)
  sse.on('env', handleEnvUpdate)
  sse.connect()

  // 启动持续轮询，确保成员状态实时刷新
  startPolling()

  // 时钟
  updateClock()
  setInterval(updateClock, 1000)

  // 模型点击
  window.addEventListener('model-click', (e) => {
    const detail = e.detail
    if (detail.type === 'member') focusMember(detail.memberId)
  })

  // 工具栏按钮
  document.getElementById('btn-overview')?.addEventListener('click', () => setView('overview'))
  document.getElementById('btn-top')?.addEventListener('click', () => setView('top'))
  document.getElementById('btn-zoom-in')?.addEventListener('click', zoomIn)
  document.getElementById('btn-zoom-out')?.addEventListener('click', zoomOut)
  document.getElementById('btn-fullscreen')?.addEventListener('click', toggleFullscreen)
  document.getElementById('btn-theme')?.addEventListener('click', toggleTheme)

  // 弹窗关闭
  setupModalClose()
}

async function loadAllData() {
  const [stats, teams, locations, alerts, devices, tracks, envData, users] = await Promise.all([
    api.fetchStats(),
    api.fetchAllTeams(),
    api.fetchAllLocations(),
    api.fetchAllAlerts(),
    api.fetchAllDevices(),
    api.fetchTrackList(),
    api.fetchEnvData(),
    api.fetchAllUsers()
  ])

  appData.stats = stats
  appData.teams = teams || []
  appData.members = (locations || []).map(transformLocation)
  appData.users = users || []
  appData.alerts = alerts?.list || []
  appData.devices = devices || []
  appData.tracks = tracks?.list || []
  appData.envData = envData || []

  appData.members.forEach(m => { m.status = determineStatus(m) })

  renderAll()
}

function renderAll() {
  const filtered = getFilteredMembers()

  // 顶栏统计（用全量成员）
  updateTopStats(appData.members, appData.alerts)

  // 左侧面板
  renderTeamSelector(document.getElementById('team-selector'), appData.teams, appData.selectedTeamId, handleTeamSelect)
  renderTeamInfo(document.getElementById('team-info'), filtered, appData.stats, appData.teams, appData.selectedTeamId)
  renderMemberList(document.getElementById('member-list'), filtered)
  updateMemberCount(filtered)

  // 右侧面板
  renderAlertList(document.getElementById('alert-list'), appData.alerts, handleResolveAlert)
  updateAlertCount(appData.alerts)
  renderDeviceList(document.getElementById('device-list'), appData.devices)
  renderDataOverview(document.getElementById('data-overview'), appData.stats, appData.members, handleOverviewClick)

  // 底栏
  renderTrackList(document.getElementById('track-list'), appData.tracks, handleTrackSelect)
}

function handleTeamSelect(teamId) {
  appData.selectedTeamId = teamId
  renderAll()
}

function handleOverviewClick(type) {
  renderModal(type, appData)
}

function setupModalClose() {
  document.getElementById('modal-close')?.addEventListener('click', closeModal)
  document.getElementById('modal-overlay')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-overlay') closeModal()
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal()
  })
}

function syncModels() {
  for (const member of appData.members) {
    if (!member.online || !member.position) continue
    createMemberModel(member)
    updateMemberPosition(member.id, member.position)
    updateMemberStatus(member.id, member.status)
  }

  for (const device of appData.devices) {
    if (!device.device_id) continue
    createDeviceModel(device)
    updateDeviceStatus(device.device_id, device.battery)
  }

  for (const alert of appData.alerts) {
    if (alert.status === 'active' && alert.latitude && alert.longitude) {
      drawAlertMarker(alert)
    }
  }
}

// SSE 事件处理
function handleLocationUpdate(data) {
  let member = appData.members.find(m => m.id === data.userId)
  if (member) {
    member.position = { lat: data.latitude, lng: data.longitude, alt: data.altitude || 0 }
    member.speed = data.speed
    member.lastUpdate = new Date().toISOString()
    member.online = true
    member.status = determineStatus(member)
    updateMemberPosition(member.id, member.position)
    updateMemberStatus(member.id, member.status)
    renderAll()
  }
  if (!member) {
    api.fetchAllLocations().then(locs => {
      if (locs) {
        appData.members = locs.map(transformLocation)
        syncModels()
        renderAll()
      }
    })
  }
}

function handleAlertUpdate(data) {
  if (data.status === 'resolved') {
    const idx = appData.alerts.findIndex(a => a.alert_id === data.alertId)
    if (idx >= 0) {
      appData.alerts[idx].status = 'resolved'
      appData.alerts[idx].resolved_at = new Date().toISOString()
    }
    removeAlertMarker(data.alertId)
  } else {
    appData.alerts.unshift(data)
    drawAlertMarker(data)
    flashAlert()
  }
  appData.members.forEach(m => { m.status = determineStatus(m) })
  renderAll()
}

function handleDeviceUpdate(data) {
  const device = appData.devices.find(d => d.device_id === data.deviceId)
  if (device) {
    if (data.battery != null) device.battery = data.battery
    if (data.connectionType) device.connection_type = data.connectionType
    if (data.isOnline != null) device.is_online = data.isOnline ? 1 : 0
    updateDeviceStatus(data.deviceId, data.battery)
  }
  // 更新成员的设备状态
  const member = appData.members.find(m => m.deviceId === data.deviceId)
  if (member) {
    if (data.connectionType) member.connectionType = data.connectionType
    if (data.isOnline != null) member.deviceOnline = !!data.isOnline
  }
  renderDeviceList(document.getElementById('device-list'), appData.devices)
  renderMemberList(document.getElementById('member-list'), appData.members)
}

function handleTrackUpdate(data) {
  api.fetchTrackList().then(tracks => {
    if (tracks) {
      appData.tracks = tracks.list || []
      renderTrackList(document.getElementById('track-list'), appData.tracks, handleTrackSelect)
    }
  })
}

function handleEnvUpdate(data) {
  appData.envData.unshift(data)
}

async function handleResolveAlert(alertId) {
  await api.resolveAlert(alertId)
  const idx = appData.alerts.findIndex(a => a.alert_id === alertId)
  if (idx >= 0) {
    appData.alerts[idx].status = 'resolved'
    appData.alerts[idx].resolved_at = new Date().toISOString()
  }
  appData.members.forEach(m => { m.status = determineStatus(m) })
  renderAll()
}

async function handleTrackSelect(trackId) {
  const detail = await api.fetchTrackPoints(trackId)
  if (!detail || !detail.points) {
    showToast('轨迹数据加载失败')
    return
  }

  clearTrails()
  const points = detail.points.map(p => ({
    lat: parseFloat(p.latitude),
    lng: parseFloat(p.longitude),
    alt: parseFloat(p.altitude) || 0
  }))
  if (points.length < 2) {
    showToast('轨迹数据点不足，无法绘制')
    return
  }
  drawTrail(trackId, points)
  showToast(`已加载轨迹：${detail.name || trackId}`)
}

function showToast(msg) {
  let toast = document.getElementById('app-toast')
  if (!toast) {
    toast = document.createElement('div')
    toast.id = 'app-toast'
    document.getElementById('dashboard').appendChild(toast)
  }
  toast.textContent = msg
  toast.classList.add('show')
  setTimeout(() => toast.classList.remove('show'), 2500)
}

function flashAlert() {
  const el = document.getElementById('alert-flash')
  if (!el) return
  el.classList.add('active')
  setTimeout(() => el.classList.remove('active'), 2000)
}

// 持续轮询：无论 SSE 是否连接，定期刷新数据确保成员状态实时更新
function startPolling() {
  if (pollTimer) return
  pollTimer = setInterval(async () => {
    const [stats, teams, locations, alerts, devices, tracks, users] = await Promise.all([
      api.fetchStats(),
      api.fetchAllTeams(),
      api.fetchAllLocations(),
      api.fetchAllAlerts(),
      api.fetchAllDevices(),
      api.fetchTrackList(),
      api.fetchAllUsers()
    ])
    if (stats) appData.stats = stats
    if (teams) appData.teams = teams
    if (locations) {
      appData.members = locations.map(transformLocation)
      syncModels()
    }
    if (users) appData.users = users
    if (alerts) appData.alerts = alerts.list || []
    if (devices) appData.devices = devices
    if (tracks) appData.tracks = tracks.list || []
    renderAll()
  }, POLL_INTERVAL)
}

function updateNetworkStatus(online) {
  const el = document.getElementById('network-status')
  if (!el) return
  el.className = 'network-status ' + (online ? 'online' : 'offline')
  el.textContent = online ? 'SSE 已连接' : '轮询模式'
}

function updateClock() {
  const el = document.getElementById('clock')
  if (!el) return
  el.textContent = new Date().toLocaleString('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  })
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen()
  } else {
    document.exitFullscreen()
  }
}

function toggleTheme() {
  currentTheme = currentTheme === 'dark' ? 'light' : 'dark'
  document.documentElement.dataset.theme = currentTheme
  localStorage.setItem('theme', currentTheme)
  updateThemeButton()
  // 切换地图样式
  import('./amap-scene.js').then(m => m.setMapTheme(currentTheme))
}

function updateThemeButton() {
  const btn = document.getElementById('btn-theme')
  if (btn) btn.textContent = currentTheme === 'dark' ? '☀' : '🌙'
}

export function getCurrentTheme() {
  return currentTheme
}

// 启动
document.addEventListener('DOMContentLoaded', init)
