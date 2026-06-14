const api = require('../../utils/api')
const app = getApp()

Page({
  data: {
    nightMode: false,
    viewMode: 'list',
    members: [],
    hasTeam: false,
    tracking: false,
    trackTime: '00:00',
    statusBarHeight: 44,
    navHeight: 88,
    capsuleRightRpx: 180,
    userLatitude: 39.9042,
    userLongitude: 116.4074,
    locationReady: false,
    memberAddresses: {}
  },

  _syncTimer: null,

  onLoad() {
    this.setData({
      statusBarHeight: app.globalData.statusBarHeight || 44,
      capsuleRightRpx: app.globalData.capsuleRightRpx || 180,
      navHeight: app.globalData.navHeight || 88
    })
  },

  async onShow() {
    this.setData({ nightMode: app.globalData.nightMode })
    await this.loadMembers()
    this.getCurrentLocation()
    // 注册位置回调，让 app 位置更新时刷新本页队员距离
    app._onTeamLocationChange = (res) => {
      this.setData({
        userLatitude: res.latitude,
        userLongitude: res.longitude,
        locationReady: true
      })
      this._updateMemberDistances()
    }
    // 同步全局录制状态到本页 data
    this._syncTrackingState()
    this._syncTimer = setInterval(() => this._syncTrackingState(), 1000)
  },

  _syncTrackingState() {
    this.setData({
      tracking: !!app.globalData.tracking,
      trackTime: app.globalData.trackTime || '00:00'
    })
  },

  getCurrentLocation() {
    wx.getLocation({
      type: 'gcj02',
      success: (res) => {
        this.setData({
          userLatitude: res.latitude,
          userLongitude: res.longitude,
          locationReady: true
        })
        api.reportLocation({
          latitude: res.latitude,
          longitude: res.longitude,
          altitude: res.altitude || 0,
          speed: res.speed || 0,
          accuracy: res.accuracy || 0
        }).catch(() => {})
        this._updateMemberDistances()
      },
      fail: () => {
        wx.showModal({
          title: '需要位置权限',
          content: '请在设置中开启位置权限以使用定位功能',
          confirmText: '去设置',
          success: (r) => { if (r.confirm) wx.openSetting() }
        })
      }
    })
  },

  async loadMembers() {
    await app.loadTeamInfo()
    await app.loadTeamMembers()
    const members = app.globalData.teamMembers || []
    const myId = app.globalData.userInfo ? app.globalData.userInfo.id : 0

    const processedMembers = members.map(m => {
      const isSelf = m.id === myId
      const distance = (!isSelf && m.latitude && m.longitude && this.data.locationReady)
        ? this._calcDistance(this.data.userLatitude, this.data.userLongitude, m.latitude, m.longitude)
        : null
      return {
        ...m,
        isSelf,
        distance: distance ? this._formatDistance(distance) : (isSelf ? '我' : '--')
      }
    })

    this.setData({
      members: processedMembers,
      hasTeam: processedMembers.length > 0 || !!app.globalData.teamInfo
    })
    this._loadMemberAddresses(processedMembers)
  },

  _calcDistance(lat1, lon1, lat2, lon2) {
    const R = 6371000
    const dLat = (lat2 - lat1) * Math.PI / 180
    const dLon = (lon2 - lon1) * Math.PI / 180
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2)
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    return R * c
  },

  _formatDistance(meters) {
    if (meters < 1000) return Math.round(meters) + 'm'
    return (meters / 1000).toFixed(1) + 'km'
  },

  _updateMemberDistances() {
    if (!this.data.locationReady) return
    const members = this.data.members.map(m => {
      if (m.isSelf) return { ...m, distance: '我' }
      if (!m.latitude || !m.longitude) return { ...m, distance: '--' }
      const dist = this._calcDistance(this.data.userLatitude, this.data.userLongitude, m.latitude, m.longitude)
      return { ...m, distance: this._formatDistance(dist) }
    })
    this.setData({ members })
  },

  async _loadMemberAddresses(members) {
    const addresses = { ...this.data.memberAddresses }
    for (const m of members) {
      if (!m.latitude || !m.longitude || addresses[m.id]) continue
      try {
        const res = await api.reverseGeocode(m.latitude, m.longitude)
        if (res && res.addressComponent) {
          const { province, city, district, township } = res.addressComponent
          addresses[m.id] = [district, township].filter(Boolean).join('') || province + city
        }
      } catch (e) { /* ignore */ }
    }
    this.setData({ memberAddresses: addresses })
  },

  toggleView() {
    this.setData({ viewMode: this.data.viewMode === 'list' ? 'map' : 'list' })
  },

  async toggleTracking() {
    if (app.globalData.tracking) {
      app.stopGlobalTracking()
    } else {
      try {
        const loc = await new Promise((resolve, reject) => {
          wx.getLocation({ type: 'gcj02', success: resolve, fail: reject })
        })
        const res = await api.startTrack('')
        if (res.code !== 0) {
          wx.showToast({ title: res.msg || '开始记录失败', icon: 'none' })
          return
        }
        this.setData({
          userLatitude: loc.latitude,
          userLongitude: loc.longitude
        })
        app.startGlobalTracking(res.data.trackId)
        wx.showToast({ title: '轨迹记录已开启', icon: 'none' })
      } catch (e) {
        wx.showToast({ title: '获取位置失败', icon: 'none' })
      }
    }
  },

  onHide() {
    // 页面隐藏时清除位置回调，避免无谓调用
    app._onTeamLocationChange = null
    if (this._syncTimer) {
      clearInterval(this._syncTimer)
      this._syncTimer = null
    }
  },

  onUnload() {
    app._onTeamLocationChange = null
    if (this._syncTimer) {
      clearInterval(this._syncTimer)
      this._syncTimer = null
    }
  },

  onMemberTap(e) {
    const member = this.data.members[e.currentTarget.dataset.index]
    if (!member) return
    wx.showModal({
      title: member.nick_name || '队员',
      content: `海拔: ${member.altitude || '未知'}m`,
      confirmText: '发起求助',
      success: async (r) => {
        if (r.confirm) {
          await app.addAlert({ type: 'help', title: '求助', detail: `已向 ${member.nick_name || '队友'} 发送求助`, severity: 'high' })
          wx.showToast({ title: '求助已发送', icon: 'none' })
        }
      }
    })
  },

  navigateTo(e) { wx.navigateTo({ url: e.currentTarget.dataset.url }) },

  goToAddFriend() {
    wx.navigateTo({ url: '/pages/friends/friends' })
  },

  onSOS() {
    wx.showModal({
      title: 'SOS 紧急求助',
      content: '确定发送紧急求助？将获取您的当前位置并通知队伍所有成员和紧急联系人。',
      confirmText: '发送求助',
      confirmColor: '#E53935',
      success: (r) => {
        if (r.confirm) {
          wx.getLocation({
            type: 'gcj02',
            success: (res) => {
              app.sendEmergencyAlert({
                latitude: res.latitude,
                longitude: res.longitude,
                altitude: res.altitude || 0
              })
            },
            fail: () => {
              app.sendEmergencyAlert(null)
            }
          })
        }
      }
    })
  },

  requestLocation() {
    this.getCurrentLocation()
    if (this.data.locationReady) {
      wx.showToast({ title: '位置已更新', icon: 'none' })
    }
  }
})
