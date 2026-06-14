const api = require('../../utils/api')
const app = getApp()

Page({
  data: {
    nightMode: false,
    statusBarHeight: 0,
    capsuleRightRpx: 180,
    chatBodyHeight: 0,
    friendId: '',
    friendName: '',
    messages: [],
    inputMsg: '',
    scrollToMsg: '',
    myLetter: '我',
    friendLetter: '?',
    myId: 0
  },

  _timer: null,

  onLoad(options) {
    const friendName = decodeURIComponent(options.friendName || '好友')
    const sysInfo = wx.getSystemInfoSync()
    this.setData({ capsuleRightRpx: app.globalData.capsuleRightRpx || 180,
      navHeight: app.globalData.navHeight || 88 })
    const topH = (app.globalData.statusBarHeight || 44) + 52 + 16
    const bottomH = 72 + 32

    this.setData({
      statusBarHeight: app.globalData.statusBarHeight || 44,
      chatBodyHeight: sysInfo.windowHeight - topH - bottomH,
      friendId: options.friendId,
      friendName: friendName,
      friendLetter: friendName[0] || '?'
    })
  },

  async onShow() {
    this.setData({ nightMode: app.globalData.nightMode })

    // 确保用户信息已加载
    if (!app.globalData.userInfo || !app.globalData.userInfo.id) {
      const res = await api.getProfile().catch(() => null)
      if (res && res.code === 0 && res.data) {
        app.globalData.userInfo = res.data
      }
    }

    const u = app.globalData.userInfo || {}
    this.setData({
      myId: u.id || 0,
      myLetter: (u.nick_name || u.username || '我')[0]
    })

    this.loadMessages()
    this._startTimer()
  },

  onHide() { this._stopTimer() },
  onUnload() { this._stopTimer() },

  _startTimer() {
    this._stopTimer()
    this._timer = setInterval(() => { this.loadMessages() }, 3000)
  },

  _stopTimer() {
    if (this._timer) { clearInterval(this._timer); this._timer = null }
  },

  loadMessages() {
    const friendId = this.data.friendId
    const myId = this.data.myId

    wx.request({
      url: api.BASE_URL + '/chat/history',
      method: 'GET',
      data: { friendId: friendId },
      header: {
        'Authorization': 'Bearer ' + wx.getStorageSync('token')
      },
      success: (res) => {
        if (res.statusCode !== 200 || !res.data || res.data.code !== 0) return

        const raw = res.data.data
        if (!raw) return

        const list = []
        let lastDate = ''
        let lastTime = 0

        for (let i = 0; i < raw.length; i++) {
          const m = raw[i]
          const d = new Date(m.created_at)
          const ds = d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate()
          const ts = d.getTime()

          // 日期变化时显示时间分隔
          if (ds !== lastDate) {
            lastDate = ds
            const now = new Date()
            const hh = String(d.getHours()).padStart(2, '0')
            const mm = String(d.getMinutes()).padStart(2, '0')
            const timeStr = hh + ':' + mm
            let label = timeStr
            if (d.toDateString() !== now.toDateString()) {
              const yesterday = new Date(now)
              yesterday.setDate(yesterday.getDate() - 1)
              if (d.toDateString() === yesterday.toDateString()) {
                label = '昨天 ' + timeStr
              } else {
                label = (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + timeStr
              }
            }
            list.push({ _type: 'time', _label: label, id: 'time-' + i })
            lastTime = ts
          } else if (ts - lastTime > 2 * 60 * 1000) {
            // 同一天内超过2分钟间隔也显示时间
            const hh = String(d.getHours()).padStart(2, '0')
            const mm = String(d.getMinutes()).padStart(2, '0')
            list.push({ _type: 'time', _label: hh + ':' + mm, id: 'time-' + i })
            lastTime = ts
          }

          // 关键：用 sender_id 和 myId 比较，类型都应该是 number
          const senderId = Number(m.sender_id)
          const uid = Number(myId)
          const isMe = (senderId === uid && uid !== 0)

          list.push({
            _type: isMe ? 'me' : 'other',
            id: 'msg-' + m.id,
            content: m.content,
            _letter: isMe ? (app.globalData.userInfo.nick_name || '我')[0] : (m.sender_name || '?')[0]
          })

          lastTime = ts
        }

        const lastItem = list[list.length - 1]
        this.setData({
          messages: list,
          scrollToMsg: lastItem ? lastItem.id : ''
        })
      }
    })
  },

  onInput(e) {
    this.setData({ inputMsg: e.detail.value })
  },

  send() {
    const content = this.data.inputMsg.trim()
    if (!content) return

    this.setData({ inputMsg: '' })

    wx.request({
      url: api.BASE_URL + '/chat/send',
      method: 'POST',
      data: { receiverId: this.data.friendId, content: content, msgType: 'text' },
      header: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + wx.getStorageSync('token')
      },
      success: (res) => {
        if (res.data && res.data.code === 0) {
          setTimeout(() => { this.loadMessages() }, 300)
        } else {
          wx.showToast({ title: (res.data && res.data.msg) || '发送失败', icon: 'none' })
        }
      },
      fail: () => {
        wx.showToast({ title: '发送失败', icon: 'none' })
      }
    })
  },

  onRefresh() { this.loadMessages() },
  goBack() { wx.navigateBack() }
})
