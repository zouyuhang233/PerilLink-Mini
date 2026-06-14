const express = require('express')
const router = express.Router()
const pool = require('../config/db')

// 所有注册用户列表
router.get('/all-users', async (req, res) => {
  try {
    const [users] = await pool.query(`
      SELECT u.id, u.username, u.nick_name, u.avatar_url, u.status, u.created_at,
             tm.team_id, t.name AS team_name, tm.role AS team_role,
             ul.is_active, ul.updated_at AS last_location
      FROM users u
      LEFT JOIN team_members tm ON u.id = tm.user_id
      LEFT JOIN teams t ON tm.team_id = t.id
      LEFT JOIN user_locations ul ON u.id = ul.user_id
      ORDER BY u.created_at DESC
    `)
    res.json({ code: 0, data: users })
  } catch (err) {
    console.error('Dashboard all-users error:', err)
    res.json({ code: 500, msg: '获取用户列表失败' })
  }
})

// 所有队伍列表（含成员数和在线数）
router.get('/all-teams', async (req, res) => {
  try {
    const [teams] = await pool.query(`
      SELECT t.*,
             u.nick_name AS creator_name,
             (SELECT COUNT(*) FROM team_members WHERE team_id = t.id) AS member_count,
             (SELECT COUNT(*) FROM team_members tm
              JOIN user_locations ul ON tm.user_id = ul.user_id
              WHERE tm.team_id = t.id AND ul.is_active = 1
                AND ul.updated_at > DATE_SUB(NOW(), INTERVAL 5 MINUTE)) AS online_count
      FROM teams t
      LEFT JOIN users u ON t.creator_id = u.id
      ORDER BY t.created_at DESC
    `)
    res.json({ code: 0, data: teams })
  } catch (err) {
    console.error('Dashboard all-teams error:', err)
    res.json({ code: 500, msg: '获取队伍列表失败' })
  }
})

// 全局统计
router.get('/stats', async (req, res) => {
  try {
    const [[users]] = await pool.query('SELECT COUNT(*) as cnt FROM users WHERE status = 1')
    const [[teams]] = await pool.query('SELECT COUNT(*) as cnt FROM teams')
    const [[devices]] = await pool.query('SELECT COUNT(*) as cnt FROM devices WHERE user_id IS NOT NULL')
    const [[alerts]] = await pool.query("SELECT COUNT(*) as cnt FROM alerts WHERE status = 'active'")
    const [[online]] = await pool.query('SELECT COUNT(*) as cnt FROM user_locations WHERE is_active = 1')
    const [[tracks]] = await pool.query("SELECT COUNT(*) as cnt FROM tracks WHERE status = 'recording'")

    res.json({
      code: 0,
      data: {
        totalUsers: users.cnt,
        totalTeams: teams.cnt,
        totalDevices: devices.cnt,
        activeAlerts: alerts.cnt,
        onlineUsers: online.cnt,
        activeTracks: tracks.cnt
      }
    })
  } catch (err) {
    console.error('Dashboard stats error:', err)
    res.json({ code: 500, msg: '获取统计失败' })
  }
})

