const app = getApp()

Page({
  data: {
    tracks: [],
    statusBarHeight: 44
  },

  onLoad() {
    this.setData({ statusBarHeight: app.globalData.statusBarHeight || 44 })
  },

  onShow() { this._load() },

  _load() {
    const tracks = app.globalData.tracks || []
    this.setData({ tracks: this._proc(tracks) })
  },

  _proc(tracks) {
    return tracks.map(t => ({
      ...t,
      _dur: this._duration(t),
      _date: this._dateStr(t.startTime)
    }))
  },

  _duration(t) {
    if (!t.startTime || !t.endTime) return '--'
    const diff = Math.round((new Date(t.endTime) - new Date(t.startTime)) / 60000)
    if (diff < 60) return `${diff}分钟`
    return `${Math.floor(diff / 60)}小时${diff % 60}分钟`
  },

  _dateStr(ts) {
    if (!ts) return '--'
    const d = new Date(ts)
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  },

  deleteTrack(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '删除轨迹', content: '确定删除这条轨迹记录？',
      confirmText: '删除',
      success: (r) => {
        if (r.confirm) {
          const ts = app.globalData.tracks.filter(t => t.id !== id)
          app.globalData.tracks = ts
          wx.setStorageSync('tracks', ts)
          this._load()
          wx.showToast({ title: '已删除', icon: 'none' })
        }
      }
    })
  }
})
