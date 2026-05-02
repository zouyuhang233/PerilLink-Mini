const app = getApp()

Page({
  data: {
    loading: false
  },

  onShow() {
    if (app.globalData.isLoggedIn) {
      this.redirectToHome()
    }
  },

  onGetUserInfo(e) {
    const { userInfo } = e.detail

    if (!userInfo) {
      wx.showToast({ title: '需要授权才能登录', icon: 'none' })
      return
    }

    this.setData({ loading: true })

    wx.login({
      success: (res) => {
        if (res.code) {
          app.login({
            ...userInfo,
            code: res.code
          })
          this.redirectToHome()
        } else {
          wx.showToast({ title: '登录失败，请重试', icon: 'none' })
          this.setData({ loading: false })
        }
      },
      fail: () => {
        wx.showToast({ title: '登录失败，请重试', icon: 'none' })
        this.setData({ loading: false })
      }
    })
  },

  redirectToHome() {
    wx.reLaunch({ url: '/pages/index/index' })
  }
})
