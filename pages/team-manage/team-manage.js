const app = getApp()

Page({
  data: {
    teamInfo: null,
    members: [],
    teamCode: '',
    showCreate: false,
    showJoin: false,
    newTeamName: '',
    joinCode: '',
    statusBarHeight: 44
  },

  onLoad() {
    this.setData({ statusBarHeight: app.globalData.statusBarHeight || 44 })
  },

  onShow() { this._load() },

  _load() {
    this.setData({
      teamInfo: app.globalData.teamInfo,
      members: app.globalData.teamMembers || []
    })
  },

  showCreateForm() { this.setData({ showCreate: true, showJoin: false, newTeamName: '' }) },
  showJoinForm() { this.setData({ showJoin: true, showCreate: false, joinCode: '' }) },

  onTeamNameInput(e) { this.setData({ newTeamName: e.detail.value }) },
  onJoinCodeInput(e) { this.setData({ joinCode: e.detail.value }) },

  onCreateTeam() {
    if (!this.data.newTeamName.trim()) { wx.showToast({ title: '请输入团队名称', icon: 'none' }); return }
    const code = 'QJ' + Math.random().toString(36).substring(2, 8).toUpperCase()
    const info = { name: this.data.newTeamName.trim(), code, createdAt: new Date().toISOString(), isLeader: true }
    app.setTeamInfo(info)
    const u = app.globalData.userInfo
    app.setTeamMembers([{ nickName: u.nickName || '队长', role: 'leader', joinTime: new Date().toISOString() }])
    this.setData({ showCreate: false, teamInfo: info, members: app.globalData.teamMembers })
    wx.showToast({ title: '团队创建成功', icon: 'success' })
  },

  onJoinTeam() {
    if (!this.data.joinCode.trim()) { wx.showToast({ title: '请输入团队码', icon: 'none' }); return }
    const info = { name: '登山团队', code: this.data.joinCode.trim(), joinedAt: new Date().toISOString(), isLeader: false }
    app.setTeamInfo(info)
    app.setTeamMembers([
      { nickName: app.globalData.userInfo.nickName || '我', role: 'member' },
      { nickName: '队友-01', role: 'member', distance: '1.2km', altitude: 2850, battery: 72 },
      { nickName: '队友-02', role: 'member', distance: '0.8km', altitude: 2900, battery: 65 }
    ])
    this.setData({ showJoin: false, teamInfo: info, members: app.globalData.teamMembers })
    wx.showToast({ title: '加入团队成功', icon: 'success' })
  },

  leaveTeam() {
    wx.showModal({
      title: '退出团队', content: '确定退出当前团队？',
      confirmText: '退出',
      success: (r) => {
        if (r.confirm) {
          app.setTeamInfo(null)
          app.setTeamMembers([])
          this.setData({ teamInfo: null, members: [] })
          wx.showToast({ title: '已退出团队', icon: 'none' })
        }
      }
    })
  }
})
