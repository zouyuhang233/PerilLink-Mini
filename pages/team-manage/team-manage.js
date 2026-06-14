const api = require('../../utils/api')
const app = getApp()

Page({
  data: {
    nightMode: false,
    teamInfo: null,
    myRole: 'member',
    members: [],
    applications: [],
    showCreate: false,
    showJoin: false,
    showApplications: false,
    newTeamName: '',
    joinCode: '',
    statusBarHeight: 44,
    navHeight: 88,
    capsuleRightRpx: 180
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

  async onShow() {
    this.setData({ nightMode: app.globalData.nightMode })
    await this._load()
  },

  async _load() {
    await app.loadTeamInfo()
    await app.loadTeamMembers()

    const teamInfo = app.globalData.teamInfo
    const myRole = teamInfo?.my_role || 'member'

    this.setData({
      teamInfo,
      myRole,
      members: app.globalData.teamMembers || []
    })

    // 队长加载申请列表
    if (myRole === 'leader') {
      const res = await api.getApplications()
      if (res.code === 0) {
        this.setData({ applications: res.data || [] })
      }
    }
  },

  showCreateForm() { this.setData({ showCreate: true, showJoin: false, showApplications: false, newTeamName: '' }) },
  showJoinForm() {
    this.setData({ showJoin: true, showCreate: false, showApplications: false, joinCode: '' })
  },

  async toggleApplications() {
    const show = !this.data.showApplications
    if (show) {
      // 重新加载申请列表
      const res = await api.getApplications()
      if (res.code === 0) {
        this.setData({ applications: res.data || [] })
      }
    }
    this.setData({ showApplications: show, showCreate: false, showJoin: false })
  },

  onTeamNameInput(e) { this.setData({ newTeamName: e.detail.value }) },
  onJoinCodeInput(e) { this.setData({ joinCode: e.detail.value }) },

  async onCreateTeam() {
    if (!this.data.newTeamName.trim()) {
      wx.showToast({ title: '请输入队伍名称', icon: 'none' }); return
    }
    wx.showLoading({ title: '创建中...', mask: true })
    const res = await api.createTeam(this.data.newTeamName.trim())
    wx.hideLoading()
    if (res.code === 0) {
      app.globalData.teamInfo = res.data
      await app.loadTeamMembers()
      this.setData({
        showCreate: false,
        teamInfo: res.data,
        myRole: 'leader',
        members: app.globalData.teamMembers
      })
      wx.showToast({ title: '创建成功', icon: 'success' })
    } else {
      wx.showToast({ title: res.msg || '创建失败', icon: 'none' })
    }
  },

  async onJoinTeam() {
    if (!this.data.joinCode.trim() || this.data.joinCode.trim().length !== 6) {
      wx.showToast({ title: '请输入6位邀请码', icon: 'none' }); return
    }
    wx.showLoading({ title: '加入中...', mask: true })
    const res = await api.joinTeam(this.data.joinCode.trim().toUpperCase())
    wx.hideLoading()
    if (res.code === 0) {
      app.globalData.teamInfo = res.data
      await app.loadTeamMembers()
      this.setData({
        showJoin: false,
        teamInfo: res.data,
        myRole: 'member',
        members: app.globalData.teamMembers
      })
      wx.showToast({ title: '加入成功', icon: 'success' })
    } else {
      wx.showToast({ title: res.msg || '加入失败', icon: 'none' })
    }
  },

  copyTeamCode() {
    if (this.data.teamInfo?.team_code) {
      wx.setClipboardData({
        data: this.data.teamInfo.team_code,
        success: () => wx.showToast({ title: '邀请码已复制', icon: 'none' })
      })
    }
  },

  async applyForLeader() {
    wx.showModal({
      title: '申请成为队长',
      content: '确定申请成为队长？队长审核通过后你将成为新队长。',
      confirmText: '申请',
      success: async (r) => {
        if (r.confirm) {
          const res = await api.applyLeader()
          wx.showToast({ title: res.msg || '申请已提交', icon: 'none' })
        }
      }
    })
  },

  async handleApp(e) {
    const { id, action } = e.currentTarget.dataset
    const res = await api.handleApplication(id, action)
    if (res.code === 0) {
      wx.showToast({ title: res.msg, icon: 'none' })
      await this._load()
    } else {
      wx.showToast({ title: res.msg || '操作失败', icon: 'none' })
    }
  },

  removeMember(e) {
    const userId = e.currentTarget.dataset.id
    wx.showModal({
      title: '移除成员',
      content: '确定将该成员移出队伍？',
      confirmText: '移除',
      success: async (r) => {
        if (r.confirm) {
          const res = await api.removeMember(userId)
          if (res.code === 0) {
            await this._load()
            wx.showToast({ title: '已移除', icon: 'none' })
          } else {
            wx.showToast({ title: res.msg || '移除失败', icon: 'none' })
          }
        }
      }
    })
  },

  leaveTeam() {
    wx.showModal({
      title: '退出队伍', content: '确定退出当前队伍？',
      confirmText: '退出',
      success: async (r) => {
        if (r.confirm) {
          await api.leaveTeam()
          app.globalData.teamInfo = null
          app.globalData.teamMembers = []
          this.setData({ teamInfo: null, myRole: 'member', members: [] })
          wx.showToast({ title: '已退出', icon: 'none' })
        }
      }
    })
  },

  disbandTeam() {
    wx.showModal({
      title: '解散队伍', content: '确定解散队伍？所有成员将被移出。',
      confirmText: '解散',
      confirmColor: '#E53935',
      success: async (r) => {
        if (r.confirm) {
          await api.disbandTeam()
          app.globalData.teamInfo = null
          app.globalData.teamMembers = []
          this.setData({ teamInfo: null, myRole: 'member', members: [] })
          wx.showToast({ title: '已解散', icon: 'none' })
        }
      }
    })
  }
})
