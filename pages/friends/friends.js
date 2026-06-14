const api = require('../../utils/api')
const app = getApp()

Page({
  data: {
    nightMode: false,
    statusBarHeight: 44,
    navHeight: 88,
    capsuleRightRpx: 180,
    friends: [],
    pendingFriends: [],
    showSearch: false,
    searchKeyword: '',
    searchResults: [],
    activeTab: 'list',
    isLeader: false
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
    const [friendsRes, pendingRes, teamRes] = await Promise.all([
      api.getFriendList(),
      api.getPendingFriends(),
      api.getTeamInfo()
    ])
    // 检查是否是队长
    this.setData({ isLeader: !!(teamRes.code === 0 && teamRes.data && teamRes.data.my_role === 'leader') })
    if (friendsRes.code === 0) {
      const list = (friendsRes.data || []).map(u => ({
        ...u,
        _letter: (u.nick_name || u.username || '?')[0],
        _name: u.nick_name || u.username || '好友'
      }))
      this.setData({ friends: list })
    }
    if (pendingRes.code === 0) {
      const list = (pendingRes.data || []).map(u => ({
        ...u,
        _letter: (u.nick_name || u.username || '?')[0],
        _name: u.nick_name || u.username || '用户'
      }))
      this.setData({ pendingFriends: list })
    }
  },

  switchTab(e) {
    this.setData({ activeTab: e.currentTarget.dataset.tab })
  },

  showSearchPanel() {
    this.setData({ showSearch: true, searchKeyword: '', searchResults: [] })
  },

  hideSearchPanel() {
    this.setData({ showSearch: false })
  },

  onSearchInput(e) {
    this.setData({ searchKeyword: e.detail.value })
  },

  async doSearch() {
    if (!this.data.searchKeyword.trim()) return
    const res = await api.searchUsers(this.data.searchKeyword.trim())
    if (res.code === 0) {
      const list = (res.data || []).map(u => ({
        ...u,
        _letter: (u.nick_name || u.username || '?')[0],
        _name: u.nick_name || u.username || '用户'
      }))
      this.setData({ searchResults: list })
    }
  },

  async addFriend(e) {
    const friendId = e.currentTarget.dataset.id
    const res = await api.addFriend(friendId)
    wx.showToast({ title: res.msg || '已发送', icon: 'none' })
    if (res.code === 0) {
      this.setData({ showSearch: false })
    }
  },

  async handleFriend(e) {
    const { id, action } = e.currentTarget.dataset
    const res = await api.handleFriend(id, action)
    wx.showToast({ title: res.msg, icon: 'none' })
    await this.loadData()
  },

  deleteFriend(e) {
    const friendId = e.currentTarget.dataset.id
    wx.showModal({
      title: '删除好友',
      content: '确定删除该好友？聊天记录也将被清除。',
      confirmText: '删除',
      success: async (r) => {
        if (r.confirm) {
          await api.deleteFriend(friendId)
          await this.loadData()
          wx.showToast({ title: '已删除', icon: 'none' })
        }
      }
    })
  },

  inviteToTeam(e) {
    const friendId = e.currentTarget.dataset.id
    wx.showModal({
      title: '邀请入队',
      content: '将邀请该好友加入你的队伍？',
      confirmText: '邀请',
      success: async (r) => {
        if (r.confirm) {
          const res = await api.inviteToTeam(friendId)
          wx.showToast({ title: res.msg || '已邀请', icon: 'none' })
        }
      }
    })
  },

  goToChat(e) {
    const friendId = e.currentTarget.dataset.id
    const friendName = e.currentTarget.dataset.name || '好友'
    wx.navigateTo({
      url: `/pages/chat/chat?friendId=${friendId}&friendName=${encodeURIComponent(friendName)}`
    })
  }
})
