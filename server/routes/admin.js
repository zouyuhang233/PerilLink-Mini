const express = require('express')
const router = express.Router()
const crypto = require('crypto')
const pool = require('../config/db')
const adminAuth = require('../middleware/adminAuth')

// ============ 工具函数 ============

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':')
  if (!salt || !hash) return false
  const verify = crypto.scryptSync(password, salt, 64).toString('hex')
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(verify, 'hex'))
}

// ============ 认证 ============

// 管理员登录
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body
    if (!username || !password) {
      return res.json({ code: 400, msg: '请输入账号和密码' })
    }

    const [admins] = await pool.query('SELECT * FROM admins WHERE username = ?', [username])
    if (admins.length === 0) {
      return res.json({ code: 400, msg: '账号或密码错误' })
    }

    const admin = admins[0]
    if (admin.status !== 1) {
      return res.json({ code: 400, msg: '账号已被禁用' })
    }

    if (!verifyPassword(password, admin.password)) {
      return res.json({ code: 400, msg: '账号或密码错误' })
    }

    const token = crypto.randomBytes(32).toString('hex')
    await pool.query('UPDATE admins SET token = ?, last_login = NOW() WHERE id = ?', [token, admin.id])

    res.json({
      code: 0,
      data: {
        token,
        admin: {
          id: admin.id,
          username: admin.username,
          nick_name: admin.nick_name,
          role: admin.role
        }
      }
    })
  } catch (err) {
    console.error('Admin login error:', err)
    res.json({ code: 500, msg: '登录失败' })
  }
})

// 管理员登出
router.post('/logout', adminAuth, async (req, res) => {
  try {
    await pool.query('UPDATE admins SET token = NULL WHERE id = ?', [req.admin.id])
    res.json({ code: 0, msg: '已退出' })
  } catch (err) {
    res.json({ code: 500, msg: '退出失败' })
  }
})

// 获取管理员信息
router.get('/profile', adminAuth, async (req, res) => {
  res.json({
    code: 0,
    data: {
      id: req.admin.id,
      username: req.admin.username,
      nick_name: req.admin.nick_name,
      role: req.admin.role,
      last_login: req.admin.last_login
    }
  })
})

// ============ 统计 ============

// 全局统计
router.get('/stats', async (req, res) => {
  try {
    const [[users]] = await pool.query('SELECT COUNT(*) as cnt FROM users WHERE status = 1')
    const [[teams]] = await pool.query('SELECT COUNT(*) as cnt FROM teams')
    const [[devices]] = await pool.query('SELECT COUNT(*) as cnt FROM devices WHERE user_id IS NOT NULL')
    const [[alerts]] = await pool.query("SELECT COUNT(*) as cnt FROM alerts WHERE status = 'active'")
    const [[online]] = await pool.query('SELECT COUNT(*) as cnt FROM user_locations WHERE is_active = 1')
    const [[tracks]] = await pool.query('SELECT COUNT(*) as cnt FROM tracks')

    res.json({
      code: 0,
      data: {
        totalUsers: users.cnt,
        totalTeams: teams.cnt,
        totalDevices: devices.cnt,
        activeAlerts: alerts.cnt,
        onlineUsers: online.cnt,
        totalTracks: tracks.cnt
      }
    })
  } catch (err) {
    console.error('Admin stats error:', err)
    res.json({ code: 500, msg: '获取统计失败' })
  }
})

// 30天趋势数据
router.get('/stats/trend', async (req, res) => {
  try {
    const [userTrend] = await pool.query(`
      SELECT DATE(created_at) as date, COUNT(*) as count
      FROM users WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
      GROUP BY DATE(created_at) ORDER BY date
    `)

    const [alertTrend] = await pool.query(`
      SELECT DATE(created_at) as date, type, COUNT(*) as count
      FROM alerts WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
      GROUP BY DATE(created_at), type ORDER BY date
    `)

    const [alertByType] = await pool.query(`
      SELECT type, COUNT(*) as count FROM alerts
      GROUP BY type
    `)

    res.json({
      code: 0,
      data: { userTrend, alertTrend, alertByType }
    })
  } catch (err) {
    console.error('Admin trend error:', err)
    res.json({ code: 500, msg: '获取趋势数据失败' })
  }
})

