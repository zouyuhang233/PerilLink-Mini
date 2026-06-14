// 数据面板渲染
import { icon } from './icons.js'

const ALERT_TYPES = {
  fall: { label: '跌倒', icon: 'alertTriangle', color: '#ff3333' },
  slip: { label: '滑坠', icon: 'mountain', color: '#ff6b35' },
  drown: { label: '溺水', icon: 'route', color: '#2196f3' },
  stray: { label: '迷路', icon: 'map', color: '#ff9800' },
  help: { label: '求助', icon: 'bell', color: '#e53935' },
  env: { label: '环境', icon: 'radio', color: '#9c27b0' }
}

const SEVERITY_COLORS = {
  low: '#4caf50',
  medium: '#ff9800',
  high: '#ff6b35',
  critical: '#e53935'
}

function formatTime(ts) {
  if (!ts) return '--'
  const d = new Date(ts)
  return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function formatDate(ts) {
  if (!ts) return '--'
  const d = new Date(ts)
  return d.toLocaleDateString('zh-CN') + ' ' + d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
}

function formatDistance(meters) {
  if (!meters) return '0m'
  if (meters < 1000) return Math.round(meters) + 'm'
  return (meters / 1000).toFixed(2) + 'km'
}

function formatDuration(startTime, endTime) {
  if (!startTime || !endTime) return '--'
  const diff = Math.round((new Date(endTime) - new Date(startTime)) / 1000)
  if (diff < 60) return diff + '秒'
  if (diff < 3600) return Math.floor(diff / 60) + '分' + (diff % 60) + '秒'
  return Math.floor(diff / 3600) + '时' + Math.floor((diff % 3600) / 60) + '分'
}

function batteryColor(level) {
  if (level > 60) return '#00ff88'
  if (level > 20) return '#ff9800'
  return '#ff3333'
}

// 更新顶栏统计
export function updateTopStats(members, alerts) {
  const onlineCount = members ? members.filter(m => m.online).length : 0
  const totalCount = members ? members.length : 0
  const activeAlerts = alerts ? alerts.filter(a => a.status !== 'resolved').length : 0

  const onlineEl = document.getElementById('stat-online')
  const alertEl = document.getElementById('stat-alerts')
  if (onlineEl) onlineEl.textContent = `${onlineCount}/${totalCount}`
  if (alertEl) alertEl.textContent = activeAlerts
}

// 渲染队伍切换器
export function renderTeamSelector(container, teams, selectedId, onSelect) {
  if (!container) return

  let html = `<div class="team-pill ${selectedId === 'all' ? 'active' : ''}" data-team-id="all">${icon('grid', '14px')} 全部</div>`
  if (teams) {
    for (const t of teams) {
      html += `<div class="team-pill ${String(t.id) === String(selectedId) ? 'active' : ''}" data-team-id="${t.id}">${t.name || '未命名'}</div>`
    }
  }
  container.innerHTML = html

  container.querySelectorAll('.team-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      if (onSelect) onSelect(pill.dataset.teamId)
    })
  })
}

// 渲染队伍信息（真实数据库数据）
export function renderTeamInfo(container, members, stats, teams, selectedId) {
  if (!container) return

  if (selectedId === 'all') {
    const totalMembers = teams ? teams.reduce((s, t) => s + (t.member_count || 0), 0) : 0
    const totalOnline = teams ? teams.reduce((s, t) => s + (t.online_count || 0), 0) : 0
    const rows = [
      { label: '队伍数量', value: `${stats?.totalTeams || teams?.length || 0} 支`, icon: 'grid' },
      { label: '队员总数', value: `${totalMembers} 人`, icon: 'users' },
      { label: '在线人数', value: `${totalOnline} 人`, icon: 'wifi' },
      { label: '系统状态', value: totalOnline > 0 ? '活动中' : '空闲', icon: 'radio' }
    ]
    container.innerHTML = rows.map(r => `
      <div class="team-info-row">
        <span class="team-info-label">${icon(r.icon, '14px')} ${r.label}</span>
        <span class="team-info-value">${r.value}</span>
      </div>
    `).join('')
    return
  }

  const team = teams ? teams.find(t => String(t.id) === String(selectedId)) : null
  if (!team) {
    container.innerHTML = '<div class="empty-hint">队伍信息加载失败</div>'
    return
  }

  const onlineCount = members ? members.filter(m => m.online).length : 0
  const rows = [
    { label: '队伍名称', value: team.name || '--', icon: 'team' },
    { label: '队伍描述', value: team.description || '暂无描述', icon: 'map' },
    { label: '邀请码', value: team.team_code || '--', icon: 'swap' },
    { label: '队员数', value: `${team.member_count || 0} / ${team.max_members || 20}`, icon: 'users' },
    { label: '在线人数', value: `${onlineCount} 人`, icon: 'wifi' },
    { label: '创建者', value: team.creator_name || '--', icon: 'user' }
  ]

  container.innerHTML = rows.map(r => `
    <div class="team-info-row">
      <span class="team-info-label">${icon(r.icon, '14px')} ${r.label}</span>
      <span class="team-info-value">${r.value}</span>
    </div>
  `).join('')
}

