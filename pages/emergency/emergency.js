const api = require('../../utils/api')
const app = getApp()

Page({
  data: {
    nightMode: false,
    statusBarHeight: 44,
    navHeight: 88,
    capsuleRightRpx: 180,
    contacts: [],
    showAdd: false,
    showFriendPicker: false,
    friends: [],
    newName: '',
    newEmail: '',
    newPhone: ''
  },

  onLoad() {
    this.setData({
      statusBarHeight: app.globalData.statusBarHeight || 44,
      capsuleRightRpx: app.globalData.capsuleRightRpx || 180,
      navHeight: app.globalData.navHeight || 88
    })
  },

  async onShow() {
    await app.loadEmergencyContacts()
    this.setData({
      nightMode: app.globalData.nightMode,
      contacts: app.globalData.emergencyContacts || []
    })
  },

  showAddForm() {
    this.setData({ showAdd: true, newName: '', newEmail: '', newPhone: '' })
  },

  hideAddForm() { this.setData({ showAdd: false }) },

  onNameInput(e) { this.setData({ newName: e.detail.value }) },
  onEmailInput(e) { this.setData({ newEmail: e.detail.value }) },
  onPhoneInput(e) { this.setData({ newPhone: e.detail.value }) },

  async addContact() {
    const { newName, newEmail, newPhone } = this.data
    if (!newName.trim()) {
      wx.showToast({ title: '请输入姓名', icon: 'none' })
      return
    }
    if (!newEmail.trim() && !newPhone.trim()) {
      wx.showToast({ title: '请输入邮箱或手机号', icon: 'none' })
      return
    }

    wx.showLoading({ title: '添加中...', mask: true })
    const res = await api.addEmergencyContact({
      name: newName.trim(),
      email: newEmail.trim(),
      phone: newPhone.trim()
    })
    wx.hideLoading()

    if (res.code === 0) {
      await app.loadEmergencyContacts()
      this.setData({ contacts: app.globalData.emergencyContacts, showAdd: false })
      wx.showToast({ title: '已添加', icon: 'success' })
    } else {
      wx.showToast({ title: res.msg || '添加失败', icon: 'none' })
    }
  },

  // 从好友添加
  async showFriendPicker() {
    const res = await api.getFriendList()
    if (res.code === 0) {
      const friends = (res.data || []).map(f => ({
        ...f,
        _name: f.nick_name || f.username || '好友',
        _letter: (f.nick_name || f.username || '?')[0]
      }))
      this.setData({ friends, showFriendPicker: true })
    } else {
      wx.showToast({ title: '获取好友列表失败', icon: 'none' })
    }
  },

  hideFriendPicker() {
    this.setData({ showFriendPicker: false })
  },

  async selectFriend(e) {
    const friendId = e.currentTarget.dataset.id
    const friendName = e.currentTarget.dataset.name
    wx.showModal({
      title: '添加紧急联系人',
      content: `将 ${friendName} 设为紧急联系人？`,
      confirmText: '添加',
      success: async (r) => {
        if (r.confirm) {
          const res = await api.addFriendAsContact(friendId)
          if (res.code === 0) {
            await app.loadEmergencyContacts()
            this.setData({ contacts: app.globalData.emergencyContacts, showFriendPicker: false })
            wx.showToast({ title: '已添加', icon: 'success' })
          } else {
            wx.showToast({ title: res.msg || '添加失败', icon: 'none' })
          }
        }
      }
    })
  },

  deleteContact(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '删除联系人',
      content: '确定删除该紧急联系人？',
      confirmText: '删除',
      success: async (r) => {
        if (r.confirm) {
          await api.deleteEmergencyContact(id)
          await app.loadEmergencyContacts()
          this.setData({ contacts: app.globalData.emergencyContacts })
          wx.showToast({ title: '已删除', icon: 'none' })
        }
      }
    })
  },

  testSOS() {
    wx.getLocation({
      type: 'gcj02',
      success: (res) => {
        app.sendEmergencyAlert({
          latitude: res.latitude,
          longitude: res.longitude,
          altitude: res.altitude || 0
        })
      },
      fail: () => {
        app.sendEmergencyAlert(null)
      }
    })
  },

  goBack() {
    wx.navigateBack()
  }
})
