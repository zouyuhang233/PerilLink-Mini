const api = require('../../utils/api')
const app = getApp()

// OneNet 云平台配置（与 device-connect 页面同步）
const ONENET_DEFAULT = {
  productId: '55K1JY2Wwg',
  deviceName: 'PerilLink_onenet',
  token: 'version=2018-10-31&res=products%2F55K1JY2Wwg%2Fdevices%2FPerilLink_onenet&et=1812503220&method=md5&sign=kiryYfnNhveAGB%2BONL6pSA%3D%3D'
}

Page({
  data: {
    userInfo: null,
    greeting: '',
    deviceConnected: false,
    deviceName: '',
    teamCount: 0,
    activeAlerts: 0,
    stats: { totalTracks: 0, totalAlerts: 0 },
    nightMode: false,
    statusBarHeight: 44,
    navHeight: 88,
    bottomSafe: 0,
    capsuleRightRpx: 180,
    battery: 85,
    showActions: false,
    cloudConnected: false,
    cloudOffline: false,
    envData: {
      temperature: '--',
      humidity: '--',
      altitude: '--',
      oxygen: '--'
    }
  },

  _cloudTimer: null,

  async onShow() {
    if (!app.globalData.isLoggedIn) {
      wx.reLaunch({ url: '/pages/login/login' })
      return
    }
    await this.loadData()

    // 验证云平台连接状态
    if (app.globalData.cloudConnected) {
      await this._validateCloudConnection()
    }
  },

  // 验证云平台连接是否有效
  async _validateCloudConnection() {
    try {
      const realData = await this._fetchCloudDataOnce()
      if (realData && (realData.temperature != null || realData.humidity != null)) {
        // 设备在线
        this.setData({
          cloudConnected: true,
          cloudOffline: false,
          envData: {
            temperature: realData.temperature || this.data.envData.temperature,
            humidity: realData.humidity || this.data.envData.humidity,
            altitude: realData.altitude || this.data.envData.altitude,
            oxygen: this.data.envData.oxygen
          }
        })
        app.globalData.cloudOffline = false
        this._startCloudPolling()
      } else {
        // 设备不在线
        this._setCloudOffline()
      }
    } catch (err) {
      this._setCloudOffline()
    }
  },

  // 设置云平台离线
  _setCloudOffline() {
    this._offlineCount = 3
    this.setData({
      cloudConnected: false,
      cloudOffline: false
    })
    app.globalData.cloudConnected = false
    app.globalData.cloudOffline = false
    this._stopCloudPolling()
  },

  // 单次获取数据（不更新状态）
  _fetchCloudDataOnce() {
    return new Promise((resolve, reject) => {
      const productId = ONENET_DEFAULT.productId
      const deviceName = ONENET_DEFAULT.deviceName
      const token = ONENET_DEFAULT.token

      wx.request({
        url: `https://iot-api.heclouds.com/thingmodel/query-device-property?product_id=${productId}&device_name=${deviceName}`,
        method: 'GET',
        header: { 'Authorization': token },
        success: (res) => {
          console.log('OneNet Response:', JSON.stringify(res.data))

          if (res.statusCode === 200 && res.data && res.data.code === 0) {
            const params = res.data.data || []
            const data = {}
            let hasFreshValue = false
            const now = Date.now()
            const FRESH_THRESHOLD = 2 * 60 * 1000  // 2分钟内

            params.forEach(item => {
              const val = item.value
              const time = item.time ? new Date(item.time).getTime() : 0
              const isFresh = (now - time) < FRESH_THRESHOLD

              if (val != null && val !== '' && isFresh) {
                hasFreshValue = true
              }

              if (item.identifier === 'tempe' || item.identifier === 'temperature') data.temperature = val
              else if (item.identifier === 'humidity') data.humidity = val
              else if (item.identifier === 'altitude') data.altitude = val
              else if (item.identifier === 'battery') data.battery = val
            })

            console.log('hasFreshValue:', hasFreshValue, 'params:', params.length)
            resolve(hasFreshValue ? data : null)
          } else {
            reject(new Error('API Error'))
          }
        },
        fail: (err) => reject(err)
      })
    })
  },

  onHide() {
    this._stopCloudPolling()
  },

  onUnload() {
    this._stopCloudPolling()
  },

  onLoad() {
    this.setData({
      statusBarHeight: app.globalData.statusBarHeight || 44,
      bottomSafe: app.globalData.bottomSafe || 0,
      capsuleRightRpx: app.globalData.capsuleRightRpx || 180,
      navHeight: app.globalData.navHeight || 88
    })
  },

  _offlineCount: 0,

  // 轮询获取数据
  _fetchCloudData() {
    if (!this.data.cloudConnected) return

    this._fetchCloudDataOnce().then(data => {
      if (data && (data.temperature != null || data.humidity != null)) {
        this._offlineCount = 0
        this.setData({
          cloudOffline: false,
          envData: {
            temperature: data.temperature || this.data.envData.temperature,
            humidity: data.humidity || this.data.envData.humidity,
            altitude: data.altitude || this.data.envData.altitude,
            oxygen: this.data.envData.oxygen
          }
        })
        app.globalData.envData = this.data.envData
        app.globalData.cloudOffline = false
      } else {
        this._handleOffline()
      }
    }).catch(() => {
      this._handleOffline()
    })
  },

  // 处理离线状态
  _handleOffline() {
    this._offlineCount++
    console.log('Offline count:', this._offlineCount)
    if (this._offlineCount >= 2) {
      // 连续2次失败，标记为离线并断开连接
      this.setData({
        cloudConnected: false,
        cloudOffline: false
      })
      app.globalData.cloudConnected = false
      app.globalData.cloudOffline = false
      this._stopCloudPolling()
    } else {
      this.setData({ cloudOffline: true })
      app.globalData.cloudOffline = true
    }
  },

  // 启动云平台数据轮询（每 10 秒）
  _startCloudPolling() {
    this._stopCloudPolling()
    if (!this.data.cloudConnected) return

    this._fetchCloudData()
    this._cloudTimer = setInterval(() => {
      // 如果已标记离线，停止轮询
      if (!this.data.cloudConnected || this.data.cloudOffline) {
        this._stopCloudPolling()
        return
      }
      this._fetchCloudData()
    }, 10000)
  },

  // 停止轮询
  _stopCloudPolling() {
    if (this._cloudTimer) {
      clearInterval(this._cloudTimer)
      this._cloudTimer = null
    }
  },


  async loadData() {
    await Promise.all([
      app.loadDeviceInfo(),
      app.loadAlerts(),
      app.loadTracks(),
      app.loadTeamMembers()
    ])

    const di = app.globalData.deviceInfo
    const alerts = app.globalData.alerts || []
    const tracks = app.globalData.tracks || []
    const u = app.globalData.userInfo || {}
    const nick = u.nick_name || u.nickName || '登山者'
    const connected = app.globalData.deviceConnected
    const cloudOn = app.globalData.cloudConnected && !app.globalData.cloudOffline
    // 电量仅在连接云平台或蓝牙设备时显示
    const battery = (connected || cloudOn) ? ((di && di.battery != null) ? di.battery : '--') : '--'

    this.setData({
      nightMode: app.globalData.nightMode,
      userInfo: u,
      _nickName: nick,
      _avatarLetter: nick ? nick[0] : '?',
      _avatarUrl: u.avatar_url || u.avatarUrl || '',
      deviceConnected: connected,
      cloudConnected: app.globalData.cloudConnected || false,
      cloudOffline: app.globalData.cloudOffline || false,
      deviceName: di ? di.name || di.device_name || '穹脊守望者' : '',
      teamCount: (app.globalData.teamMembers || []).length,
      activeAlerts: alerts.filter(a => a.status === 'active').length,
      greeting: this._greeting(),
      stats: { totalTracks: tracks.length, totalAlerts: alerts.length },
      battery: battery
    })
  },

  _greeting() {
    const h = new Date().getHours()
    if (h < 6) return '夜深'
    if (h < 9) return '早安'
    if (h < 12) return '上午好'
    if (h < 14) return '中午好'
    if (h < 18) return '下午好'
    return '傍晚好'
  },

  navigateTo(e) { wx.navigateTo({ url: e.currentTarget.dataset.url }) },

  toggleActions() {
    this.setData({ showActions: !this.data.showActions })
  },

  onDeviceTap() {
    wx.navigateTo({
      url: this.data.deviceConnected ? '/pages/device/device' : '/pages/device-connect/device-connect'
    })
  }
})
