const app = getApp()

Page({
  data: {
    userInfo: null,
    deviceConnected: false,
    deviceName: '',
    teamCount: 0,
    totalTracks: 0,
    statusBarHeight: 44
  },

  onLoad() {
    this.setData({ statusBarHeight: app.globalData.statusBarHeight || 44 })
  },

  onShow() {
    const di = app.globalData.deviceInfo
    this.setData({
      userInfo: app.globalData.userInfo,
      deviceConnected: app.globalData.deviceConnected,
      deviceName: di ? di.name || di.deviceName || '穹脊守望者' : '',
      teamCount: (app.globalData.teamMembers || []).length,
      totalTracks: (app.globalData.tracks || []).length
    })
  },

  navigateTo(e) { wx.navigateTo({ url: e.currentTarget.dataset.url }) },

  onLogout() {
    wx.showModal({
      title: '退出登录', content: '确定退出当前账号？',
      confirmText: '退出',
      success: (r) => {
        if (r.confirm) {
          app.logout()
          wx.reLaunch({ url: '/pages/login/login' })
        }
      }
    })
  }
})
