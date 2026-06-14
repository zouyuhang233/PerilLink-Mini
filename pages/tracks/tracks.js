const api = require('../../utils/api')
const app = getApp()

Page({
  data: {
    nightMode: false,
    tracks: [],
    statusBarHeight: 44,
    navHeight: 88,
    capsuleRightRpx: 180
  },

  onLoad() {
    this.setData({
      statusBarHeight: app.globalData.statusBarHeight || 44,
      capsuleRightRpx: app.globalData.capsuleRightRpx || 180,
      navHeight: app.globalData.navHeight || 88
    })
  },

  goBack() {
    const pages = getCurrentPages()
    if (pages.length > 1) wx.navigateBack()
    else wx.reLaunch({ url: '/pages/index/index' })
  },

  async onShow() {
    this.setData({ nightMode: app.globalData.nightMode })
    await this._load()
  },

  async _load() {
    await app.loadTracks()
    const tracks = app.globalData.tracks || []
    this.setData({ tracks: this._proc(tracks) })
  },

  _proc(tracks) {
    return tracks.map(t => ({
      ...t,
      _dur: this._duration(t),
      _date: this._dateStr(t.start_time || t.startTime),
      _distance: t.total_distance ? (t.total_distance / 1000).toFixed(2) + ' km' : '--'
    }))
  },

  _duration(t) {
    const start = t.start_time || t.startTime
    const end = t.end_time || t.endTime
    if (!start || !end) return '--'
    const diff = Math.round((new Date(end) - new Date(start)) / 60000)
    if (diff < 60) return `${diff}分钟`
    return `${Math.floor(diff / 60)}小时${diff % 60}分钟`
  },

  _dateStr(ts) {
    if (!ts) return '--'
    const d = new Date(ts)
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  },

  deleteTrack(e) {
    const trackId = e.currentTarget.dataset.trackid
    wx.showModal({
      title: '删除轨迹', content: '确定删除这条轨迹记录？',
      confirmText: '删除',
      success: async (r) => {
        if (r.confirm) {
          await app.deleteTrack(trackId)
          await this._load()
          wx.showToast({ title: '已删除', icon: 'none' })
        }
      }
    })
  },

  viewTrack(e) {
    const trackId = e.currentTarget.dataset.trackid
    wx.navigateTo({ url: '/pages/track-detail/track-detail?trackId=' + trackId })
  }
})
