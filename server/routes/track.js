const express = require('express')
const router = express.Router()
const pool = require('../config/db')
const auth = require('../middleware/auth')
const { broadcastTrack } = require('../realtime/sse-hub')

// 开始记录轨迹
router.post('/start', auth, async (req, res) => {
  try {
    // 检查是否已有录制中的轨迹
    const [existing] = await pool.query(
      "SELECT track_id FROM tracks WHERE user_id = ? AND status = 'recording' LIMIT 1",
      [req.user.id]
    )
    if (existing.length > 0) {
      return res.json({ code: 400, msg: '已有录制中的轨迹', data: { trackId: existing[0].track_id } })
    }

    const { name } = req.body
    const trackId = 'track_' + Date.now() + '_' + req.user.id

    await pool.query(
      'INSERT INTO tracks (track_id, user_id, name, start_time) VALUES (?, ?, ?, NOW())',
      [trackId, req.user.id, name || '轨迹 ' + new Date().toLocaleDateString('zh-CN')]
    )

    res.json({ code: 0, data: { trackId } })
  } catch (err) {
    console.error('Start track error:', err)
    res.json({ code: 500, msg: '开始记录失败' })
  }
})

// 上报轨迹点（支持批量）
router.post('/point', auth, async (req, res) => {
  try {
    const { trackId, points } = req.body
    if (!trackId || !points || !Array.isArray(points)) {
      return res.json({ code: 400, msg: '参数错误' })
    }

    // 验证轨迹归属
    const [owned] = await pool.query(
      'SELECT track_id FROM tracks WHERE track_id = ? AND user_id = ?',
      [trackId, req.user.id]
    )
    if (owned.length === 0) {
      return res.json({ code: 403, msg: '无权操作此轨迹' })
    }

    // 限制批量大小
    const batch = points.slice(0, 200)

    // 批量插入轨迹点
    const values = batch.map(p => [
      trackId,
      req.user.id,
      p.latitude,
      p.longitude,
      p.altitude || 0,
      p.speed || 0,
      p.accuracy || 0,
      new Date(p.timestamp || Date.now())
    ])

    await pool.query(
      'INSERT INTO track_points (track_id, user_id, latitude, longitude, altitude, speed, accuracy, recorded_at) VALUES ?',
      [values]
    )

    // 更新轨迹总距离（简单计算）
    res.json({ code: 0, msg: '上报成功' })

    broadcastTrack({ trackId, pointCount: points.length, userId: req.user.id })
  } catch (err) {
    console.error('Track point error:', err)
    res.json({ code: 500, msg: '上报失败' })
  }
})

// 停止并保存轨迹
router.post('/stop', auth, async (req, res) => {
  try {
    const { trackId } = req.body

    // 检查轨迹时长，不足1分钟则丢弃
    const [tracks] = await pool.query(
      'SELECT start_time FROM tracks WHERE track_id = ? AND user_id = ?',
      [trackId, req.user.id]
    )
    if (tracks.length > 0) {
      const elapsed = (Date.now() - new Date(tracks[0].start_time).getTime()) / 1000
      if (elapsed < 60) {
        await pool.query('DELETE FROM track_points WHERE track_id = ?', [trackId])
        await pool.query('DELETE FROM tracks WHERE track_id = ?', [trackId])
        return res.json({ code: 0, msg: '轨迹时长不足1分钟，已丢弃', data: { discarded: true } })
      }
    }

    // 获取轨迹点计算总距离
    const [points] = await pool.query(
      'SELECT latitude, longitude FROM track_points WHERE track_id = ? ORDER BY recorded_at',
      [trackId]
    )

    let totalDistance = 0
    for (let i = 1; i < points.length; i++) {
      totalDistance += calcDistance(
        points[i - 1].latitude, points[i - 1].longitude,
        points[i].latitude, points[i].longitude
      )
    }

    // 获取海拔数据
    const [altitudes] = await pool.query(
      'SELECT MIN(altitude) as minAlt, MAX(altitude) as maxAlt FROM track_points WHERE track_id = ?',
      [trackId]
    )

    await pool.query(
      'UPDATE tracks SET end_time = NOW(), point_count = ?, total_distance = ?, min_altitude = ?, max_altitude = ?, status = "completed" WHERE track_id = ?',
      [points.length, totalDistance.toFixed(2), altitudes[0]?.minAlt || 0, altitudes[0]?.maxAlt || 0, trackId]
    )

    res.json({ code: 0, msg: '轨迹已保存', data: { pointCount: points.length, distance: totalDistance.toFixed(2) } })
  } catch (err) {
    console.error('Stop track error:', err)
    res.json({ code: 500, msg: '保存失败' })
  }
})

// 查询当前用户是否有录制中的轨迹
router.get('/active', auth, async (req, res) => {
  try {
    const [tracks] = await pool.query(
      "SELECT track_id, name, start_time FROM tracks WHERE user_id = ? AND status = 'recording' LIMIT 1",
      [req.user.id]
    )
    if (tracks.length === 0) {
      return res.json({ code: 0, data: null })
    }
    res.json({ code: 0, data: tracks[0] })
  } catch (err) {
    console.error('Get active track error:', err)
    res.json({ code: 500, msg: '查询失败' })
  }
})

// 获取轨迹列表
router.get('/list', auth, async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1)
    const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize) || 20))
    const offset = (page - 1) * pageSize

    const [tracks] = await pool.query(
      'SELECT * FROM tracks WHERE user_id = ? ORDER BY start_time DESC LIMIT ? OFFSET ?',
      [req.user.id, parseInt(pageSize), offset]
    )

    const [count] = await pool.query(
      'SELECT COUNT(*) as total FROM tracks WHERE user_id = ?',
      [req.user.id]
    )

    res.json({ code: 0, data: { list: tracks, total: count[0].total, page: parseInt(page), pageSize: parseInt(pageSize) } })
  } catch (err) {
    res.json({ code: 500, msg: '获取失败' })
  }
})

// 获取轨迹详情（含所有轨迹点）
router.get('/:trackId', auth, async (req, res) => {
  try {
    const [tracks] = await pool.query(
      'SELECT * FROM tracks WHERE track_id = ? AND user_id = ?',
      [req.params.trackId, req.user.id]
    )

    if (tracks.length === 0) {
      return res.json({ code: 404, msg: '轨迹不存在' })
    }

    const [points] = await pool.query(
      'SELECT * FROM track_points WHERE track_id = ? ORDER BY recorded_at',
      [req.params.trackId]
    )

    res.json({ code: 0, data: { ...tracks[0], points } })
  } catch (err) {
    res.json({ code: 500, msg: '获取失败' })
  }
})

// 删除轨迹
router.delete('/:trackId', auth, async (req, res) => {
  try {
    await pool.query('DELETE FROM track_points WHERE track_id = ?', [req.params.trackId])
    await pool.query('DELETE FROM tracks WHERE track_id = ? AND user_id = ?', [req.params.trackId, req.user.id])
    res.json({ code: 0, msg: '已删除' })
  } catch (err) {
    res.json({ code: 500, msg: '删除失败' })
  }
})

// 计算两点距离（Haversine）
function calcDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

module.exports = router
