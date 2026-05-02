const app = getApp()

Page({
  data: {
    alerts: [],
    filterType: 'all',
    filters: [
      { key: 'all', label: '全部' },
      { key: 'active', label: '未处理' },
      { key: 'resolved', label: '已解除' }
    ],
    statusBarHeight: 44
  },

  onLoad() {
    this.setData({ statusBarHeight: app.globalData.statusBarHeight || 44 })
  },

  onShow() { this.loadAlerts() },

  loadAlerts() {
    const alerts = app.globalData.alerts || []
    this.setData({ alerts: this._processAlerts(this._filterAlerts(alerts, this.data.filterType)) })
  },

  _filterAlerts(alerts, type) {
    if (type === 'all') return alerts
    return alerts.filter(a => a.status === type)
  },

  _processAlerts(alerts) {
    const icons = { fall: '⬇', slip: '⚠', drown: '~', stray: '◉', help: 'SOS' }
    const names = { fall: '跌落', slip: '滑坠', drown: '溺水倾向', stray: '掉队', help: '求助' }
    return alerts.map(a => ({
      ...a,
      _icon: icons[a.type] || '⚠',
      _typeName: names[a.type] || '未知',
      _timeStr: this._formatTime(a.timestamp)
    }))
  },

  _formatTime(ts) {
    if (!ts) return '--'
    const d = new Date(ts), now = new Date()
    const diff = Math.round((now - d) / 60000)
    if (diff < 1) return '刚刚'
    if (diff < 60) return `${diff}分钟前`
    if (diff < 1440) return `${Math.floor(diff / 60)}小时前`
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  },

  onFilterChange(e) {
    this.setData({ filterType: e.currentTarget.dataset.type })
    this.loadAlerts()
  },

  resolveAlert(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '确认解除',
      content: '险情是否已处理完毕？',
      confirmText: '解除',
      success: (r) => {
        if (r.confirm) {
          app.resolveAlert(id)
          this.loadAlerts()
          wx.showToast({ title: '预警已解除', icon: 'none' })
        }
      }
    })
  },

  onAlertTap(e) {
    const id = e.currentTarget.dataset.id
    const alert = this.data.alerts.find(a => a.id === id)
    if (alert && alert.status === 'active') this.resolveAlert(e)
  },

  clearAll() {
    wx.showModal({
      title: '清除记录', content: '清除所有预警记录？',
      confirmText: '清除',
      success: (r) => {
        if (r.confirm) {
          app.globalData.alerts = []
          wx.setStorageSync('alerts', [])
          this.loadAlerts()
          wx.showToast({ title: '已清除', icon: 'none' })
        }
      }
    })
  }
})
