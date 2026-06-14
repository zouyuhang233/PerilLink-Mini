const app = getApp()

Page({
  data: {
    nightMode: false,
    alertVolume: 100,
    volumeOptions: [0, 25, 50, 75, 100],
    volumeIndex: 4,
    statusBarHeight: 44,
    navHeight: 88,
    capsuleRightRpx: 180,
    emergencyCount: 0
  },

  onLoad() {
    this.setData({
      statusBarHeight: app.globalData.statusBarHeight || 44,
      capsuleRightRpx: app.globalData.capsuleRightRpx || 180,
      navHeight: app.globalData.navHeight || 88
    })
  },

  goBack() {
    const pages = getCurrentPages()
    if (pages.length > 1) wx.navigateBack()
    else wx.reLaunch({ url: '/pages/index/index' })
  },

  onShow() {
    const vol = app.globalData.alertVolume
    this.setData({
      nightMode: app.globalData.nightMode,
      alertVolume: vol,
      volumeIndex: [0, 25, 50, 75, 100].indexOf(vol),
      emergencyCount: (app.globalData.emergencyContacts || []).length
    })
  },

  toggleNight() {
    const v = !this.data.nightMode
    this.setData({ nightMode: v })
    app.setNightMode(v)
    wx.showToast({ title: v ? '夜间模式已开启' : '夜间模式已关闭', icon: 'none' })
  },

  setVol(e) {
    const idx = parseInt(e.currentTarget.dataset.index)
    const vol = this.data.volumeOptions[idx]
    this.setData({ volumeIndex: idx, alertVolume: vol })
    app.setAlertVolume(vol)
    wx.showToast({ title: `告警音量：${vol}%`, icon: 'none' })
  },

  testVolume() {
    app.playAlertSound()
    wx.showToast({ title: this.data.alertVolume > 0 ? '音量测试' : '音量已关闭', icon: 'none' })
  },

  goToChangelog() {
    wx.navigateTo({ url: '/pages/changelog/changelog' })
  },

  goToEmergency() {
    wx.navigateTo({ url: '/pages/emergency/emergency' })
  }
})
