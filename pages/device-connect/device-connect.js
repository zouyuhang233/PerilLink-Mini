const app = getApp()

Page({
  data: {
    scanning: false,
    devices: [],
    statusBarHeight: 44
  },

  onLoad() {
    this.setData({ statusBarHeight: app.globalData.statusBarHeight || 44 })
  },

  onShow() { this.initBluetooth() },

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

  connectDevice(e) {
    const device = e.currentTarget.dataset.device
    wx.showLoading({ title: '连接中...', mask: true })
    wx.createBLEConnection({
      deviceId: device.deviceId,
      success: () => {
        app.setDevice({ name: device.name, deviceId: device.deviceId, connectedAt: new Date().toISOString() })
        wx.hideLoading()
        wx.showToast({ title: '连接成功', icon: 'success' })
        setTimeout(() => wx.navigateBack(), 1000)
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

  onUnload() { this.stopScan() }
})
