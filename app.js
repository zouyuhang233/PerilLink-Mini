const api = require('./utils/api')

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
    emergencyContacts: [],

    // 云平台状态（每次启动重置，不持久化）
    cloudConnected: false,
    cloudOffline: false,
    cloudState: null,

    statusBarHeight: 44,
    capsuleRight: 97,
    capsuleHeight: 32,
    headerHeight: 88,
    screenWidth: 375,
    screenHeight: 667,
    bottomSafe: 0,
    isIPhoneX: false,

    _audioCtx: null,
    _locationReportTimer: null,
    activeTrackId: null,

    // 全局轨迹录制状态
    tracking: false,
    trackTime: '00:00',
    currentTrackId: null,
    trackPoints: []
  },

  _trackTimer: null,
  _trackElapsedSeconds: 0,
  _trackLocationReportTimer: null,
  _onTeamLocationChange: null,
  _trackLocationFallbackTimer: null,

  onLaunch() {
    this.initDeviceInfo()
    this.loadStorage()
    this._initAudio()

    // 检查登录状态，未登录跳转登录页
    if (!this.globalData.isLoggedIn) {
      wx.reLaunch({ url: '/pages/login/login' })
    } else {
      this._startLocationReport()
    }
  },

  initDeviceInfo() {
    try {
      const sys = wx.getSystemInfoSync()
      this.globalData.statusBarHeight = sys.statusBarHeight || 44
      this.globalData.screenWidth = sys.screenWidth
      this.globalData.screenHeight = sys.screenHeight
      if (sys.safeArea) {
        this.globalData.bottomSafe = sys.screenHeight - sys.safeArea.bottom
      }
      this.globalData.isIPhoneX = this.globalData.bottomSafe > 20

      // 胶囊按钮位置（动态获取，适配所有机型）
      try {
        const capsule = wx.getMenuButtonBoundingClientRect()
        const capsuleRight = sys.screenWidth - capsule.left + 8  // px
        this.globalData.capsuleRight = capsuleRight
        this.globalData.capsuleRightRpx = Math.ceil(capsuleRight * 750 / sys.screenWidth)  // 转 rpx
        this.globalData.capsuleHeight = capsule.height
        this.globalData.headerHeight = capsule.bottom + 8
        this.globalData.capsuleTop = capsule.top  // 胶囊顶部坐标
        // 导航栏总高度 = 胶囊底部 + 下方间距，用于页面顶部占位
        this.globalData.navHeight = capsule.bottom + 8
      } catch (e) {}
    } catch (e) {}
  },

  loadStorage() {
    const token = wx.getStorageSync('token')
    const userInfo = wx.getStorageSync('userInfo')
    if (token && userInfo) {
      this.globalData.userInfo = userInfo
      this.globalData.isLoggedIn = true
    }
    this.globalData.nightMode = wx.getStorageSync('nightMode') || false
    this.globalData.alertVolume = wx.getStorageSync('alertVolume') || 100
  },

  _initAudio() {
    try {
      const ctx = wx.createInnerAudioContext()
      ctx.src = '/audio/alert.wav'
      this.globalData._audioCtx = ctx
    } catch (e) {}
  },

  // ============ 定时定位上报 ============

  _startLocationReport() {
    if (this.globalData._locationReportTimer) return
    // 启动后立即上报一次
    this._doReportLocation()
    // 每 30 秒持续上报
    this.globalData._locationReportTimer = setInterval(() => {
      this._doReportLocation()
    }, 30000)
  },

  _doReportLocation() {
    wx.getLocation({
      type: 'gcj02',
      success: (res) => {
        api.reportLocation({
          latitude: res.latitude,
          longitude: res.longitude,
          altitude: res.altitude || 0,
          speed: res.speed || 0,
          accuracy: res.accuracy || 0
        }).catch(() => {})
      },
      fail: () => {
        // 定位失败时静默重试，不弹窗打扰用户
      }
    })
  },

  _stopLocationReport() {
    if (this.globalData._locationReportTimer) {
      clearInterval(this.globalData._locationReportTimer)
      this.globalData._locationReportTimer = null
    }
  },

  // ============ 用户 ============

  loginSuccess(token, user) {
    wx.setStorageSync('token', token)
    wx.setStorageSync('userInfo', user)
    this.globalData.userInfo = user
    this.globalData.isLoggedIn = true
    this._startLocationReport()
  },

  logout() {
    this._stopLocationReport()
    if (this.globalData.tracking) this.stopGlobalTracking()
    api.logout().catch(() => {})
    this.globalData.userInfo = null
    this.globalData.isLoggedIn = false
    this.globalData.deviceInfo = null
    this.globalData.deviceConnected = false
    this.globalData.teamMembers = []
    this.globalData.alerts = []
    this.globalData.tracks = []
    this.globalData.teamInfo = null
    this.globalData.emergencyContacts = []
    wx.removeStorageSync('token')
    wx.removeStorageSync('userInfo')
  },

  // ============ 设备 ============

  async loadDeviceInfo() {
    try {
      const res = await api.getDeviceInfo()
      if (res.code === 0 && res.data) {
        this.globalData.deviceInfo = res.data
        this.globalData.deviceConnected = true
      } else {
        this.globalData.deviceInfo = null
        this.globalData.deviceConnected = false
      }
    } catch (e) {}
  },

  async bindDevice(deviceId, name, type) {
    try {
      const res = await api.bindDevice(deviceId, name, type)
      if (res.code === 0) {
        this.globalData.deviceInfo = res.data
        this.globalData.deviceConnected = true
        return true
      }
      wx.showToast({ title: res.msg || '绑定失败', icon: 'none' })
      return false
    } catch (e) {
      wx.showToast({ title: '绑定失败', icon: 'none' })
      return false
    }
  },

  // ============ 预警 ============

  async loadAlerts() {
    try {
      const res = await api.getAlertList()
      if (res.code === 0) {
        this.globalData.alerts = res.data.list || []
      }
    } catch (e) {}
  },

  async addAlert(alert) {
    try {
      const res = await api.createAlert(alert)
      if (res.code === 0) {
        await this.loadAlerts()
        this.playAlertSound()
        return true
      }
      return false
    } catch (e) {
      return false
    }
  },

  async resolveAlert(alertId) {
    try {
      await api.resolveAlert(alertId)
      await this.loadAlerts()
    } catch (e) {}
  },

  // ============ 轨迹 ============

  async loadTracks() {
    try {
      const res = await api.getTrackList(1, 100)
      if (res.code === 0) {
        this.globalData.tracks = res.data.list || []
      }
    } catch (e) {}
  },

  async deleteTrack(trackId) {
    try {
      await api.deleteTrack(trackId)
      await this.loadTracks()
    } catch (e) {}
  },

  // ============ 队伍 ============

  async loadTeamInfo() {
    try {
      const res = await api.getTeamInfo()
      if (res.code === 0) {
        this.globalData.teamInfo = res.data
      }
    } catch (e) {}
  },

  async loadTeamMembers() {
    try {
      const res = await api.getTeamMembers()
      if (res.code === 0) {
        this.globalData.teamMembers = res.data || []
      }
    } catch (e) {}
  },

  // ============ 紧急联系人 ============

  async loadEmergencyContacts() {
    try {
      const res = await api.getEmergencyContacts()
      if (res.code === 0) {
        this.globalData.emergencyContacts = res.data || []
      }
    } catch (e) {}
  },

  async sendEmergencyAlert(locationInfo) {
    try {
      wx.showLoading({ title: '发送中...', mask: true })
      const res = await api.sendEmergencyAlert({
        latitude: locationInfo?.latitude,
        longitude: locationInfo?.longitude,
        altitude: locationInfo?.altitude
      })
      wx.hideLoading()

      if (res.code === 0) {
        await this.loadAlerts()
        wx.showToast({ title: res.msg || '已发送', icon: 'success' })
      } else {
        wx.showToast({ title: res.msg || '发送失败', icon: 'none' })
      }
    } catch (e) {
      wx.hideLoading()
      wx.showToast({ title: '发送失败', icon: 'none' })
    }
  },

  // ============ 设置 ============

  setNightMode(enabled) {
    this.globalData.nightMode = enabled
    wx.setStorageSync('nightMode', enabled)
  },

  setAlertVolume(volume) {
    this.globalData.alertVolume = volume
    wx.setStorageSync('alertVolume', volume)
  },

  // ============ 全局轨迹录制 ============

  startGlobalTracking(trackId) {
    this.globalData.tracking = true
    this.globalData.currentTrackId = trackId
    this.globalData.trackPoints = []
    this._trackElapsedSeconds = 0
    this._startGlobalTimer()
    this._startGlobalContinuousLocation()
  },

  stopGlobalTracking() {
    this.globalData.tracking = false
    this._stopGlobalTimer()
    this._stopGlobalContinuousLocation()
    // 上报剩余轨迹点
    this._flushGlobalPoints()
    // 通知服务器停止轨迹
    if (this.globalData.currentTrackId) {
      api.stopTrack(this.globalData.currentTrackId).then(res => {
        if (res && res.data && res.data.discarded) {
          wx.showToast({ title: '轨迹不足1分钟，已丢弃', icon: 'none', duration: 2000 })
        } else {
          wx.showToast({ title: '轨迹已保存', icon: 'success', duration: 2000 })
        }
      }).catch(() => {
        wx.showToast({ title: '轨迹已保存', icon: 'success', duration: 2000 })
      })
    }
    this.globalData.currentTrackId = null
    this._trackElapsedSeconds = 0
    this.globalData.trackTime = '00:00'
    this.loadTracks()
  },

  _startGlobalTimer() {
    if (this._trackTimer) clearInterval(this._trackTimer)
    this._trackTimer = setInterval(() => {
      this._trackElapsedSeconds++
      const m = String(Math.floor(this._trackElapsedSeconds / 60)).padStart(2, '0')
      const s = String(this._trackElapsedSeconds % 60).padStart(2, '0')
      this.globalData.trackTime = `${m}:${s}`
    }, 1000)
  },

  _stopGlobalTimer() {
    if (this._trackTimer) {
      clearInterval(this._trackTimer)
      this._trackTimer = null
    }
  },

  _startGlobalContinuousLocation() {
    try { wx.offLocationChange() } catch (e) {}

    const startFn = wx.startLocationUpdateBackground || wx.startLocationUpdate
    startFn({
      success: () => {
        wx.onLocationChange((res) => {
          // 添加轨迹点
          this.globalData.trackPoints.push({
            latitude: res.latitude,
            longitude: res.longitude,
            altitude: res.altitude,
            speed: res.speed,
            accuracy: res.accuracy,
            timestamp: new Date().toISOString()
          })
          // 通知 team 页面更新距离等
          if (this._onTeamLocationChange) {
            this._onTeamLocationChange(res)
          }
        })
      },
      fail: () => {
        // 后台定位失败时降级为轮询
        if (this._trackLocationFallbackTimer) clearInterval(this._trackLocationFallbackTimer)
        this._trackLocationFallbackTimer = setInterval(() => {
          wx.getLocation({
            type: 'gcj02',
            success: (res) => {
              this.globalData.trackPoints.push({
                latitude: res.latitude, longitude: res.longitude,
                altitude: res.altitude, speed: res.speed, accuracy: res.accuracy,
                timestamp: new Date().toISOString()
              })
              if (this._onTeamLocationChange) {
                this._onTeamLocationChange(res)
              }
            }
          })
        }, 5000)
      }
    })

    // 每 10 秒批量上报轨迹点
    if (this._trackLocationReportTimer) clearInterval(this._trackLocationReportTimer)
    this._trackLocationReportTimer = setInterval(() => {
      this._flushGlobalPoints()
    }, 10000)
  },

  _stopGlobalContinuousLocation() {
    try {
      wx.offLocationChange()
      wx.stopLocationUpdate()
    } catch (e) {}
    if (this._trackLocationFallbackTimer) {
      clearInterval(this._trackLocationFallbackTimer)
      this._trackLocationFallbackTimer = null
    }
    if (this._trackLocationReportTimer) {
      clearInterval(this._trackLocationReportTimer)
      this._trackLocationReportTimer = null
    }
    this._onTeamLocationChange = null
  },

  async _flushGlobalPoints() {
    if (!this.globalData.currentTrackId || this.globalData.trackPoints.length === 0) return
    const points = this.globalData.trackPoints.splice(0, 20)
    await api.uploadTrackPoints(this.globalData.currentTrackId, points).catch(() => {})
  },

  playAlertSound() {
    const vol = this.globalData.alertVolume
    if (vol <= 0) return
    try { wx.vibrateShort({ type: 'heavy' }) } catch (e) {}
    try {
      const ctx = wx.createInnerAudioContext()
      ctx.src = '/audio/alert.wav'
      ctx.volume = vol / 100
      ctx.play()
      ctx.onEnded(() => { try { ctx.destroy() } catch (e) {} })
      ctx.onError(() => { try { ctx.destroy() } catch (e) {} })
    } catch (e) {}
  }
})
