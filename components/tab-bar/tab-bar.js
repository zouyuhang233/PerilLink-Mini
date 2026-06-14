const api = require('../../utils/api')

Component({
  properties: {
    current: { type: Number, value: 0 }
  },

  data: {
    tabs: [
      { index: 0, text: '首页', icon: 'home', iconActive: 'home-fill', page: '/pages/index/index' },
      { index: 1, text: '团队', icon: 'team', iconActive: 'team-fill', page: '/pages/team/team' },
      { index: 2, text: '预警', icon: 'alert', iconActive: 'alert', page: '/pages/alerts/alerts' },
      { index: 3, text: '我的', icon: 'user', iconActive: 'user-fill', page: '/pages/profile/profile' }
    ],
    activeAlert: false,
    unreadCount: 0,
    bottomSafe: 0,
    nightMode: false
  },

  lifetimes: {
    attached() {
      const app = getApp()
      if (app && app.globalData) {
        const hasActive = (app.globalData.alerts || []).some(a => a.status === 'active')
        this.setData({
          activeAlert: hasActive,
          bottomSafe: app.globalData.bottomSafe || 0,
          nightMode: !!app.globalData.nightMode
        })
      }
      this._loadUnreadCount()
    }
  },

  pageLifetimes: {
    show() {
      const app = getApp()
      if (app && app.globalData) {
        this.setData({ nightMode: !!app.globalData.nightMode })
      }
      this._loadUnreadCount()
    }
  },

  methods: {
    onTabTap(e) {
      const index = e.currentTarget.dataset.index
      if (index === this.properties.current) return
      wx.reLaunch({ url: this.data.tabs[index].page })
    },

    async _loadUnreadCount() {
      try {
        const res = await api.getNotificationUnreadCount()
        if (res.code === 0) {
          this.setData({ unreadCount: res.data?.count || 0 })
        }
      } catch (e) {}
    }
  }
})