// 设备连接类型标签
function connectionTag(type, isOnline) {
  if (!type || type === 'none' || !isOnline) return '<span class="conn-tag conn-none">无设备</span>'
  if (type === 'bluetooth') return '<span class="conn-tag conn-bt">蓝牙</span>'
  if (type === 'wifi') return '<span class="conn-tag conn-wifi">WiFi</span>'
  return '<span class="conn-tag conn-none">离线</span>'
}

// 渲染成员列表
export function renderMemberList(container, members) {
  if (!members || members.length === 0) {
    container.innerHTML = '<div class="empty-hint">暂无在线成员</div>'
    return
  }

  const sorted = [...members].sort((a, b) => {
    const order = { danger: 0, lagging: 1, normal: 2, offline: 3 }
    return (order[a.status] || 2) - (order[b.status] || 2)
  })

  container.innerHTML = sorted.map(m => {
    const statusClass = m.status || 'offline'
    const statusLabel = { danger: '危险', lagging: '滞后', normal: '正常', offline: '离线' }
    return `
      <div class="member-item ${statusClass}" data-member-id="${m.id}">
        <div class="member-avatar">${(m.name || '?')[0]}</div>
        <div class="member-info">
          <div class="member-name">${m.name || '未知'}</div>
          <div class="member-detail">${m.teamName || '未分队'} · ${m.role === 'leader' ? '队长' : '队员'}</div>
        </div>
        <div class="member-status">
          ${connectionTag(m.connectionType, m.deviceOnline)}
          <span class="status-dot ${statusClass}"></span>
          <span class="status-text">${statusLabel[statusClass] || '未知'}</span>
        </div>
      </div>
    `
  }).join('')
}

// 渲染成员数量
export function updateMemberCount(members) {
  const el = document.getElementById('member-count')
  if (el) {
    const count = members ? members.length : 0
    el.textContent = `${count}人`
  }
}

// 渲染预警列表
export function renderAlertList(container, alerts, onResolve) {
  if (!alerts || alerts.length === 0) {
    container.innerHTML = `<div class="empty-state-check">${icon('check', '16px', '#00ff88')} 暂无预警记录</div>`
    return
  }

  const active = alerts.filter(a => a.status !== 'resolved')
  if (active.length === 0) {
    container.innerHTML = `<div class="empty-state-check">${icon('check', '16px', '#00ff88')} 暂无活跃预警</div>`
    return
  }

  container.innerHTML = active.map(a => {
    const typeInfo = ALERT_TYPES[a.type] || { label: a.type, icon: 'alertTriangle', color: '#999' }
    const sevColor = SEVERITY_COLORS[a.severity] || '#ff9800'
    return `
      <div class="alert-item" data-alert-id="${a.alert_id}">
        <div class="alert-icon-badge" style="background: ${typeInfo.color}">${icon(typeInfo.icon, '16px', '#fff')}</div>
        <div class="alert-info">
          <div class="alert-title">${a.title}</div>
          <div class="alert-meta">
            <span style="color: ${sevColor}">${a.severity}</span>
            · ${a.nick_name || a.username || '未知'}
            · ${formatTime(a.created_at)}
          </div>
          ${a.detail ? `<div class="alert-detail">${a.detail}</div>` : ''}
        </div>
        <button class="btn-resolve" data-alert-id="${a.alert_id}">${icon('check', '12px')} 解除</button>
      </div>
    `
  }).join('')

  container.querySelectorAll('.btn-resolve').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation()
      const alertId = btn.dataset.alertId
      if (onResolve) onResolve(alertId)
    })
  })
}