// ============ 用户管理 ============

// 用户列表
router.get('/users', async (req, res) => {
  try {
    const { keyword, status, page = 1, pageSize = 20 } = req.query
    const p = Math.max(1, parseInt(page))
    const ps = Math.min(100, Math.max(1, parseInt(pageSize)))
    const offset = (p - 1) * ps

    let where = 'WHERE 1=1'
    const params = []

    if (keyword) {
      where += ' AND (u.username LIKE ? OR u.nick_name LIKE ?)'
      params.push(`%${keyword}%`, `%${keyword}%`)
    }
    if (status !== undefined && status !== '') {
      where += ' AND u.status = ?'
      params.push(parseInt(status))
    }

    const [users] = await pool.query(`
      SELECT u.id, u.username, u.nick_name, u.avatar_url, u.phone, u.status, u.created_at,
             tm.team_id, t.name AS team_name, tm.role AS team_role
      FROM users u
      LEFT JOIN team_members tm ON u.id = tm.user_id
      LEFT JOIN teams t ON tm.team_id = t.id
      ${where}
      ORDER BY u.created_at DESC
      LIMIT ? OFFSET ?
    `, [...params, ps, offset])

    const [[count]] = await pool.query(`SELECT COUNT(*) as total FROM users u ${where}`, params)

    res.json({ code: 0, data: { list: users, total: count.total, page: p, pageSize: ps } })
  } catch (err) {
    console.error('Admin users error:', err)
    res.json({ code: 500, msg: '获取用户列表失败' })
  }
})

// 用户详情
router.get('/users/:id', async (req, res) => {
  try {
    const userId = parseInt(req.params.id)

    const [users] = await pool.query(
      'SELECT id, username, nick_name, avatar_url, phone, status, created_at FROM users WHERE id = ?',
      [userId]
    )
    if (users.length === 0) {
      return res.json({ code: 404, msg: '用户不存在' })
    }

    const user = users[0]

    const [devices] = await pool.query('SELECT * FROM devices WHERE user_id = ?', [userId])
    const [teamInfo] = await pool.query(`
      SELECT t.*, tm.role FROM teams t
      JOIN team_members tm ON t.id = tm.team_id WHERE tm.user_id = ?
    `, [userId])
    const [tracks] = await pool.query(
      'SELECT * FROM tracks WHERE user_id = ? ORDER BY start_time DESC LIMIT 10', [userId]
    )
    const [alerts] = await pool.query(
      'SELECT * FROM alerts WHERE user_id = ? ORDER BY created_at DESC LIMIT 10', [userId]
    )

    res.json({
      code: 0,
      data: { ...user, devices, team: teamInfo[0] || null, tracks, alerts }
    })
  } catch (err) {
    console.error('Admin user detail error:', err)
    res.json({ code: 500, msg: '获取用户详情失败' })
  }
})

// 启用/禁用用户
router.put('/users/:id/status', adminAuth, async (req, res) => {
  try {
    const { status } = req.body
    if (status !== 0 && status !== 1) {
      return res.json({ code: 400, msg: '状态值无效' })
    }

    await pool.query('UPDATE users SET status = ? WHERE id = ?', [status, parseInt(req.params.id)])
    res.json({ code: 0, msg: status === 1 ? '已启用' : '已禁用' })
  } catch (err) {
    res.json({ code: 500, msg: '操作失败' })
  }
})

