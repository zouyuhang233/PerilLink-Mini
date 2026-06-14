const api = require('../../utils/api')
const app = getApp()

Page({
  data: {
    nightMode: false,
    statusBarHeight: 44,
    navHeight: 88,
    capsuleRightRpx: 180,
    userInfo: null,
    showEditNickname: false,
    showEditAvatar: false,
    showChangePassword: false,
    editNickname: '',
    editAvatarUrl: '',
    oldPassword: '',
    newPassword: '',
    confirmPassword: ''
  },

  onLoad() {
    this.setData({
      statusBarHeight: app.globalData.statusBarHeight || 44,
      capsuleRightRpx: app.globalData.capsuleRightRpx || 180,
      navHeight: app.globalData.navHeight || 88
    })
  },

  async onShow() {
    this.setData({ nightMode: app.globalData.nightMode })
    await this.loadProfile()
  },

  async loadProfile() {
    const res = await api.getProfile()
    if (res.code === 0 && res.data) {
      const u = res.data
      const nick = u.nick_name || u.nickName || ''
      this.setData({
        userInfo: u,
        _avatarUrl: u.avatar_url || u.avatarUrl || '',
        _avatarLetter: nick ? nick[0] : '?'
      })
      app.globalData.userInfo = u
      wx.setStorageSync('userInfo', u)
    }
  },

  // ========== 编辑昵称 ==========
  showNicknameEdit() {
    const u = this.data.userInfo || {}
    this.setData({
      showEditNickname: true,
      editNickname: u.nick_name || u.nickName || ''
    })
  },

  hideNicknameEdit() {
    this.setData({ showEditNickname: false })
  },

  onNicknameInput(e) {
    this.setData({ editNickname: e.detail.value })
  },

  async saveNickname() {
    const nick = this.data.editNickname.trim()
    if (!nick) {
      wx.showToast({ title: '昵称不能为空', icon: 'none' })
      return
    }
    const res = await api.updateProfile({ nickName: nick })
    if (res.code === 0) {
      const old = this.data.userInfo || {}
      const updated = { ...old, nick_name: nick }
      this.setData({
        userInfo: updated,
        showEditNickname: false,
        _avatarLetter: nick ? nick[0] : '?'
      })
      app.globalData.userInfo = updated
      wx.setStorageSync('userInfo', updated)
      wx.showToast({ title: '已更新', icon: 'success' })
    } else {
      wx.showToast({ title: res.msg || '更新失败', icon: 'none' })
    }
  },

  // ========== 编辑头像 ==========
  showAvatarEdit() {
    const u = this.data.userInfo || {}
    this.setData({
      showEditAvatar: true,
      editAvatarUrl: u.avatar_url || u.avatarUrl || ''
    })
  },

  hideAvatarEdit() {
    this.setData({ showEditAvatar: false })
  },

  onChooseAvatar(e) {
    this.setData({ editAvatarUrl: e.detail.avatarUrl })
  },

  async saveAvatar() {
    const res = await api.updateProfile({ avatarUrl: this.data.editAvatarUrl })
    if (res.code === 0) {
      const old = this.data.userInfo || {}
      const updated = { ...old, avatar_url: this.data.editAvatarUrl }
      this.setData({
        userInfo: updated,
        showEditAvatar: false,
        _avatarUrl: this.data.editAvatarUrl
      })
      app.globalData.userInfo = updated
      wx.setStorageSync('userInfo', updated)
      wx.showToast({ title: '已更新', icon: 'success' })
    } else {
      wx.showToast({ title: res.msg || '更新失败', icon: 'none' })
    }
  },

  // ========== 修改密码 ==========
  showPasswordEdit() {
    this.setData({
      showChangePassword: true,
      oldPassword: '',
      newPassword: '',
      confirmPassword: ''
    })
  },

  hidePasswordEdit() {
    this.setData({ showChangePassword: false })
  },

  onOldPwdInput(e) { this.setData({ oldPassword: e.detail.value }) },
  onNewPwdInput(e) { this.setData({ newPassword: e.detail.value }) },
  onConfirmPwdInput(e) { this.setData({ confirmPassword: e.detail.value }) },

  async savePassword() {
    const { oldPassword, newPassword, confirmPassword } = this.data
    if (!oldPassword) {
      wx.showToast({ title: '请输入旧密码', icon: 'none' }); return
    }
    if (!newPassword || newPassword.length < 6) {
      wx.showToast({ title: '新密码至少6位', icon: 'none' }); return
    }
    if (newPassword !== confirmPassword) {
      wx.showToast({ title: '两次密码不一致', icon: 'none' }); return
    }
    const res = await api.changePassword(oldPassword, newPassword)
    if (res.code === 0) {
      this.setData({ showChangePassword: false })
      wx.showToast({ title: '密码已修改', icon: 'success' })
    } else {
      wx.showToast({ title: res.msg || '修改失败', icon: 'none' })
    }
  },

  goBack() {
    wx.navigateBack()
  }
})
