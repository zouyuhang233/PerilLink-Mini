const api = require('../../utils/api')
const app = getApp()

Page({
  data: {
    nightMode: false,
    deviceConnected: false,
    deviceInfo: null,
    batteryLevel: '--',
    connectionDuration: '--',
    lastCheck: '',
    showCheckResult: false,
    checkItems: [],
    statusBarHeight: 44,
    navHeight: 88,
    capsuleRightRpx: 180
  },

  _durationTimer: null,

  onLoad() {
    this.setData({
      statusBarHeight: app.globalData.statusBarHeight || 44,
      capsuleRightRpx: app.globalData.capsuleRightRpx || 180,
      navHeight: app.globalData.navHeight || 88
    })
  },

  async onShow() {
    await app.loadDeviceInfo()
    this._load()
  },

  onHide() { this._stopDurationTimer() },
  onUnload() { this._stopDurationTimer() },

  goBack() {
    const pages = getCurrentPages()
    if (pages.length > 1) wx.navigateBack()
    else wx.reLaunch({ url: '/pages/index/index' })
  },

  _load() {
    const di = app.globalData.deviceInfo
    this.setData({
      nightMode: app.globalData.nightMode,
      deviceConnected: app.globalData.deviceConnected,
      deviceInfo: di,
      batteryLevel: (di && di.battery != null) ? di.battery : '--'
    })
    this._updateDuration()
    if (app.globalData.deviceConnected) {
      this._startDurationTimer()
    }
  },

  _updateDuration() {
    const di = app.globalData.deviceInfo
    if (!di || !di.connected_at) {
      this.setData({ connectionDuration: '--' })
      return
    }
    const diff = Math.round((Date.now() - new Date(di.connected_at).getTime()) / 60000)
    if (diff < 1) {
      this.setData({ connectionDuration: '刚刚连接' })
    } else if (diff < 60) {
      this.setData({ connectionDuration: `${diff}分钟` })
    } else {
      const h = Math.floor(diff / 60)
      const m = diff % 60
      this.setData({ connectionDuration: `${h}小时${m}分` })
    }
  },

  _startDurationTimer() {
    this._stopDurationTimer()
    this._durationTimer = setInterval(() => this._updateDuration(), 60000)
  },

  _stopDurationTimer() {
    if (this._durationTimer) {
      clearInterval(this._durationTimer)
      this._durationTimer = null
    }
  },

  onDisconnect() {
    wx.showModal({
      title: '断开连接', content: '确定断开与设备的连接？',
      confirmText: '断开',
      success: async (r) => {
        if (r.confirm) {
          this._stopDurationTimer()
          const di = app.globalData.deviceInfo
          if (di && di.device_id) {
            await api.unbindDevice(di.device_id).catch(() => {})
          }
          app.globalData.deviceInfo = null
          app.globalData.deviceConnected = false
          this._load()
          wx.showToast({ title: '已断开', icon: 'none' })
        }
      }
    })
  },

  onBindNew() { wx.navigateTo({ url: '/pages/device-connect/device-connect' }) },

  async runSelfCheck() {
    wx.showLoading({ title: '自检中...', mask: true })
    try {
      const di = app.globalData.deviceInfo
      const res = await api.checkDevice(di?.device_id || 'unknown')
      wx.hideLoading()
      if (res.code === 0) {
        const items = Object.values(res.data).map(v => ({ name: v.name, status: v.status }))
        this.setData({
          showCheckResult: true,
          checkItems: items,
          lastCheck: new Date().toLocaleTimeString()
        })
      }
    } catch (e) {
      wx.hideLoading()
      wx.showToast({ title: '自检失败', icon: 'none' })
    }
  },

  dismissCheck() { this.setData({ showCheckResult: false }) }
})