// 删除用户（级联删除）
router.delete('/users/:id', adminAuth, async (req, res) => {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const userId = parseInt(req.params.id)

    await conn.query('DELETE FROM track_points WHERE user_id = ?', [userId])
    await conn.query('DELETE FROM tracks WHERE user_id = ?', [userId])
    await conn.query('DELETE FROM alerts WHERE user_id = ?', [userId])
    await conn.query('DELETE FROM messages WHERE sender_id = ? OR receiver_id = ?', [userId, userId])
    await conn.query('DELETE FROM friends WHERE user_id = ? OR friend_id = ?', [userId, userId])
    await conn.query('DELETE FROM notifications WHERE user_id = ?', [userId])
    await conn.query('DELETE FROM leader_applications WHERE applicant_id = ?', [userId])
    await conn.query('DELETE FROM emergency_contacts WHERE user_id = ?', [userId])
    await conn.query('DELETE FROM env_data WHERE user_id = ?', [userId])
    await conn.query('DELETE FROM device_checks WHERE user_id = ?', [userId])
    await conn.query('UPDATE devices SET user_id = NULL WHERE user_id = ?', [userId])
    await conn.query('DELETE FROM team_members WHERE user_id = ?', [userId])
    await conn.query('DELETE FROM user_locations WHERE user_id = ?', [userId])
    await conn.query('DELETE FROM users WHERE id = ?', [userId])

    await conn.commit()
    res.json({ code: 0, msg: '用户已删除' })
  } catch (err) {
    await conn.rollback()
    console.error('Admin delete user error:', err)
    res.json({ code: 500, msg: '删除失败' })
  } finally {
    conn.release()
  }
})

// ============ 设备管理 ============

// 设备列表
router.get('/devices', async (req, res) => {
  try {
    const { keyword, page = 1, pageSize = 20 } = req.query
    const p = Math.max(1, parseInt(page))
    const ps = Math.min(100, Math.max(1, parseInt(pageSize)))
    const offset = (p - 1) * ps

    let where = 'WHERE 1=1'
    const params = []

    if (keyword) {
      where += ' AND (d.device_id LIKE ? OR d.name LIKE ? OR u.username LIKE ?)'
      params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`)
    }

    const [devices] = await pool.query(`
      SELECT d.*, u.nick_name, u.username
      FROM devices d
      LEFT JOIN users u ON d.user_id = u.id
      ${where}
      ORDER BY d.updated_at DESC
      LIMIT ? OFFSET ?
    `, [...params, ps, offset])

    const [[count]] = await pool.query(`SELECT COUNT(*) as total FROM devices d LEFT JOIN users u ON d.user_id = u.id ${where}`, params)

    res.json({ code: 0, data: { list: devices, total: count.total, page: p, pageSize: ps } })
  } catch (err) {
    console.error('Admin devices error:', err)
    res.json({ code: 500, msg: '获取设备列表失败' })
  }
})

// 强制解绑设备
router.post('/devices/:deviceId/unbind', adminAuth, async (req, res) => {
  try {
    await pool.query(
      'UPDATE devices SET user_id = NULL, connected_at = NULL WHERE device_id = ?',
      [req.params.deviceId]
    )
    res.json({ code: 0, msg: '已解绑' })
  } catch (err) {
    res.json({ code: 500, msg: '解绑失败' })
  }
})

// 删除设备
router.delete('/devices/:deviceId', adminAuth, async (req, res) => {
  try {
    await pool.query('DELETE FROM device_checks WHERE device_id = ?', [req.params.deviceId])
    await pool.query('DELETE FROM env_data WHERE device_id = ?', [req.params.deviceId])
    await pool.query('DELETE FROM devices WHERE device_id = ?', [req.params.deviceId])
    res.json({ code: 0, msg: '设备已删除' })
  } catch (err) {
    res.json({ code: 500, msg: '删除失败' })
  }
})

// ============ 队伍管理 ============

// 队伍列表
router.get('/teams', async (req, res) => {
  try {
    const { keyword, page = 1, pageSize = 20 } = req.query
    const p = Math.max(1, parseInt(page))
    const ps = Math.min(100, Math.max(1, parseInt(pageSize)))
    const offset = (p - 1) * ps

    let where = 'WHERE 1=1'
    const params = []

    if (keyword) {
      where += ' AND (t.name LIKE ? OR u.username LIKE ?)'
      params.push(`%${keyword}%`, `%${keyword}%`)
    }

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
      ${where}
      ORDER BY t.created_at DESC
      LIMIT ? OFFSET ?
    `, [...params, ps, offset])

    const [[count]] = await pool.query(`SELECT COUNT(*) as total FROM teams t LEFT JOIN users u ON t.creator_id = u.id ${where}`, params)

    res.json({ code: 0, data: { list: teams, total: count.total, page: p, pageSize: ps } })
  } catch (err) {
    console.error('Admin teams error:', err)
    res.json({ code: 500, msg: '获取队伍列表失败' })
  }
})

