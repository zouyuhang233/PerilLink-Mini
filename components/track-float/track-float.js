const app = getApp()

Component({
  data: {
    tracking: false,
    trackTime: '00:00',
    expanded: false,
    nightMode: false
  },

  _syncTimer: null,

  lifetimes: {
    attached() {
      this.setData({ nightMode: app.globalData.nightMode })
      this._syncFromGlobal()
      // 每秒同步全局录制状态
      this._syncTimer = setInterval(() => {
        this._syncFromGlobal()
      }, 1000)
    },
    detached() {
      if (this._syncTimer) {
        clearInterval(this._syncTimer)
        this._syncTimer = null
      }
    }
  },

  pageLifetimes: {
    show() {
      this._syncFromGlobal()
    }
  },

  methods: {
    _syncFromGlobal() {
      const tracking = !!app.globalData.tracking
      const trackTime = app.globalData.trackTime || '00:00'
      const nightMode = !!app.globalData.nightMode
      const updates = {}
      if (this.data.tracking !== tracking) updates.tracking = tracking
      if (this.data.trackTime !== trackTime) updates.trackTime = trackTime
      if (this.data.nightMode !== nightMode) updates.nightMode = nightMode
      if (Object.keys(updates).length > 0) this.setData(updates)
      // 录制停止时自动收起
      if (!tracking && this.data.expanded) {
        this.setData({ expanded: false })
      }
    },

    onBarTap() {
      this.setData({ expanded: true })
    },

    onCollapse() {
      this.setData({ expanded: false })
    },

    onOverlayTap() {
      this.setData({ expanded: false })
    },

    onGoTeam() {
      this.setData({ expanded: false })
      wx.reLaunch({ url: '/pages/team/team' })
    },

    onStopTracking() {
      wx.showModal({
        title: '停止录制',
        content: '确定停止当前轨迹录制？',
        confirmText: '停止',
        confirmColor: '#E53935',
        success: (res) => {
          if (res.confirm) {
            app.stopGlobalTracking()
            this.setData({ expanded: false })
          }
        }
      })
    }
  }
})