// 所有在线用户位置
router.get('/all-locations', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT u.id, u.nick_name, u.username, u.avatar_url,
             ul.latitude, ul.longitude, ul.altitude, ul.speed, ul.updated_at,
             d.battery, d.device_id, d.last_report, d.is_online as device_online, d.connection_type,
             tm.team_id, t.name as team_name, tm.role as team_role
      FROM user_locations ul
      JOIN users u ON ul.user_id = u.id
      LEFT JOIN devices d ON u.id = d.user_id
      LEFT JOIN team_members tm ON u.id = tm.user_id
      LEFT JOIN teams t ON tm.team_id = t.id
      WHERE ul.is_active = 1
    `)
    res.json({ code: 0, data: rows })
  } catch (err) {
    console.error('Dashboard locations error:', err)
    res.json({ code: 500, msg: '获取位置失败' })
  }
})

// 全系统预警列表
router.get('/all-alerts', async (req, res) => {
  try {
    const { status, type, page = 1, pageSize = 100 } = req.query
    let sql = `SELECT a.*, u.nick_name, u.username
               FROM alerts a
               JOIN users u ON a.user_id = u.id`
    const params = []
    const conditions = []

    if (status) {
      conditions.push('a.status = ?')
      params.push(status)
    }
    if (type) {
      conditions.push('a.type = ?')
      params.push(type)
    }
    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ')
    }

    sql += ' ORDER BY a.created_at DESC LIMIT ? OFFSET ?'
    params.push(parseInt(pageSize), (page - 1) * pageSize)

    const [alerts] = await pool.query(sql, params)
    const [[count]] = await pool.query('SELECT COUNT(*) as total FROM alerts')

    res.json({ code: 0, data: { list: alerts, total: count.total } })
  } catch (err) {
    console.error('Dashboard alerts error:', err)
    res.json({ code: 500, msg: '获取预警失败' })
  }
})

// 所有设备状态
router.get('/all-devices', async (req, res) => {
  try {
    const [devices] = await pool.query(`
      SELECT d.*, u.nick_name, u.username
      FROM devices d
      LEFT JOIN users u ON d.user_id = u.id
      ORDER BY d.updated_at DESC
    `)
    res.json({ code: 0, data: devices })
  } catch (err) {
    console.error('Dashboard devices error:', err)
    res.json({ code: 500, msg: '获取设备失败' })
  }
})

// 所有轨迹列表
router.get('/track-list', async (req, res) => {
  try {
    const { page = 1, pageSize = 50 } = req.query
    const [tracks] = await pool.query(`
      SELECT tr.*, u.nick_name, u.username
      FROM tracks tr
      JOIN users u ON tr.user_id = u.id
      ORDER BY tr.start_time DESC
      LIMIT ? OFFSET ?
    `, [parseInt(pageSize), (page - 1) * pageSize])

    const [[count]] = await pool.query('SELECT COUNT(*) as total FROM tracks')

    res.json({ code: 0, data: { list: tracks, total: count.total } })
  } catch (err) {
    console.error('Dashboard tracks error:', err)
    res.json({ code: 500, msg: '获取轨迹失败' })
  }
})

// 轨迹详情（含轨迹点）
router.get('/track-points/:trackId', async (req, res) => {
  try {
    const [tracks] = await pool.query(
      'SELECT * FROM tracks WHERE track_id = ?', [req.params.trackId]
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
    console.error('Dashboard track detail error:', err)
    res.json({ code: 500, msg: '获取轨迹详情失败' })
  }
})

// 环境数据
router.get('/env-data', async (req, res) => {
  try {
    const [data] = await pool.query(`
      SELECT ed.*, d.name as device_name, u.nick_name
      FROM env_data ed
      LEFT JOIN devices d ON ed.device_id = d.device_id
      LEFT JOIN users u ON ed.user_id = u.id
      ORDER BY ed.recorded_at DESC
      LIMIT 50
    `)
    res.json({ code: 0, data })
  } catch (err) {
    console.error('Dashboard env error:', err)
    res.json({ code: 500, msg: '获取环境数据失败' })
  }
})

// 解除预警（管理员操作）
router.post('/resolve-alert', async (req, res) => {
  try {
    const { alertId } = req.body
    if (!alertId) {
      return res.json({ code: 400, msg: '缺少预警ID' })
    }

    await pool.query(
      "UPDATE alerts SET status = 'resolved', resolved_at = NOW() WHERE alert_id = ?",
      [alertId]
    )

    const { broadcastAlert } = require('../realtime/sse-hub')
    broadcastAlert({ alertId, status: 'resolved' })

    res.json({ code: 0, msg: '已解除' })
  } catch (err) {
    console.error('Dashboard resolve alert error:', err)
    res.json({ code: 500, msg: '解除失败' })
  }
})

module.exports = router
