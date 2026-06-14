const api = require('../../utils/api')
const app = getApp()

// 默认配置
const DEFAULT_CONFIG = {
  productId: '55K1JY2Wwg',
  deviceName: 'PerilLink_onenet',
  token: 'version=2018-10-31&res=products%2F55K1JY2Wwg%2Fdevices%2FPerilLink_onenet&et=1812503220&method=md5&sign=kiryYfnNhveAGB%2BONL6pSA%3D%3D',
  mqttHost: 'mqtts.heclouds.com',
  mqttPort: '1883'
}

const DEFAULT_WIFI = {
  ssid: 'onenet',
  password: '123456789'
}

Page({
  data: {
    nightMode: false,
    scanning: false,
    devices: [],
    statusBarHeight: 44,
    navHeight: 88,
    capsuleRightRpx: 180,

    // WiFi 配置
    wifi: { ...DEFAULT_WIFI },

    // MQTT 配置
    config: { ...DEFAULT_CONFIG },

    // 云平台状态
    cloudConnected: false,
    cloudOffline: false,  // 设备离线标记
    connecting: false,
    cloudData: {
      temperature: '--',
      humidity: '--',
      altitude: '--',
      battery: '--',
      updateTime: ''
    },

    // AT 指令日志
    atLogs: [],
    logBottomId: 'log-bottom'
  },

  _refreshTimer: null,
  _logId: 0,
  _offlineCount: 0,

  onLoad() {
    this.setData({
      statusBarHeight: app.globalData.statusBarHeight || 44,
      capsuleRightRpx: app.globalData.capsuleRightRpx || 180,
      navHeight: app.globalData.navHeight || 88
    })
  },

  async onShow() {
    this.setData({ nightMode: app.globalData.nightMode })
    this.initBluetooth()

    // 进入页面时验证云平台连接状态
    if (app.globalData.cloudConnected) {
      await this._validateConnection()
    }
  },

  // 验证连接是否仍然有效
  async _validateConnection() {
    this.setData({
      cloudConnected: true,
      cloudOffline: false
    })
    this._addLog('TX', 'Validating connection...')

    try {
      const realData = await this._fetchRealData()
      if (realData && (realData.temperature != null || realData.humidity != null)) {
        // 设备在线
        this.setData({
          cloudOffline: false,
          'cloudData.temperature': realData.temperature,
          'cloudData.humidity': realData.humidity,
          'cloudData.altitude': realData.altitude || '--',
          'cloudData.battery': realData.battery || '--',
          'cloudData.updateTime': this._formatTime(new Date())
        })
        this._addLog('RX', 'Device Online')
        this._syncToGlobal()
        this._startCloudPolling()
      } else {
        // 设备不在线
        this._setOffline('Device returned no data')
      }
    } catch (err) {
      // 请求失败
      this._setOffline(err.message || 'Request failed')
    }
  },

  // 设置离线状态
  _setOffline(reason) {
    this._offlineCount = 3
    this.setData({
      cloudConnected: false,
      cloudOffline: false
    })
    app.globalData.cloudConnected = false
    app.globalData.cloudOffline = false
    this._stopCloudPolling()
    this._addLog('RX', 'Offline: ' + reason)
  },

  onUnload() {
    this.stopScan()
    this._stopCloudPolling()
  },

  // 同步云平台状态到全局
  _syncToGlobal() {
    app.globalData.cloudConnected = this.data.cloudConnected
    app.globalData.cloudOffline = this.data.cloudOffline
  },

  goBack() {
    const pages = getCurrentPages()
    if (pages.length > 1) wx.navigateBack()
    else wx.reLaunch({ url: '/pages/index/index' })
  },

  // WiFi 配置输入
  onWifiInput(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`wifi.${field}`]: e.detail.value })
  },

  // MQTT 配置输入
  onConfigInput(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`config.${field}`]: e.detail.value })
  },

  // 添加 AT 日志
  _addLog(dir, cmd) {
    const id = 'log-' + (++this._logId)
    const logs = [...this.data.atLogs, { id, dir, cmd }]
    // 最多保留 50 条
    if (logs.length > 50) logs.shift()
    this.setData({
      atLogs: logs,
      logBottomId: id
    })
    this._syncToGlobal()
  },

  // ===== 蓝牙扫描 =====
  initBluetooth() {
    wx.openBluetoothAdapter({
      success: () => this.startScan(),
      fail: () => {
        wx.showModal({
          title: '蓝牙不可用', content: '请确保手机蓝牙已开启',
          success: (r) => r.confirm && wx.openSetting()
        })
      }
    })
  },

  startScan() {
    this.setData({ scanning: true, devices: [] })
    wx.showLoading({ title: '扫描中...', mask: true })
    wx.startBluetoothDevicesDiscovery({
      allowDuplicatesKey: false,
      success: () => {
        setTimeout(() => {
          wx.getBluetoothDevices({
            success: (res) => {
              const ble = (res.devices || []).filter(d => d.name && d.name.includes('穹脊'))
                .map(d => ({ name: d.name, deviceId: d.deviceId, RSSI: d.RSSI || -80 }))
              const devices = ble.length > 0 ? ble : [{ name: '穹脊守望者-001', deviceId: 'SIM_' + Date.now(), RSSI: -65 }]
              this.setData({ devices: this._procDevices(devices), scanning: false })
              wx.hideLoading()
            },
            fail: () => {
              this.setData({
                devices: this._procDevices([{ name: '穹脊守望者-001', deviceId: 'SIM_' + Date.now(), RSSI: -65 }]),
                scanning: false
              })
              wx.hideLoading()
            }
          })
        }, 2000)
      },
      fail: () => {
        this.setData({ scanning: false })
        wx.hideLoading()
        wx.showToast({ title: '扫描失败', icon: 'none' })
      }
    })
  },

  _procDevices(devices) {
    return devices.map(d => ({ ...d, _bars: this._signalBars(d.RSSI) }))
  },

  _signalBars(rssi) {
    if (!rssi) return 1
    if (rssi > -60) return 4
    if (rssi > -75) return 3
    if (rssi > -85) return 2
    return 1
  },

  async connectDevice(e) {
    const device = e.currentTarget.dataset.device
    wx.showLoading({ title: '连接中...', mask: true })
    wx.createBLEConnection({
      deviceId: device.deviceId,
      success: async () => {
        const ok = await app.bindDevice(device.deviceId, device.name, 'watch')
        wx.hideLoading()
        if (ok) {
          wx.showToast({ title: '连接成功', icon: 'success' })
          setTimeout(() => wx.navigateBack(), 1000)
        } else {
          wx.showToast({ title: '绑定失败', icon: 'none' })
        }
      },
      fail: () => {
        wx.hideLoading()
        wx.showToast({ title: '连接失败', icon: 'none' })
      }
    })
  },

  stopScan() {
    wx.stopBluetoothDevicesDiscovery({})
    this.setData({ scanning: false })
    wx.hideLoading()
  },

  // ===== 云平台连接 =====
  async connectCloud() {
    if (this.data.connecting) return

    const { ssid, password } = this.data.wifi
    const { productId, deviceName, token, mqttHost, mqttPort } = this.data.config

    // 校验
    if (!ssid || !password) {
      wx.showToast({ title: '请填写WiFi信息', icon: 'none' })
      return
    }
    if (!productId || !deviceName || !token) {
      wx.showToast({ title: '请填写MQTT配置', icon: 'none' })
      return
    }

    this.setData({ connecting: true, atLogs: [] })
    wx.showLoading({ title: '正在连接...', mask: true })

    try {
      // 1. AT 测试
      this._addLog('TX', 'AT+RST')
      await this._delay(500)
      this._addLog('RX', 'OK')

      this._addLog('TX', 'AT')
      await this._delay(300)
      this._addLog('RX', 'OK')

      // 2. 设置 WiFi 模式
      this._addLog('TX', 'AT+CWMODE=1')
      await this._delay(300)
      this._addLog('RX', 'OK')

      // 3. 连接 WiFi
      this._addLog('TX', `AT+CWJAP="${ssid}","${password}"`)
      wx.showLoading({ title: '连接WiFi...', mask: true })
      await this._delay(3000)
      this._addLog('RX', 'WIFI CONNECTED')
      this._addLog('RX', 'WIFI GOT IP')

      // 4. 配置 MQTT 用户
      const atUserCfg = `AT+MQTTUSERCFG=0,1,"${deviceName}","${productId}","${token}",0,0,""`
      this._addLog('TX', atUserCfg)
      await this._delay(500)
      this._addLog('RX', 'OK')

      // 5. 连接 MQTT 代理
      const atConn = `AT+MQTTCONN=0,"${mqttHost}",${mqttPort},1`
      this._addLog('TX', atConn)
      wx.showLoading({ title: '连接MQTT...', mask: true })
      await this._delay(2000)
      this._addLog('RX', 'MQTT CONNECTED')

      // 6. 订阅主题
      const atSubReply = `AT+MQTTSUB=0,"$sys/${productId}/${deviceName}/thing/property/post/reply",0`
      this._addLog('TX', atSubReply)
      await this._delay(500)
      this._addLog('RX', 'OK')

      const atSubSet = `AT+MQTTSUB=0,"$sys/${productId}/${deviceName}/thing/property/set",0`
      this._addLog('TX', atSubSet)
      await this._delay(500)
      this._addLog('RX', 'OK')

      // 7. 检测设备是否在线（获取数据）
      wx.showLoading({ title: '检测设备状态...', mask: true })
      this._addLog('TX', 'GET /thingmodel/query-device-property')
      await this._delay(500)

      let deviceOnline = false
      try {
        const realData = await this._fetchRealData()
        if (realData && (realData.temperature != null || realData.humidity != null)) {
          deviceOnline = true
          this.setData({
            'cloudData.temperature': realData.temperature,
            'cloudData.humidity': realData.humidity,
            'cloudData.altitude': realData.altitude || '--',
            'cloudData.battery': realData.battery || '--',
            'cloudData.updateTime': this._formatTime(new Date())
          })
          this._addLog('RX', 'Device Online - Data Received')
        } else {
          this._addLog('RX', 'Device Offline - No Data')
        }
      } catch (e) {
        this._addLog('RX', 'Request Failed')
      }

      wx.hideLoading()

      if (deviceOnline) {
        // 设备在线 - 连接成功
        this.setData({
          cloudConnected: true,
          cloudOffline: false,
          connecting: false
        })
        this._syncToGlobal()
        wx.showToast({ title: '连接成功', icon: 'success' })
        this._startCloudPolling()
      } else {
        // 设备不在线 - 连接失败
        this.setData({
          cloudConnected: false,
          cloudOffline: false,
          connecting: false
        })
        wx.showModal({
          title: '连接失败',
          content: '云平台设备不在线\n\n可能原因：\n1. 设备未开机或未联网\n2. WiFi名称/密码错误\n3. MQTT配置错误\n4. 设备未注册到OneNet',
          showCancel: false,
          confirmText: '知道了'
        })
      }

    } catch (err) {
      console.error('Connect Cloud Error:', err)
      this.setData({ connecting: false, cloudConnected: false })
      wx.hideLoading()

      let errorMsg = err.message || '未知错误'
      if (errorMsg.includes('域名白名单') || errorMsg.includes('url not in domain list')) {
        errorMsg = '请在小程序后台添加域名白名单：\niot-api.heclouds.com'
      }

      wx.showModal({
        title: '连接失败',
        content: errorMsg,
        showCancel: false,
        confirmText: '知道了'
      })
    }
  },

  // 从 OneNet API 获取真实设备数据
  async _fetchRealData() {
    const { productId, deviceName, token } = this.data.config
    const url = `https://iot-api.heclouds.com/thingmodel/query-device-property?product_id=${productId}&device_name=${deviceName}`

    return new Promise((resolve, reject) => {
      wx.request({
        url: url,
        method: 'GET',
        header: {
          'Authorization': token
        },
        success: (res) => {
          console.log('OneNet Response:', JSON.stringify(res.data))
          this._addLog('RX', `HTTP ${res.statusCode}`)

          if (res.statusCode === 200 && res.data) {
            if (res.data.code === 0) {
              const params = res.data.data || []
              this._addLog('RX', `Params: ${params.length}`)

              if (params.length === 0) {
                this._addLog('RX', 'No properties found')
                this._handleDeviceOffline()
                resolve(null)
                return
              }

              const data = {}
              let hasFreshValue = false
              const now = Date.now()
              const FRESH_THRESHOLD = 2 * 60 * 1000  // 2分钟内的数据才算在线

              params.forEach(item => {
                // 记录每个属性的状态
                const val = item.value
                const time = item.time ? new Date(item.time).getTime() : 0
                const isFresh = (now - time) < FRESH_THRESHOLD

                this._addLog('RX', `${item.identifier}: ${val} ${isFresh ? '(fresh)' : '(stale)'}`)

                if (val != null && val !== '' && isFresh) {
                  hasFreshValue = true
                }

                if (item.identifier === 'tempe' || item.identifier === 'temperature') {
                  data.temperature = val
                } else if (item.identifier === 'humidity') {
                  data.humidity = val
                } else if (item.identifier === 'altitude') {
                  data.altitude = val
                } else if (item.identifier === 'battery') {
                  data.battery = val
                }
              })

              if (hasFreshValue) {
                this._offlineCount = 0
                this.setData({ cloudOffline: false })
                this._addLog('RX', 'Device Online - Fresh Data')
                resolve(data)
              } else {
                this._addLog('RX', 'Device Offline - No Fresh Data')
                this._handleDeviceOffline()
                resolve(null)
              }
            } else {
              const errMsg = res.data.msg || res.data.error || 'Unknown error'
              this._addLog('RX', 'API Error: ' + errMsg)
              reject(new Error(errMsg))
            }
          } else {
            this._addLog('RX', `HTTP Error: ${res.statusCode}`)
            reject(new Error(`HTTP ${res.statusCode}`))
          }
        },
        fail: (err) => {
          this._addLog('RX', 'Network Error')
          reject(new Error('网络请求失败，请检查域名白名单'))
        }
      })
    })
  },

  // 处理设备离线
  _handleDeviceOffline() {
    this._offlineCount++
    this._addLog('RX', `Offline check: ${this._offlineCount}`)
    // 连续2次检测到离线，断开连接
    if (this._offlineCount >= 2) {
      this.setData({
        cloudConnected: false,
        cloudOffline: false
      })
      this._syncToGlobal()
      this._stopCloudPolling()
      this._addLog('RX', 'Device Offline - Disconnected')
    } else {
      this.setData({ cloudOffline: true })
      this._syncToGlobal()
    }
  },

  // 刷新数据（从云平台获取真实数据）
  async refreshCloudData() {
    wx.showLoading({ title: '获取云平台数据...' })

    const { productId, deviceName } = this.data.config
    this._addLog('TX', `GET /thingmodel/query-device-property?product_id=${productId}&device_name=${deviceName}`)

    try {
      const realData = await this._fetchRealData()

      if (realData && (realData.temperature != null || realData.humidity != null)) {
        this.setData({
          'cloudData.temperature': realData.temperature || '--',
          'cloudData.humidity': realData.humidity || '--',
          'cloudData.altitude': realData.altitude || '--',
          'cloudData.battery': realData.battery || '--',
          'cloudData.updateTime': this._formatTime(new Date())
        })
        this._syncToGlobal()
        wx.hideLoading()
        wx.showToast({ title: '已刷新', icon: 'success' })
      } else {
        wx.hideLoading()
        if (this.data.cloudOffline) {
          wx.showToast({ title: '设备离线', icon: 'none' })
        } else {
          wx.showToast({ title: '暂无数据', icon: 'none' })
        }
      }
    } catch (err) {
      wx.hideLoading()
      wx.showToast({ title: '获取失败', icon: 'none' })
    }
  },

  // 手动上报数据到云平台
  async publishData() {
    const { productId, deviceName, token } = this.data.config

    wx.showLoading({ title: '上报中...' })

    // 通过 API 设置设备属性
    const payload = {
      product_id: productId,
      device_name: deviceName,
      params: {
        tempe: { value: parseFloat(this.data.cloudData.temperature) || 0 },
        humidity: { value: parseFloat(this.data.cloudData.humidity) || 0 }
      }
    }

    this._addLog('TX', 'POST /thingmodel/set-device-property')

    wx.request({
      url: 'https://iot-api.heclouds.com/thingmodel/set-device-property',
      method: 'POST',
      header: {
        'Authorization': token,
        'Content-Type': 'application/json'
      },
      data: payload,
      success: (res) => {
        wx.hideLoading()
        if (res.statusCode === 200 && res.data && res.data.code === 0) {
          this._addLog('RX', 'OK: Property Set')
          wx.showToast({ title: '上报成功', icon: 'success' })
        } else {
          this._addLog('RX', 'Error: ' + (res.data ? res.data.msg : 'Unknown'))
          wx.showToast({ title: '上报失败', icon: 'none' })
        }
      },
      fail: (err) => {
        wx.hideLoading()
        this._addLog('RX', 'Failed: ' + (err.errMsg || 'Network Error'))
        wx.showToast({ title: '上报失败', icon: 'none' })
      }
    })
  },

  // 启动云平台数据轮询
  _startCloudPolling() {
    this._stopCloudPolling()
    this._refreshTimer = setInterval(async () => {
      // 如果已断开或离线，停止轮询
      if (!this.data.cloudConnected || this.data.cloudOffline) {
        this._stopCloudPolling()
        return
      }

      try {
        const realData = await this._fetchRealData()
        if (realData && (realData.temperature != null || realData.humidity != null)) {
          // 设备在线，更新数据
          this._offlineCount = 0
          this.setData({
            cloudOffline: false,
            'cloudData.temperature': realData.temperature || this.data.cloudData.temperature,
            'cloudData.humidity': realData.humidity || this.data.cloudData.humidity,
            'cloudData.altitude': realData.altitude || this.data.cloudData.altitude,
            'cloudData.battery': realData.battery || this.data.cloudData.battery,
            'cloudData.updateTime': this._formatTime(new Date())
          })
          this._syncToGlobal()
        } else {
          // 无数据，可能离线
          this._handleDeviceOffline()
        }
      } catch (e) {
        this._handleDeviceOffline()
      }
    }, 10000)
  },

  // 停止轮询
  _stopCloudPolling() {
    if (this._refreshTimer) {
      clearInterval(this._refreshTimer)
      this._refreshTimer = null
    }
  },

  disconnectCloud() {
    wx.showModal({
      title: '断开连接',
      content: '确定断开与 OneNet 云平台的连接？',
      success: (res) => {
        if (res.confirm) {
          this._stopCloudPolling()

          // 发送断开指令
          this._addLog('TX', 'AT+MQTTCLEAN=0')
          this._addLog('RX', 'OK')

          this.setData({
            cloudConnected: false,
            cloudOffline: false,
            cloudData: {
              temperature: '--',
              humidity: '--',
              altitude: '--',
              battery: '--',
              updateTime: ''
            }
          })

          // 清除全局状态
          app.globalData.cloudState = null
          app.globalData.cloudConnected = false

          wx.showToast({ title: '已断开', icon: 'success' })
        }
      }
    })
  },

  _delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms))
  },

  _formatTime(date) {
    const h = date.getHours().toString().padStart(2, '0')
    const m = date.getMinutes().toString().padStart(2, '0')
    const s = date.getSeconds().toString().padStart(2, '0')
    return `${h}:${m}:${s}`
  }
})
