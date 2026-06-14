import { API_BASE } from './config.js'

async function request(path, options = {}) {
  try {
    const res = await fetch(API_BASE + path, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    })
    const json = await res.json()
    if (json.code === 0) return json.data
    console.warn('[API]', path, json.msg)
    return null
  } catch (err) {
    console.error('[API]', path, err)
    return null
  }
}

export const api = {
  fetchStats() {
    return request('/dashboard/stats')
  },

  fetchAllUsers() {
    return request('/dashboard/all-users')
  },

  fetchAllTeams() {
    return request('/dashboard/all-teams')
  },

  fetchAllLocations() {
    return request('/dashboard/all-locations')
  },

  fetchAllAlerts(status) {
    const q = status ? `?status=${status}` : ''
    return request('/dashboard/all-alerts' + q)
  },

  fetchAllDevices() {
    return request('/dashboard/all-devices')
  },

  fetchTrackList() {
    return request('/dashboard/track-list')
  },

  fetchTrackPoints(trackId) {
    return request('/dashboard/track-points/' + trackId)
  },

  fetchEnvData() {
    return request('/dashboard/env-data')
  },

  resolveAlert(alertId) {
    return request('/dashboard/resolve-alert', {
      method: 'POST',
      body: JSON.stringify({ alertId })
    })
  }
}
