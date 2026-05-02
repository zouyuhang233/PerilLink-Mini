const app = getApp()

Page({
  data: {
    nightMode: false,
    alertVolume: 100,
    volumeOptions: [0, 25, 50, 75, 100],
    volumeIndex: 4,
    statusBarHeight: 44
  },

  onLoad() {
    this.setData({ statusBarHeight: app.globalData.statusBarHeight || 44 })
  },

  onShow() {
    const vol = app.globalData.alertVolume
    this.setData({
      nightMode: app.globalData.nightMode,
      alertVolume: vol,
      volumeIndex: [0, 25, 50, 75, 100].indexOf(vol)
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
  }
})