// 队伍详情
router.get('/teams/:id', async (req, res) => {
  try {
    const teamId = parseInt(req.params.id)

    const [teams] = await pool.query(`
      SELECT t.*, u.nick_name AS creator_name
      FROM teams t LEFT JOIN users u ON t.creator_id = u.id WHERE t.id = ?
    `, [teamId])

    if (teams.length === 0) {
      return res.json({ code: 404, msg: '队伍不存在' })
    }

    const [members] = await pool.query(`
      SELECT u.id, u.username, u.nick_name, u.avatar_url, tm.role, tm.joined_at,
             ul.latitude, ul.longitude, ul.altitude, ul.is_active, ul.updated_at AS location_time
      FROM team_members tm
      JOIN users u ON tm.user_id = u.id
      LEFT JOIN user_locations ul ON u.id = ul.user_id
      WHERE tm.team_id = ?
    `, [teamId])

    res.json({ code: 0, data: { ...teams[0], members } })
  } catch (err) {
    console.error('Admin team detail error:', err)
    res.json({ code: 500, msg: '获取队伍详情失败' })
  }
})

// 强制解散队伍
router.post('/teams/:id/disband', adminAuth, async (req, res) => {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const teamId = parseInt(req.params.id)

    await conn.query('DELETE FROM team_members WHERE team_id = ?', [teamId])
    await conn.query('DELETE FROM leader_applications WHERE team_id = ?', [teamId])
    await conn.query('DELETE FROM teams WHERE id = ?', [teamId])

    await conn.commit()
    res.json({ code: 0, msg: '队伍已解散' })
  } catch (err) {
    await conn.rollback()
    res.json({ code: 500, msg: '解散失败' })
  } finally {
    conn.release()
  }
})

// 移除队伍成员
router.delete('/teams/:id/member/:userId', adminAuth, async (req, res) => {
  try {
    await pool.query(
      'DELETE FROM team_members WHERE team_id = ? AND user_id = ?',
      [parseInt(req.params.id), parseInt(req.params.userId)]
    )
    res.json({ code: 0, msg: '已移除' })
  } catch (err) {
    res.json({ code: 500, msg: '移除失败' })
  }
})

// ============ 预警管理 ============

// 预警列表
router.get('/alerts', async (req, res) => {
  try {
    const { status, type, severity, page = 1, pageSize = 20 } = req.query
    const p = Math.max(1, parseInt(page))
    const ps = Math.min(100, Math.max(1, parseInt(pageSize)))
    const offset = (p - 1) * ps

    let where = 'WHERE 1=1'
    const params = []

    const allowedStatus = ['active', 'resolved']
    const allowedType = ['fall', 'slide', 'drowning', 'lost', 'help', 'temperature']
    const allowedSeverity = ['low', 'medium', 'high', 'critical']

    if (status && allowedStatus.includes(status)) {
      where += ' AND a.status = ?'
      params.push(status)
    }
    if (type && allowedType.includes(type)) {
      where += ' AND a.type = ?'
      params.push(type)
    }
    if (severity && allowedSeverity.includes(severity)) {
      where += ' AND a.severity = ?'
      params.push(severity)
    }

    const [alerts] = await pool.query(`
      SELECT a.*, u.nick_name, u.username
      FROM alerts a JOIN users u ON a.user_id = u.id
      ${where}
      ORDER BY a.created_at DESC
      LIMIT ? OFFSET ?
    `, [...params, ps, offset])

    const [[count]] = await pool.query(
      `SELECT COUNT(*) as total FROM alerts a ${where}`, params
    )

    res.json({ code: 0, data: { list: alerts, total: count.total, page: p, pageSize: ps } })
  } catch (err) {
    console.error('Admin alerts error:', err)
    res.json({ code: 500, msg: '获取预警列表失败' })
  }
})

