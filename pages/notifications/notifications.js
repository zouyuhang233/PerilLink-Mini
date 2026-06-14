const api = require('../../utils/api')
const app = getApp()

Page({
  data: {
    nightMode: false,
    statusBarHeight: 44,
    navHeight: 88,
    capsuleRightRpx: 180,
    notifications: []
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
    await this.loadData()
  },

  async loadData() {
    const res = await api.getNotifications()
    if (res.code === 0) {
      const list = (res.data || []).map(n => ({
        ...n,
        _time: this.formatTime(n.created_at),
        _icon: this.getIcon(n.type)
      }))
      this.setData({ notifications: list })
    }
  },

  formatTime(ts) {
    if (!ts) return ''
    const d = new Date(ts)
    const now = new Date()
    const diff = Math.round((now - d) / 60000)
    if (diff < 1) return '刚刚'
    if (diff < 60) return `${diff}分钟前`
    if (diff < 1440) return `${Math.floor(diff / 60)}小时前`
    return `${d.getMonth() + 1}/${d.getDate()}`
  },

  getIcon(type) {
    const icons = {
      friend_request: 'user',
      leader_application: 'crown',
      team_invite: 'tent',
      new_member: 'team',
      message: 'chat',
      system: 'broadcast'
    }
    return icons[type] || 'broadcast'
  },

  async markRead(e) {
    const id = e.currentTarget.dataset.id
    await api.markNotificationRead(id)
    await this.loadData()
  },

  async markAllRead() {
    await api.markAllNotificationsRead()
    await this.loadData()
    wx.showToast({ title: '全部已读', icon: 'none' })
  },

  deleteNotification(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '删除通知',
      content: '确定删除该通知？',
      confirmText: '删除',
      success: async (r) => {
        if (r.confirm) {
          await api.deleteNotification(id)
          await this.loadData()
        }
      }
    })
  },

  async acceptInvite(e) {
    const { code, id } = e.currentTarget.dataset
    if (!code) return wx.showToast({ title: '邀请码无效', icon: 'none' })

    const res = await api.acceptInvite(code, id)
    if (res.code === 0) {
      wx.showToast({ title: '加入成功', icon: 'success' })
      // 刷新队伍信息
      await app.loadTeamInfo()
      await this.loadData()
    } else if (res.msg === 'need_leave') {
      // 已有队伍，提示先退出
      wx.showModal({
        title: '加入失败',
        content: '你已在其他队伍中，需要先退出当前队伍才能接受邀请。是否退出当前队伍？',
        confirmText: '退出并加入',
        confirmColor: '#E53935',
        success: async (r2) => {
          if (r2.confirm) {
            // 退出当前队伍
            const leaveRes = await api.leaveTeam()
            if (leaveRes.code === 0) {
              // 重新接受邀请
              const retryRes = await api.acceptInvite(code, id)
              if (retryRes.code === 0) {
                wx.showToast({ title: '加入成功', icon: 'success' })
                await app.loadTeamInfo()
              } else {
                wx.showToast({ title: retryRes.msg || '加入失败', icon: 'none' })
              }
              await this.loadData()
            } else {
              wx.showToast({ title: leaveRes.msg || '退出失败', icon: 'none' })
            }
          }
        }
      })
    } else {
      wx.showToast({ title: res.msg || '操作失败', icon: 'none' })
    }
  },

  rejectInvite(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '拒绝邀请',
      content: '确定拒绝该队伍邀请？',
      confirmText: '拒绝',
      success: async (r) => {
        if (r.confirm) {
          await api.markNotificationRead(id)
          await this.loadData()
          wx.showToast({ title: '已拒绝', icon: 'none' })
        }
      }
    })
  }
})
