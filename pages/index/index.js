const app = getApp()

Page({
  data: {
    userInfo: null,
    greeting: '',
    deviceConnected: false,
    deviceName: '',
    teamCount: 0,
    activeAlerts: 0,
    stats: { totalTracks: 0, totalAlerts: 0 },
    statusBarHeight: 44,
    bottomSafe: 0,
    // Environmental monitoring data
    envData: {
      temperature: 23.5,
      humidity: 62,
      altitude: 2850,
      oxygen: 94
    }
  },

  onShow() {
    if (!app.globalData.isLoggedIn) {
      wx.redirectTo({ url: '/pages/login/login' })
      return
    }
    this.loadData()
  },

  onLoad() {
    this.setData({
      statusBarHeight: app.globalData.statusBarHeight || 44,
      bottomSafe: app.globalData.bottomSafe || 0
    })
    this.simulateEnvUpdate()
  },

  loadData() {
    const di = app.globalData.deviceInfo
    const alerts = app.globalData.alerts || []
    const tracks = app.globalData.tracks || []
    this.setData({
      userInfo: app.globalData.userInfo,
      deviceConnected: app.globalData.deviceConnected,
      deviceName: di ? di.name || di.deviceName || '穹脊守望者' : '',
      teamCount: (app.globalData.teamMembers || []).length,
      activeAlerts: alerts.filter(a => a.status === 'active').length,
      greeting: this._greeting(),
      stats: { totalTracks: tracks.length, totalAlerts: alerts.length }
    })
  },

  _greeting() {
    const h = new Date().getHours()
    if (h < 6) return '夜深'
    if (h < 9) return '早安'
    if (h < 12) return '上午好'
    if (h < 14) return '中午好'
    if (h < 18) return '下午好'
    return '傍晚好'
  },

  // Simulate environmental data updates from device
  simulateEnvUpdate() {
    setInterval(() => {
      if (!this.data.deviceConnected) return
      const base = this.data.envData
      this.setData({
        envData: {
          temperature: +(base.temperature + (Math.random() - 0.5) * 0.6).toFixed(1),
          humidity: Math.min(100, Math.max(0, Math.round(base.humidity + (Math.random() - 0.5) * 4))),
          altitude: Math.round(base.altitude + (Math.random() - 0.5) * 10),
          oxygen: Math.min(100, Math.max(70, Math.round(base.oxygen + (Math.random() - 0.5) * 2)))
        }
      })
    }, 5000)
  },

  navigateTo(e) { wx.navigateTo({ url: e.currentTarget.dataset.url }) },

  onDeviceTap() {
    wx.navigateTo({
      url: this.data.deviceConnected ? '/pages/device/device' : '/pages/device-connect/device-connect'
    })
  }
})