// 渲染预警数量
export function updateAlertCount(alerts) {
  const el = document.getElementById('alert-count')
  if (el) {
    const count = alerts ? alerts.filter(a => a.status !== 'resolved').length : 0
    el.textContent = count
    el.className = 'card-count' + (count > 0 ? ' alert-badge' : '')
  }
}

// 渲染设备列表
export function renderDeviceList(container, devices) {
  if (!devices || devices.length === 0) {
    container.innerHTML = `<div class="empty-hint">${icon('watch', '20px', '#6b7394')} 暂无设备</div>`
    return
  }

  container.innerHTML = devices.map(d => {
    const battery = d.battery || 0
    const bColor = batteryColor(battery)
    const isOnline = d.is_online ? true : (d.last_report && (Date.now() - new Date(d.last_report).getTime()) < 300000)
    const connType = d.connection_type || 'none'
    let connLabel = '无设备'
    let connClass = 'conn-none'
    if (isOnline && connType === 'bluetooth') { connLabel = '蓝牙'; connClass = 'conn-bt' }
    else if (isOnline && connType === 'wifi') { connLabel = 'WiFi'; connClass = 'conn-wifi' }
    else if (!isOnline && d.last_report) { connLabel = '离线'; connClass = 'conn-offline' }
    return `
      <div class="device-item ${isOnline ? 'online' : 'offline'}">
        <div class="device-icon">${icon('watch', '18px')}</div>
        <div class="device-info">
          <div class="device-name">${d.name || d.device_id}</div>
          <div class="device-owner">${d.nick_name || d.username || '未绑定'}</div>
        </div>
        <div class="device-status-area">
          <span class="conn-tag ${connClass}">${connLabel}</span>
          <div class="device-battery">
            <div class="battery-bar">
              <div class="battery-fill" style="width: ${battery}%; background: ${bColor}"></div>
            </div>
            <span class="battery-text">${battery}%</span>
          </div>
        </div>
      </div>
    `
  }).join('')
}

// 渲染数据概览（真实 API 数据）
export function renderDataOverview(container, stats, members, onOverviewClick) {
  if (!container) return
  const onlineCount = members ? members.filter(m => m.online).length : 0

  const items = [
    { type: 'users', label: '注册用户', value: stats?.totalUsers || 0, iconName: 'user', color: null },
    { type: 'online', label: '在线人数', value: onlineCount, iconName: 'wifi', color: '#00ff88' },
    { type: 'teams', label: '队伍总数', value: stats?.totalTeams || 0, iconName: 'grid', color: null },
    { type: 'devices', label: '设备总数', value: stats?.totalDevices || 0, iconName: 'radio', color: null },
    { type: 'alerts', label: '活跃预警', value: stats?.activeAlerts || 0, iconName: 'alertTriangle', color: '#ff3333' },
    { type: 'tracks', label: '活跃轨迹', value: stats?.activeTracks || 0, iconName: 'navigation', color: '#9c27b0' }
  ]

  container.innerHTML = `<div class="overview-grid">${items.map(item => `
    <div class="overview-item" data-type="${item.type}">
      <div class="overview-icon">${icon(item.iconName, '20px', item.color || '#00d4ff')}</div>
      <div class="overview-value" ${item.color ? `style="color:${item.color}"` : ''}>${item.value}</div>
      <div class="overview-label">${item.label}</div>
    </div>
  `).join('')}</div>`

  if (onOverviewClick) {
    container.querySelectorAll('.overview-item').forEach(el => {
      el.addEventListener('click', () => onOverviewClick(el.dataset.type))
    })
  }
}

// 弹窗标题配置
const MODAL_CONFIG = {
  users:   { title: '注册用户列表', iconName: 'user' },
  online:  { title: '在线成员', iconName: 'wifi' },
  teams:   { title: '队伍列表', iconName: 'grid' },
  devices: { title: '设备列表', iconName: 'radio' },
  alerts:  { title: '预警列表', iconName: 'alertTriangle' },
  tracks:  { title: '轨迹列表', iconName: 'navigation' }
}

