const api = require('../../utils/api')
const app = getApp()

Page({
  data: {
    nightMode: false,
    userInfo: null,
    deviceConnected: false,
    emergencyCount: 0,
    deviceName: '',
    teamCount: 0,
    totalTracks: 0,
    statusBarHeight: 44,
    navHeight: 88,
    capsuleRightRpx: 180,
    showEdit: false,
    editNickname: '',
    editAvatarUrl: ''
  },

  onLoad() {
    this.setData({
      statusBarHeight: app.globalData.statusBarHeight || 44,
      capsuleRightRpx: app.globalData.capsuleRightRpx || 180,
      navHeight: app.globalData.navHeight || 88
    })
  },


  async onShow() {
    await Promise.all([
      app.loadDeviceInfo(),
      app.loadTracks(),
      app.loadTeamMembers(),
      app.loadEmergencyContacts()
    ])

    const di = app.globalData.deviceInfo
    const u = app.globalData.userInfo || {}
    const nick = u.nick_name || u.nickName || '登山者'
    this.setData({
      nightMode: app.globalData.nightMode,
      emergencyCount: (app.globalData.emergencyContacts || []).length,
      userInfo: u,
      _nickName: nick,
      _avatarLetter: nick ? nick[0] : '?',
      _avatarUrl: u.avatar_url || u.avatarUrl || '',
      deviceConnected: app.globalData.deviceConnected,
      deviceName: di ? di.name || di.device_name || '穹脊守望者' : '',
      teamCount: (app.globalData.teamMembers || []).length,
      totalTracks: (app.globalData.tracks || []).length
    })
  },

  navigateTo(e) { wx.navigateTo({ url: e.currentTarget.dataset.url }) },

  goToPersonalInfo() {
    wx.navigateTo({ url: '/pages/personal-info/personal-info' })
  },

  showEditProfile() {
    const u = this.data.userInfo || {}
    this.setData({
      showEdit: true,
      editNickname: u.nick_name || u.nickName || '',
      editAvatarUrl: u.avatar_url || u.avatarUrl || ''
    })
  },

  hideEdit() { this.setData({ showEdit: false }) },

  onEditAvatar(e) { this.setData({ editAvatarUrl: e.detail.avatarUrl }) },
  onEditNickname(e) { this.setData({ editNickname: e.detail.value }) },

  async saveProfile() {
    const { editNickname, editAvatarUrl } = this.data
    if (!editNickname.trim()) {
      wx.showToast({ title: '请输入昵称', icon: 'none' })
      return
    }

    const res = await api.updateProfile({
      nickName: editNickname.trim(),
      avatarUrl: editAvatarUrl
    })

    if (res.code === 0) {
      const oldInfo = app.globalData.userInfo || {}
      const newInfo = { ...oldInfo, nick_name: editNickname.trim(), avatar_url: editAvatarUrl || oldInfo.avatar_url }
      wx.setStorageSync('userInfo', newInfo)
      app.globalData.userInfo = newInfo
      this.setData({ userInfo: newInfo, showEdit: false })
      wx.showToast({ title: '已更新', icon: 'success' })
    } else {
      wx.showToast({ title: res.msg || '更新失败', icon: 'none' })
    }
  },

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