// 解除预警
router.post('/alerts/:alertId/resolve', adminAuth, async (req, res) => {
  try {
    await pool.query(
      "UPDATE alerts SET status = 'resolved', resolved_at = NOW() WHERE alert_id = ?",
      [req.params.alertId]
    )

    const { broadcastAlert } = require('../realtime/sse-hub')
    broadcastAlert({ alertId: req.params.alertId, status: 'resolved' })

    res.json({ code: 0, msg: '已解除' })
  } catch (err) {
    res.json({ code: 500, msg: '解除失败' })
  }
})

// 删除预警
router.delete('/alerts/:alertId', adminAuth, async (req, res) => {
  try {
    await pool.query('DELETE FROM alerts WHERE alert_id = ?', [req.params.alertId])
    res.json({ code: 0, msg: '预警已删除' })
  } catch (err) {
    res.json({ code: 500, msg: '删除失败' })
  }
})

// ============ 轨迹管理 ============

// 轨迹列表
router.get('/tracks', async (req, res) => {
  try {
    const { keyword, page = 1, pageSize = 20 } = req.query
    const p = Math.max(1, parseInt(page))
    const ps = Math.min(100, Math.max(1, parseInt(pageSize)))
    const offset = (p - 1) * ps

    let where = 'WHERE 1=1'
    const params = []

    if (keyword) {
      where += ' AND (tr.name LIKE ? OR u.username LIKE ?)'
      params.push(`%${keyword}%`, `%${keyword}%`)
    }

    const [tracks] = await pool.query(`
      SELECT tr.*, u.nick_name, u.username
      FROM tracks tr JOIN users u ON tr.user_id = u.id
      ${where}
      ORDER BY tr.start_time DESC
      LIMIT ? OFFSET ?
    `, [...params, ps, offset])

    const [[count]] = await pool.query(
      `SELECT COUNT(*) as total FROM tracks tr JOIN users u ON tr.user_id = u.id ${where}`, params
    )

    res.json({ code: 0, data: { list: tracks, total: count.total, page: p, pageSize: ps } })
  } catch (err) {
    console.error('Admin tracks error:', err)
    res.json({ code: 500, msg: '获取轨迹列表失败' })
  }
})

// 轨迹详情
router.get('/tracks/:trackId', async (req, res) => {
  try {
    const [tracks] = await pool.query(
      'SELECT tr.*, u.nick_name, u.username FROM tracks tr JOIN users u ON tr.user_id = u.id WHERE tr.track_id = ?',
      [req.params.trackId]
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
    console.error('Admin track detail error:', err)
    res.json({ code: 500, msg: '获取轨迹详情失败' })
  }
})

// 删除轨迹
router.delete('/tracks/:trackId', adminAuth, async (req, res) => {
  try {
    await pool.query('DELETE FROM track_points WHERE track_id = ?', [req.params.trackId])
    await pool.query('DELETE FROM tracks WHERE track_id = ?', [req.params.trackId])
    res.json({ code: 0, msg: '轨迹已删除' })
  } catch (err) {
    res.json({ code: 500, msg: '删除失败' })
  }
})

module.exports = router
