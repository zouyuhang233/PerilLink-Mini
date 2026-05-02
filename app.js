App({
  globalData: {
    userInfo: null,
    isLoggedIn: false,
    deviceInfo: null,
    deviceConnected: false,
    teamMembers: [],
    alerts: [],
    tracks: [],
    nightMode: false,
    alertVolume: 100,
    teamInfo: null,

    // Device adaptation
    statusBarHeight: 44,
    screenWidth: 375,
    screenHeight: 667,
    bottomSafe: 0,
    isIPhoneX: false
  },

  onLaunch() {
    this.initDeviceInfo()
    this.loadStorage()
  },

  initDeviceInfo() {
    try {
      const sys = wx.getSystemInfoSync()
      this.globalData.statusBarHeight = sys.statusBarHeight || 44
      this.globalData.screenWidth = sys.screenWidth
      this.globalData.screenHeight = sys.screenHeight
      // Safe area
      if (sys.safeArea) {
        this.globalData.bottomSafe = sys.screenHeight - sys.safeArea.bottom
      }
      // Check iPhone X style notch
      this.globalData.isIPhoneX = this.globalData.bottomSafe > 20
    } catch (e) {
      // Defaults
    }
  },

  loadStorage() {
    const userInfo = wx.getStorageSync('userInfo')
    if (userInfo && userInfo.nickName) {
      this.globalData.userInfo = userInfo
      this.globalData.isLoggedIn = true
    }
    this.globalData.deviceInfo = wx.getStorageSync('deviceInfo') || null
    this.globalData.deviceConnected = !!this.globalData.deviceInfo
    this.globalData.teamMembers = wx.getStorageSync('teamMembers') || []
    this.globalData.alerts = wx.getStorageSync('alerts') || []
    this.globalData.tracks = wx.getStorageSync('tracks') || []
    this.globalData.teamInfo = wx.getStorageSync('teamInfo') || null
    this.globalData.nightMode = wx.getStorageSync('nightMode') || false
    this.globalData.alertVolume = wx.getStorageSync('alertVolume') || 100
  },

  login(userInfo) {
    this.globalData.userInfo = userInfo
    this.globalData.isLoggedIn = true
    wx.setStorageSync('userInfo', userInfo)
  },

  logout() {
    this.globalData.userInfo = null
    this.globalData.isLoggedIn = false
    wx.removeStorageSync('userInfo')
  },

  setDevice(deviceInfo) {
    this.globalData.deviceInfo = deviceInfo
    this.globalData.deviceConnected = !!deviceInfo
    wx.setStorageSync('deviceInfo', deviceInfo)
  },

  addAlert(alert) {
    alert.id = Date.now()
    alert.timestamp = new Date().toISOString()
    alert.status = alert.status || 'active'
    this.globalData.alerts.unshift(alert)
    wx.setStorageSync('alerts', this.globalData.alerts)
  },

  resolveAlert(alertId) {
    const alerts = this.globalData.alerts
    const idx = alerts.findIndex(a => a.id === alertId)
    if (idx > -1) {
      alerts[idx].status = 'resolved'
      this.globalData.alerts = alerts
      wx.setStorageSync('alerts', alerts)
    }
  },

  addTrackPoint(point) {
    if (!this.globalData.currentTrack) {
      this.globalData.currentTrack = { points: [], startTime: new Date().toISOString() }
    }
    this.globalData.currentTrack.points.push(point)
  },

  saveTrack(name) {
    const track = this.globalData.currentTrack
    if (!track || track.points.length === 0) return
    track.name = name || `轨迹 ${new Date().toLocaleDateString()}`
    track.endTime = new Date().toISOString()
    track.id = Date.now()
    this.globalData.tracks.unshift(track)
    wx.setStorageSync('tracks', this.globalData.tracks)
    this.globalData.currentTrack = null
  },

  setNightMode(enabled) {
    this.globalData.nightMode = enabled
    wx.setStorageSync('nightMode', enabled)
  },

  setAlertVolume(volume) {
    this.globalData.alertVolume = volume
    wx.setStorageSync('alertVolume', volume)
  },

  setTeamInfo(info) {
    this.globalData.teamInfo = info
    wx.setStorageSync('teamInfo', info)
  },

  setTeamMembers(members) {
    this.globalData.teamMembers = members
    wx.setStorageSync('teamMembers', members)
  }
})
