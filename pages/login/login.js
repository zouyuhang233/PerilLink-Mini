const api = require('../../utils/api')
const app = getApp()

Page({
  data: {
    loading: false,
    isRegister: false,
    username: '',
    password: '',
    confirmPassword: '',
    nickName: '',
    nightMode: false
  },

  onShow() {
    this.setData({ nightMode: app.globalData.nightMode })
    if (app.globalData.isLoggedIn) {
      this.redirectToHome()
    }
  },

  toggleMode() {
    this.setData({
      isRegister: !this.data.isRegister,
      username: '',
      password: '',
      confirmPassword: '',
      nickName: ''
    })
  },

  onUsernameInput(e) { this.setData({ username: e.detail.value }) },
  onPasswordInput(e) { this.setData({ password: e.detail.value }) },
  onConfirmPasswordInput(e) { this.setData({ confirmPassword: e.detail.value }) },
  onNickNameInput(e) { this.setData({ nickName: e.detail.value }) },

  async onSubmit() {
    const { username, password, confirmPassword, nickName, isRegister } = this.data

    if (!username.trim()) {
      wx.showToast({ title: '请输入账号', icon: 'none' }); return
    }
    if (!password) {
      wx.showToast({ title: '请输入密码', icon: 'none' }); return
    }

    if (isRegister) {
      if (username.trim().length < 3) {
        wx.showToast({ title: '账号至少3位', icon: 'none' }); return
      }
      if (password.length < 6) {
        wx.showToast({ title: '密码至少6位', icon: 'none' }); return
      }
      if (password !== confirmPassword) {
        wx.showToast({ title: '两次密码不一致', icon: 'none' }); return
      }
    }

    this.setData({ loading: true })

    try {
      let res
      if (isRegister) {
        res = await api.register(username.trim(), password, nickName.trim() || username.trim())
      } else {
        res = await api.login(username.trim(), password)
      }

      this.setData({ loading: false })

      if (res.code === 0) {
        app.loginSuccess(res.data.token, res.data.user)
        wx.showToast({ title: isRegister ? '注册成功' : '登录成功', icon: 'success' })
        setTimeout(() => this.redirectToHome(), 500)
      } else {
        wx.showToast({ title: res.msg || '操作失败', icon: 'none' })
      }
    } catch (err) {
      this.setData({ loading: false })
      wx.showToast({ title: '网络错误，请重试', icon: 'none' })
    }
  },

  redirectToHome() {
    wx.reLaunch({ url: '/pages/index/index' })
  }
})
