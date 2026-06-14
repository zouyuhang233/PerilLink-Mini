const api = require('../../utils/api')
const app = getApp()

Page({
  data: {
    nightMode: false,
    statusBarHeight: 44,
    navHeight: 88,
    capsuleRightRpx: 180,
    trackId: '',
    track: null,
    points: [],
    polyline: [],
    markers: [],
    latitude: 30,
    longitude: 114,
    distance: '',
    duration: '',
    pointCount: 0,
    loaded: false,
    weather: null
  },

  onLoad(options) {
    this.setData({
      statusBarHeight: app.globalData.statusBarHeight || 44,
      capsuleRightRpx: app.globalData.capsuleRightRpx || 180,
      navHeight: app.globalData.navHeight || 88,
      trackId: options.trackId || ''
    })
  },

  async onShow() {
    this.setData({ nightMode: app.globalData.nightMode })
    if (this.data.trackId) {
      await this.loadTrack()
    }
  },

  async loadTrack() {
    const res = await api.getTrackDetail(this.data.trackId)
    if (res.code !== 0 || !res.data) {
      wx.showToast({ title: '轨迹加载失败', icon: 'none' })
      return
    }

    const track = res.data
    const points = (track.points || []).map(p => ({
      latitude: p.latitude,
      longitude: p.longitude,
      altitude: p.altitude,
      speed: p.speed,
      time: p.recorded_at
    }))

    // 构建地图路线
    const polyline = points.length > 0 ? [{
      points: points.map(p => ({ latitude: p.latitude, longitude: p.longitude })),
      color: '#1A3A5C',
      width: 4,
      arrowLine: true
    }] : []

    // 起点和终点标记
    const markers = []
    if (points.length > 0) {
      markers.push({
        id: 0,
        latitude: points[0].latitude,
        longitude: points[0].longitude,
        callout: { content: '起点', display: 'ALWAYS', padding: 5, borderRadius: 4, bgColor: '#1A3A5C', color: '#fff', fontSize: 12 }
      })
      if (points.length > 1) {
        markers.push({
          id: 1,
          latitude: points[points.length - 1].latitude,
          longitude: points[points.length - 1].longitude,
          callout: { content: '终点', display: 'ALWAYS', padding: 5, borderRadius: 4, bgColor: '#E53935', color: '#fff', fontSize: 12 }
        })
      }
    }

    // 计算距离和时长
    const dist = track.total_distance ? (track.total_distance / 1000).toFixed(2) + ' km' : '--'
    let dur = '--'
    if (track.start_time && track.end_time) {
      const diff = Math.round((new Date(track.end_time) - new Date(track.start_time)) / 60000)
      if (diff < 60) dur = diff + ' 分钟'
      else dur = Math.floor(diff / 60) + ' 小时 ' + (diff % 60) + ' 分钟'
    }

    // 地图中心点
    let lat = 30, lng = 114
    if (points.length > 0) {
      lat = points[0].latitude
      lng = points[0].longitude
    }

    this.setData({
      track,
      points,
      polyline,
      markers,
      latitude: lat,
      longitude: lng,
      distance: dist,
      duration: dur,
      pointCount: points.length,
      loaded: true
    })

    // 加载天气信息
    this._loadWeather(lng, lat)
  },

  async _loadWeather(lng, lat) {
    try {
      const geo = await api.reverseGeocode(lat, lng)
      if (geo && geo.addressComponent) {
        const city = geo.addressComponent.city || geo.addressComponent.province
        if (city) {
          const weather = await api.getWeather(city)
          if (weather) {
            this.setData({ weather })
          }
        }
      }
    } catch (e) { /* ignore */ }
  },

  goBack() {
    wx.navigateBack()
  }
})
