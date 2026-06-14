const express = require('express')
const router = express.Router()
const pool = require('../config/db')
const auth = require('../middleware/auth')

// 发送好友申请
router.post('/add', auth, async (req, res) => {
  try {
    const { friendId } = req.body
    if (!friendId) {
      return res.json({ code: 400, msg: '参数错误' })
    }

    const fid = parseInt(friendId)
    if (!fid || fid <= 0) {
      return res.json({ code: 400, msg: '参数错误' })
    }

    if (fid === req.user.id) {
      return res.json({ code: 400, msg: '不能添加自己为好友' })
    }

    // 检查目标用户是否存在
    const [target] = await pool.query('SELECT id, nick_name, username FROM users WHERE id = ?', [fid])
    if (target.length === 0) {
      return res.json({ code: 404, msg: '用户不存在' })
    }

    // 检查是否已是好友
    const [existing] = await pool.query(
      'SELECT * FROM friends WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)',
      [req.user.id, fid, fid, req.user.id]
    )
    if (existing.length > 0) {
      if (existing[0].status === 'accepted') {
        return res.json({ code: 400, msg: '已经是好友了' })
      }
      if (existing[0].status === 'pending') {
        return res.json({ code: 400, msg: '好友申请已发送，等待对方确认' })
      }
    }

    // 创建好友申请
    await pool.query(
      'INSERT INTO friends (user_id, friend_id, status) VALUES (?, ?, "pending") ON DUPLICATE KEY UPDATE status = "pending", updated_at = NOW()',
      [req.user.id, fid]
    )

    // 通知对方
    await pool.query(
      'INSERT INTO notifications (user_id, type, title, content, related_id) VALUES (?, "friend_request", "好友申请", ?, ?)',
      [fid, `${req.user.nick_name || req.user.username} 请求添加你为好友`, String(req.user.id)]
    )

    res.json({ code: 0, msg: '好友申请已发送' })
  } catch (err) {
    console.error('Add friend error:', err)
    res.json({ code: 500, msg: '发送失败' })
  }
})

// 处理好友申请（同意/拒绝）
router.post('/handle', auth, async (req, res) => {
  try {
    const { friendId, action } = req.body // action: accept / reject

    const [applications] = await pool.query(
      'SELECT * FROM friends WHERE user_id = ? AND friend_id = ? AND status = "pending"',
      [friendId, req.user.id]
    )
    if (applications.length === 0) {
      return res.json({ code: 404, msg: '申请不存在' })
    }

    if (action === 'accept') {
      await pool.query(
        'UPDATE friends SET status = "accepted" WHERE user_id = ? AND friend_id = ?',
        [friendId, req.user.id]
      )
      // 通知申请人
      await pool.query(
        'INSERT INTO notifications (user_id, type, title, content, related_id) VALUES (?, "system", "好友申请通过", ?, ?)',
        [req.user.id, `${req.user.nick_name || req.user.username} 同意了你的好友申请`, String(friendId)]
      )
    } else {
      await pool.query(
        'DELETE FROM friends WHERE user_id = ? AND friend_id = ?',
        [friendId, req.user.id]
      )
    }

    res.json({ code: 0, msg: action === 'accept' ? '已同意' : '已拒绝' })
  } catch (err) {
    console.error('Handle friend error:', err)
    res.json({ code: 500, msg: '操作失败' })
  }
})