// 渲染弹窗内容
export function renderModal(type, data) {
  const cfg = MODAL_CONFIG[type]
  if (!cfg) return

  const overlay = document.getElementById('modal-overlay')
  const titleEl = document.getElementById('modal-title-text')
  const countEl = document.getElementById('modal-count')
  const bodyEl = document.getElementById('modal-body')
  const iconEl = document.getElementById('modal-icon')
  if (!overlay || !bodyEl) return

  titleEl.textContent = cfg.title
  iconEl.innerHTML = icon(cfg.iconName, '16px')

  let html = ''
  let count = 0

  switch (type) {
    case 'users': {
      const list = data.users || []
      count = list.length
      if (!count) { html = '<div class="modal-empty">暂无注册用户</div>'; break }
      html = list.map(u => {
        const isOnline = u.is_active && u.last_location && (Date.now() - new Date(u.last_location).getTime()) < 300000
        const badge = isOnline ? '<span class="item-badge badge-online">在线</span>' : '<span class="item-badge badge-offline">离线</span>'
        return `<div class="modal-list-item">
          <div class="item-avatar" style="background:var(--accent-dim);color:var(--accent)">${(u.nick_name || u.username || '?')[0]}</div>
          <div class="item-info">
            <div class="item-name">${u.nick_name || u.username || '未知'}</div>
            <div class="item-sub">${u.team_name ? u.team_name + ' · ' : ''}${u.team_role === 'leader' ? '队长' : u.team_role === 'member' ? '队员' : '未分队'}</div>
          </div>
          ${badge}
        </div>`
      }).join('')
      break
    }
    case 'online': {
      const list = (data.members || []).filter(m => m.online)
      count = list.length
      if (!count) { html = '<div class="modal-empty">暂无在线成员</div>'; break }
      html = list.map(m => {
        const statusColors = { danger: 'var(--danger)', lagging: 'var(--warning)', normal: 'var(--success)' }
        const statusLabels = { danger: '危险', lagging: '滞后', normal: '正常' }
        const sc = statusColors[m.status] || 'var(--text-dim)'
        return `<div class="modal-list-item">
          <div class="item-avatar" style="background:${sc}20;color:${sc}">${(m.name || '?')[0]}</div>
          <div class="item-info">
            <div class="item-name">${m.name || '未知'}</div>
            <div class="item-sub">${m.teamName || '未分队'} · ${m.role === 'leader' ? '队长' : '队员'}${m.battery != null ? ' · ' + m.battery + '%' : ''}</div>
          </div>
          <span class="item-badge" style="background:${sc}18;color:${sc}">${statusLabels[m.status] || '在线'}</span>
        </div>`
      }).join('')
      break
    }
    case 'teams': {
      const list = data.teams || []
      count = list.length
      if (!count) { html = '<div class="modal-empty">暂无队伍</div>'; break }
      html = list.map(t => `<div class="modal-list-item">
        <div class="item-avatar" style="background:var(--accent-dim);color:var(--accent)">${(t.name || '?')[0]}</div>
        <div class="item-info">
          <div class="item-name">${t.name || '未命名'}</div>
          <div class="item-sub">邀请码: ${t.team_code || '--'} · 创建者: ${t.creator_name || '--'}</div>
        </div>
        <span class="item-badge badge-online">${t.online_count || 0} 在线 / ${t.member_count || 0} 人</span>
      </div>`).join('')
      break
    }
    case 'devices': {
      const list = data.devices || []
      count = list.length
      if (!count) { html = '<div class="modal-empty">暂无设备</div>'; break }
      html = list.map(d => {
        const isOnline = d.last_report && (Date.now() - new Date(d.last_report).getTime()) < 300000
        const battery = d.battery || 0
        const bColor = battery > 60 ? 'var(--success)' : battery > 20 ? 'var(--warning)' : 'var(--danger)'
        return `<div class="modal-list-item">
          <div class="item-avatar" style="background:var(--accent-dim);color:var(--accent)">⌚</div>
          <div class="item-info">
            <div class="item-name">${d.name || d.device_id || '未知设备'}</div>
            <div class="item-sub">${d.nick_name || d.username || '未绑定'} · 电量 ${battery}%</div>
          </div>
          <span class="item-badge ${isOnline ? 'badge-online' : 'badge-offline'}">${isOnline ? '在线' : '离线'}</span>
        </div>`
      }).join('')
      break
    }
    case 'alerts': {
      const list = data.alerts || []
      count = list.length
      if (!count) { html = '<div class="modal-empty">暂无预警记录</div>'; break }
      const typeLabels = { fall: '跌倒', slip: '滑坠', drown: '溺水', stray: '迷路', help: '求助', env: '环境' }
      const sevColors = { critical: '#e53935', high: '#ff6b35', medium: '#ff9800', low: '#4caf50' }
      html = list.map(a => {
        const sc = sevColors[a.severity] || '#ff9800'
        return `<div class="modal-list-item">
          <div class="item-avatar" style="background:${sc}20;color:${sc}">⚠</div>
          <div class="item-info">
            <div class="item-name">${a.title || typeLabels[a.type] || a.type}</div>
            <div class="item-sub">${a.nick_name || a.username || '未知'} · ${formatTime(a.created_at)}${a.detail ? ' · ' + a.detail : ''}</div>
          </div>
          <span class="item-badge" style="background:${sc}18;color:${sc}">${a.severity}</span>
        </div>`
      }).join('')
      break
    }
    case 'tracks': {
      const list = data.tracks || []
      count = list.length
      if (!count) { html = '<div class="modal-empty">暂无轨迹记录</div>'; break }
      html = list.map(t => {
        const isRecording = t.status === 'recording'
        const badge = isRecording
          ? '<span class="item-badge badge-recording">录制中</span>'
          : '<span class="item-badge badge-completed">已完成</span>'
        return `<div class="modal-list-item">
          <div class="item-avatar" style="background:rgba(156,39,176,0.12);color:#9c27b0">➤</div>
          <div class="item-info">
            <div class="item-name">${t.name || '轨迹'}</div>
            <div class="item-sub">${t.nick_name || '未知'} · ${formatDistance(t.total_distance)} · ${formatDuration(t.start_time, t.end_time)} · ${t.point_count || 0}点</div>
          </div>
          ${badge}
        </div>`
      }).join('')
      break
    }
  }

  countEl.textContent = count
  bodyEl.innerHTML = html
  overlay.classList.add('active')
}

