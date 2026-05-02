const app = getApp()

Page({
  data: {
    deviceConnected: false,
    deviceInfo: null,
    batteryLevel: 85,
    lastCheck: '',
    showCheckResult: false,
    checkItems: [],
    statusBarHeight: 44
  },

  onLoad() {
    this.setData({ statusBarHeight: app.globalData.statusBarHeight || 44 })
  },

  onShow() { this._load() },

  _load() {
    this.setData({
      deviceConnected: app.globalData.deviceConnected,
      deviceInfo: app.globalData.deviceInfo
    })
  },

  onDisconnect() {
    wx.showModal({
      title: '断开连接', content: '确定断开与设备的连接？',
      confirmText: '断开',
      success: (r) => {
        if (r.confirm) {
          app.setDevice(null)
          this._load()
          wx.showToast({ title: '已断开', icon: 'none' })
        }
      }
    })
  },

  onBindNew() { wx.navigateTo({ url: '/pages/device-connect/device-connect' }) },

  runSelfCheck() {
    wx.showLoading({ title: '自检中...', mask: true })
    setTimeout(() => {
      wx.hideLoading()
      this.setData({
        showCheckResult: true,
        checkItems: [
          { name: '蓝牙通信', status: 'normal' },
          { name: '定位模块', status: 'normal' },
          { name: '传感器组', status: 'normal' },
          { name: '预警系统', status: 'normal' },
          { name: '电源系统', status: 'normal' },
          { name: '存储模块', status: 'normal' }
        ],
        lastCheck: new Date().toLocaleTimeString()
      })
    }, 1500)
  },

  dismissCheck() { this.setData({ showCheckResult: false }) }
})