// 获取好友列表
router.get('/list', auth, async (req, res) => {
  try {
    const [friends] = await pool.query(
      `SELECT u.id, u.username, u.nick_name, u.avatar_url, f.status, f.created_at,
              CASE WHEN f.user_id = ? THEN f.friend_id ELSE f.user_id END as friend_id,
              ul.updated_at as location_time,
              d.battery, d.connection_type, d.is_online as device_online, d.last_report as device_last_report
       FROM friends f
       JOIN users u ON (CASE WHEN f.user_id = ? THEN f.friend_id ELSE f.user_id END) = u.id
       LEFT JOIN user_locations ul ON u.id = ul.user_id AND ul.is_active = 1
       LEFT JOIN devices d ON u.id = d.user_id
       WHERE (f.user_id = ? OR f.friend_id = ?) AND f.status = "accepted"
       ORDER BY f.created_at DESC`,
      [req.user.id, req.user.id, req.user.id, req.user.id]
    )

    // 计算在线状态和设备连接状态
    const now = Date.now()
    const result = friends.map(f => {
      const locationAge = f.location_time ? (now - new Date(f.location_time).getTime()) : Infinity
      let deviceStatus = 'none'
      if (f.connection_type && f.device_online) {
        deviceStatus = f.connection_type
      } else if (f.device_last_report) {
        const deviceAge = now - new Date(f.device_last_report).getTime()
        if (deviceAge < 10 * 60 * 1000) {
          deviceStatus = f.connection_type || 'bluetooth'
        } else {
          deviceStatus = 'offline'
        }
      }
      return {
        ...f,
        is_online: locationAge < 5 * 60 * 1000,
        device_status: deviceStatus
      }
    })
    res.json({ code: 0, data: result })
  } catch (err) {
    res.json({ code: 500, msg: '获取失败' })
  }
})

// 获取待处理的好友申请
router.get('/pending', auth, async (req, res) => {
  try {
    const [applications] = await pool.query(
      `SELECT f.*, u.username, u.nick_name, u.avatar_url
       FROM friends f
       JOIN users u ON f.user_id = u.id
       WHERE f.friend_id = ? AND f.status = "pending"
       ORDER BY f.created_at DESC`,
      [req.user.id]
    )
    res.json({ code: 0, data: applications })
  } catch (err) {
    res.json({ code: 500, msg: '获取失败' })
  }
})

// 删除好友
router.delete('/:friendId', auth, async (req, res) => {
  try {
    const friendId = req.params.friendId
    await pool.query(
      'DELETE FROM friends WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)',
      [req.user.id, friendId, friendId, req.user.id]
    )
    // 同时删除聊天记录
    await pool.query(
      'DELETE FROM messages WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)',
      [req.user.id, friendId, friendId, req.user.id]
    )
    res.json({ code: 0, msg: '已删除' })
  } catch (err) {
    res.json({ code: 500, msg: '删除失败' })
  }
})

// 邀请好友加入队伍（仅队长）
router.post('/invite-team', auth, async (req, res) => {
  try {
    const { friendId } = req.body

    // 获取当前用户的队伍和角色
    const [membership] = await pool.query(
      `SELECT t.id, t.name, t.team_code, tm.role FROM teams t
       JOIN team_members tm ON t.id = tm.team_id
       WHERE tm.user_id = ?`,
      [req.user.id]
    )
    if (membership.length === 0) {
      return res.json({ code: 400, msg: '你不在任何队伍中' })
    }

    // 仅队长可邀请
    if (membership[0].role !== 'leader') {
      return res.json({ code: 403, msg: '仅队长可邀请好友入队' })
    }

    const team = membership[0]

    // 检查对方是否已在队伍中
    const [already] = await pool.query(
      'SELECT id FROM team_members WHERE team_id = ? AND user_id = ?',
      [team.id, friendId]
    )
    if (already.length > 0) {
      return res.json({ code: 400, msg: '该好友已在队伍中' })
    }

    // 发送通知
    await pool.query(
      'INSERT INTO notifications (user_id, type, title, content, related_id) VALUES (?, "team_invite", "队伍邀请", ?, ?)',
      [friendId, `${req.user.nick_name || req.user.username} 邀请你加入队伍「${team.name}」，邀请码：${team.team_code}`, team.team_code]
    )

    res.json({ code: 0, msg: '邀请已发送' })
  } catch (err) {
    console.error('Invite team error:', err)
    res.json({ code: 500, msg: '邀请失败' })
  }
})

module.exports = router
