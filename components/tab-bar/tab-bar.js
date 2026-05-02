Component({
  properties: {
    current: { type: Number, value: 0 }
  },

  data: {
    tabs: [
      { index: 0, text: '首页', icon: '◇', page: '/pages/index/index' },
      { index: 1, text: '团队', icon: '◎', page: '/pages/team/team' },
      { index: 2, text: '预警', icon: '△', page: '/pages/alerts/alerts' },
      { index: 3, text: '我的', icon: '○', page: '/pages/profile/profile' }
    ],
    iconsActive: ['◆', '●', '▲', '◉'],
    activeAlert: false,
    bottomSafe: 0
  },

  lifetimes: {
    attached() {
      const app = getApp()
      if (app && app.globalData) {
        const hasActive = (app.globalData.alerts || []).some(a => a.status === 'active')
        this.setData({
          activeAlert: hasActive,
          bottomSafe: app.globalData.bottomSafe || 0
        })
      }
    }
  },

  methods: {
    onTabTap(e) {
      const index = e.currentTarget.dataset.index
      if (index === this.properties.current) return
      wx.reLaunch({ url: this.data.tabs[index].page })
    }
  }
})