export function closeModal() {
  const overlay = document.getElementById('modal-overlay')
  if (overlay) overlay.classList.remove('active')
}

// 渲染轨迹列表（底栏横向滚动，按用户分组）
export function renderTrackList(container, tracks, onSelect) {
  if (!tracks || tracks.length === 0) {
    container.innerHTML = `<div class="empty-hint-inline">${icon('map', '16px', '#6b7394')} 暂无轨迹记录</div>`
    return
  }

  // 按 user_id 分组
  const groups = {}
  for (const t of tracks) {
    const uid = t.user_id || 'unknown'
    if (!groups[uid]) groups[uid] = { name: t.nick_name || t.username || '未知', tracks: [] }
    groups[uid].tracks.push(t)
  }

  let html = ''
  for (const [uid, group] of Object.entries(groups)) {
    html += `<div class="track-group">
      <div class="track-group-header">
        <div class="track-group-avatar">${(group.name)[0]}</div>
        <span class="track-group-name">${group.name}</span>
        <span class="track-group-count">${group.tracks.length}条</span>
      </div>
      <div class="track-group-items">`

    for (const t of group.tracks) {
      const dist = formatDistance(t.total_distance)
      const dur = formatDuration(t.start_time, t.end_time)
      const status = t.status === 'recording' ? '<span class="track-recording">录制中</span>' : ''
      html += `<div class="track-pill" data-track-id="${t.track_id}">
        <div class="track-pill-main">
          <span class="track-pill-icon">${icon('navigation', '14px')}</span>
          <span class="track-pill-name">${t.name || '轨迹'}</span>
          ${status}
        </div>
        <div class="track-pill-detail">
          <span>${icon('route', '10px')} ${dist}</span>
          <span>${icon('clock', '10px')} ${dur}</span>
          <span>${icon('dot', '10px')} ${t.point_count || 0}点</span>
        </div>
      </div>`
    }

    html += `</div></div>`
  }

  container.innerHTML = html

  container.querySelectorAll('.track-pill').forEach(item => {
    item.addEventListener('click', () => {
      container.querySelectorAll('.track-pill').forEach(p => p.classList.remove('active'))
      item.classList.add('active')
      if (onSelect) onSelect(item.dataset.trackId)
    })
  })
}
