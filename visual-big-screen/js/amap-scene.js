import { TERRAIN_CENTER_LAT, TERRAIN_CENTER_LNG } from './config.js'

let map = null
const memberMarkers = {}
const deviceMarkers = {}
const trailPolylines = {}
const alertMarkers = {}

const STATUS_COLORS = {
  danger: '#ff3333',
  lagging: '#ff9800',
  normal: '#00d4ff',
  offline: '#555555'
}

function makeMemberHTML(member) {
  const color = STATUS_COLORS[member.status] || STATUS_COLORS.offline
  const battery = member.battery != null ? `<span style="font-size:10px;color:${member.battery > 20 ? '#00ff88' : '#ff3333'}">${member.battery}%</span>` : ''
  return `
    <div class="member-marker" style="cursor:pointer">
      <div class="marker-pulse" style="background:${color};box-shadow:0 0 12px ${color}"></div>
      <div class="marker-dot" style="background:${color}"></div>
      <div class="marker-label">${member.name || '队员'}</div>
      ${battery}
    </div>
  `
}

function makeDeviceHTML(device) {
  return `
    <div class="device-marker" style="cursor:pointer">
      <div class="marker-device-icon">⌚</div>
      <div class="marker-label">${device.name || device.device_id || '设备'}</div>
    </div>
  `
}

function makeAlertHTML(alert) {
  const sevColors = { critical: '#e53935', high: '#ff6b35', medium: '#ff9800', low: '#4caf50' }
  const color = sevColors[alert.severity] || '#ff9800'
  return `
    <div class="alert-marker">
      <div class="marker-alert-icon" style="background:${color}">⚠</div>
      <div class="marker-label" style="color:${color}">${alert.title || '预警'}</div>
    </div>
  `
}

const MAP_STYLES = {
  dark: 'amap://styles/dark',
  light: 'amap://styles/fresh'
}

export function initScene(container, theme = 'dark') {
  map = new AMap.Map(container, {
    center: [TERRAIN_CENTER_LNG, TERRAIN_CENTER_LAT],
    zoom: 12,
    mapStyle: MAP_STYLES[theme] || MAP_STYLES.dark,
    viewMode: '2D',
    resizeEnable: true
  })

  map.addControl(new AMap.Scale())
  map.addControl(new AMap.ToolBar({ position: { bottom: '40px', right: '20px' } }))
}

export function createMemberModel(member) {
  if (!map || !member.position) return
  if (memberMarkers[member.id]) {
    map.remove(memberMarkers[member.id])
  }

  const marker = new AMap.Marker({
    position: new AMap.LngLat(member.position.lng, member.position.lat),
    content: makeMemberHTML(member),
    offset: new AMap.Pixel(-12, -12),
    zIndex: 100
  })

  marker.on('click', () => {
    window.dispatchEvent(new CustomEvent('model-click', {
      detail: { type: 'member', memberId: member.id }
    }))
  })

  map.add(marker)
  memberMarkers[member.id] = marker
  return marker
}

export function createDeviceModel(device) {
  if (!map || !device) return
  if (deviceMarkers[device.device_id]) {
    map.remove(deviceMarkers[device.device_id])
  }

  const lat = device.latitude ? parseFloat(device.latitude) : null
  const lng = device.longitude ? parseFloat(device.longitude) : null
  if (!lat || !lng) return

  const marker = new AMap.Marker({
    position: new AMap.LngLat(lng, lat),
    content: makeDeviceHTML(device),
    offset: new AMap.Pixel(-10, -10),
    zIndex: 90
  })

  map.add(marker)
  deviceMarkers[device.device_id] = marker
  return marker
}

export function createCampMarker(position, name) {
  if (!map || !position) return
  const marker = new AMap.Marker({
    position: new AMap.LngLat(position.lng, position.lat),
    content: `<div class="camp-marker"><div class="marker-camp-icon">⛺</div>${name ? `<div class="marker-label">${name}</div>` : ''}</div>`,
    offset: new AMap.Pixel(-10, -10),
    zIndex: 80
  })
  map.add(marker)
  return marker
}

export function updateMemberPosition(memberId, position) {
  const marker = memberMarkers[memberId]
  if (!marker || !position) return
  marker.setPosition(new AMap.LngLat(position.lng, position.lat))
}

export function updateMemberStatus(memberId, status) {
  const marker = memberMarkers[memberId]
  if (!marker) return
  const member = { name: marker.getContent().match(/marker-label[^>]*>([^<]+)/)?.[1] || '', status }
  marker.setContent(makeMemberHTML(member))
}

export function updateDeviceStatus(deviceId, battery) {
  const marker = deviceMarkers[deviceId]
  if (!marker) return
  const content = marker.getContent()
  const updated = content.replace(/(\d+)%/, `${battery}%`)
  marker.setContent(updated)
}

export function drawTrail(memberId, points, color = '#00d4ff') {
  if (!map || !points || points.length < 2) return
  clearTrail(memberId)

  const path = points.map(p => new AMap.LngLat(p.lng, p.lat))
  const polyline = new AMap.Polyline({
    path,
    strokeColor: color,
    strokeWeight: 4,
    strokeOpacity: 0.8,
    showDir: true,
    lineJoin: 'round'
  })

  map.add(polyline)
  trailPolylines[memberId] = polyline
  map.setFitView([polyline], false, [60, 60, 60, 60])
  return polyline
}

function clearTrail(memberId) {
  if (trailPolylines[memberId]) {
    map.remove(trailPolylines[memberId])
    delete trailPolylines[memberId]
  }
}

export function clearTrails() {
  for (const key in trailPolylines) {
    map.remove(trailPolylines[key])
    delete trailPolylines[key]
  }
}

export function setView(preset) {
  if (!map) return
  switch (preset) {
    case 'overview':
      map.setZoomAndCenter(12, [TERRAIN_CENTER_LNG, TERRAIN_CENTER_LAT])
      break
    case 'top':
      map.setZoom(16)
      break
    case 'camp':
      map.setZoom(18)
      break
  }
}

export function focusMember(memberId) {
  const marker = memberMarkers[memberId]
  if (!marker || !map) return
  const pos = marker.getPosition()
  map.setZoomAndCenter(16, pos)
}

export function zoomIn() { if (map) map.zoomIn() }
export function zoomOut() { if (map) map.zoomOut() }

export function removeModel(id) {
  if (memberMarkers[id]) { map.remove(memberMarkers[id]); delete memberMarkers[id] }
  if (deviceMarkers[id]) { map.remove(deviceMarkers[id]); delete deviceMarkers[id] }
}

export function drawAlertMarker(alert) {
  if (!map || !alert.latitude || !alert.longitude) return
  const id = alert.alert_id || alert.id
  if (alertMarkers[id]) return

  const marker = new AMap.Marker({
    position: new AMap.LngLat(parseFloat(alert.longitude), parseFloat(alert.latitude)),
    content: makeAlertHTML(alert),
    offset: new AMap.Pixel(-12, -12),
    zIndex: 110
  })
  map.add(marker)
  alertMarkers[id] = marker
}

export function removeAlertMarker(alertId) {
  if (alertMarkers[alertId]) {
    map.remove(alertMarkers[alertId])
    delete alertMarkers[alertId]
  }
}

export function getMap() { return map }

export function setMapTheme(theme) {
  if (map) map.setMapStyle(MAP_STYLES[theme] || MAP_STYLES.dark)
}
