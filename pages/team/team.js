const app = getApp()

Page({
  data: {
    viewMode: 'list',
    members: [],
    hasTeam: false,
    tracking: false,
    trackTime: '00:00',
    statusBarHeight: 44
  },

  onLoad() {
    this.setData({ statusBarHeight: app.globalData.statusBarHeight || 44 })
  },

  onShow() {
    this.loadMembers()
  },

  loadMembers() {
    const members = app.globalData.teamMembers || []
    this.setData({
      members,
      hasTeam: members.length > 0 || !!app.globalData.teamInfo
    })
  },

  toggleView() {
    this.setData({ viewMode: this.data.viewMode === 'list' ? 'map' : 'list' })
  },

  toggleTracking() {
    this.data.tracking ? this.stopTracking() : this.startTracking()
  },

  startTracking() {
    wx.getLocation({
      type: 'gcj02',
      success: (res) => {
        app.addTrackPoint({
          latitude: res.latitude, longitude: res.longitude,
          altitude: res.altitude, timestamp: new Date().toISOString()
        })
        this.setData({ tracking: true })
        this.startTimer()
        wx.showToast({ title: '轨迹记录已开启', icon: 'none' })
      },
      fail: () => wx.showToast({ title: '获取位置失败', icon: 'none' })
    })
  },

  stopTracking() {
    this.setData({ tracking: false })
    if (this._timer) { clearInterval(this._timer); this._timer = null }
    app.saveTrack('')
    wx.showToast({ title: '轨迹已保存', icon: 'none' })
  },

  startTimer() {
    let s = 0
    if (this._timer) clearInterval(this._timer)
    this._timer = setInterval(() => {
      s++
      this.setData({ trackTime: `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` })
    }, 1000)
  },

  onUnload() { if (this._timer) clearInterval(this._timer) },

  onMemberTap(e) {
    const member = this.data.members[e.currentTarget.dataset.index]
    if (!member) return
    wx.showModal({
      title: member.nickName || '队员',
      content: `距离: ${member.distance || '未知'}\n海拔: ${member.altitude || '未知'}m\n电量: ${member.battery || '未知'}%`,
      confirmText: '发起求助',
      success: (r) => {
        if (r.confirm) {
          app.addAlert({ type: 'help', title: '求助', detail: `已向 ${member.nickName || '队友'} 发送求助`, severity: 'high' })
          wx.showToast({ title: '求助已发送', icon: 'none' })
        }
      }
    })
  },

  navigateTo(e) { wx.navigateTo({ url: e.currentTarget.dataset.url }) },

  requestLocation() {
    wx.getLocation({
      success: () => wx.showToast({ title: '位置已获取', icon: 'none' }),
      fail: () => wx.showModal({
        title: '需要位置权限', content: '请在设置中开启位置权限',
        success: (r) => r.confirm && wx.openSetting()
      })
    })
  }
})
