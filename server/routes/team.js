const express = require('express')
const router = express.Router()
const pool = require('../config/db')
const auth = require('../middleware/auth')
const { broadcastLocation } = require('../realtime/sse-hub')

// 生成6位随机邀请码
function generateTeamCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return code
}

// 创建队伍
router.post('/create', auth, async (req, res) => {
  try {
    const { name, description } = req.body
    if (!name || !name.trim()) {
      return res.json({ code: 400, msg: '请输入队伍名称' })
    }

    // 检查是否已在队伍中
    const [existing] = await pool.query(
      'SELECT team_id FROM team_members WHERE user_id = ?',
      [req.user.id]
    )
    if (existing.length > 0) {
      return res.json({ code: 400, msg: '你已在其他队伍中，请先退出' })
    }

    // 生成唯一邀请码
    let teamCode = generateTeamCode()
    let codeExists = true
    while (codeExists) {
      const [check] = await pool.query('SELECT id FROM teams WHERE team_code = ?', [teamCode])
      if (check.length === 0) codeExists = false
      else teamCode = generateTeamCode()
    }

    const [result] = await pool.query(
      'INSERT INTO teams (name, description, creator_id, team_code) VALUES (?, ?, ?, ?)',
      [name.trim(), description || '', req.user.id, teamCode]
    )

    // 创建者自动成为队长
    await pool.query(
      'INSERT INTO team_members (team_id, user_id, role) VALUES (?, ?, "leader")',
      [result.insertId, req.user.id]
    )

    const [team] = await pool.query('SELECT * FROM teams WHERE id = ?', [result.insertId])

    res.json({ code: 0, data: team[0], msg: '队伍创建成功' })
  } catch (err) {
    console.error('Create team error:', err)
    res.json({ code: 500, msg: '创建失败' })
  }
})

// 通过邀请码加入队伍
router.post('/join', auth, async (req, res) => {
  try {
    const { teamCode } = req.body
    if (!teamCode || teamCode.length !== 6) {
      return res.json({ code: 400, msg: '请输入6位邀请码' })
    }

    const [teams] = await pool.query('SELECT * FROM teams WHERE team_code = ?', [teamCode.toUpperCase()])
    if (teams.length === 0) {
      return res.json({ code: 404, msg: '队伍不存在' })
    }

    const team = teams[0]

    // 检查是否已在任何队伍中（每人只能加入一个团队）
    const [myTeams] = await pool.query(
      'SELECT team_id FROM team_members WHERE user_id = ?',
      [req.user.id]
    )
    if (myTeams.length > 0) {
      return res.json({ code: 400, msg: '每人只能加入一个团队，请先退出当前团队' })
    }

    // 检查人数限制
    const [count] = await pool.query(
      'SELECT COUNT(*) as cnt FROM team_members WHERE team_id = ?',
      [team.id]
    )
    if (count[0].cnt >= team.max_members) {
      return res.json({ code: 400, msg: '队伍已满' })
    }

    // 加入队伍，角色为 member
    await pool.query(
      'INSERT INTO team_members (team_id, user_id, role) VALUES (?, ?, "member")',
      [team.id, req.user.id]
    )

    // 通知队长
    await pool.query(
      'INSERT INTO notifications (user_id, type, title, content, related_id) VALUES (?, "team_invite", "新成员加入", ?, ?)',
      [team.creator_id, `${req.user.nick_name || req.user.username} 加入了队伍`, String(team.id)]
    )

    res.json({ code: 0, data: team, msg: '加入成功' })
  } catch (err) {
    console.error('Join team error:', err)
    res.json({ code: 500, msg: '加入失败' })
  }
})

// 获取队伍信息
router.get('/info', auth, async (req, res) => {
  try {
    const [memberships] = await pool.query(
      `SELECT t.*, tm.role as my_role FROM teams t
       JOIN team_members tm ON t.id = tm.team_id
       WHERE tm.user_id = ?
       ORDER BY tm.joined_at DESC LIMIT 1`,
      [req.user.id]
    )

    if (memberships.length === 0) {
      return res.json({ code: 0, data: null })
    }

    res.json({ code: 0, data: memberships[0] })
  } catch (err) {
    res.json({ code: 500, msg: '获取失败' })
  }
})

// 获取队员列表（含实时位置）
router.get('/members', auth, async (req, res) => {
  try {
    const [memberships] = await pool.query(
      `SELECT t.id FROM teams t
       JOIN team_members tm ON t.id = tm.team_id
       WHERE tm.user_id = ? LIMIT 1`,
      [req.user.id]
    )

    if (memberships.length === 0) {
      return res.json({ code: 0, data: [] })
    }

    const teamId = memberships[0].id

    const [members] = await pool.query(
      `SELECT u.id, u.username, u.nick_name, u.avatar_url, tm.role, tm.joined_at,
              ul.latitude, ul.longitude, ul.altitude, ul.speed, ul.updated_at as location_time,
              d.battery, d.connection_type, d.is_online as device_online, d.last_report as device_last_report
       FROM team_members tm
       JOIN users u ON tm.user_id = u.id
       LEFT JOIN user_locations ul ON u.id = ul.user_id AND ul.is_active = 1
       LEFT JOIN devices d ON u.id = d.user_id
       WHERE tm.team_id = ?`,
      [teamId]
    )

    // 计算在线状态和设备连接状态
    const now = Date.now()
    const result = members.map(m => {
      const locationAge = m.location_time ? (now - new Date(m.location_time).getTime()) : Infinity
      // 设备状态：使用 devices 表的 connection_type 和 is_online 字段
      let deviceStatus = 'none'
      if (m.connection_type && m.device_online) {
        deviceStatus = m.connection_type  // 'bluetooth' 或 'wifi'
      } else if (m.device_last_report) {
        const deviceAge = now - new Date(m.device_last_report).getTime()
        if (deviceAge < 10 * 60 * 1000) {
          deviceStatus = m.connection_type || 'bluetooth'
        } else {
          deviceStatus = 'offline'
        }
      }
      return {
        ...m,
        is_online: locationAge < 5 * 60 * 1000,
        device_status: deviceStatus
      }
    })
    res.json({ code: 0, data: result })
  } catch (err) {
    res.json({ code: 500, msg: '获取失败' })
  }
})

// 上报当前位置
router.post('/location', auth, async (req, res) => {
  try {
    const { latitude, longitude, altitude, speed, accuracy } = req.body

    await pool.query(
      `INSERT INTO user_locations (user_id, latitude, longitude, altitude, speed, accuracy, is_active, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, NOW())
       ON DUPLICATE KEY UPDATE
         latitude = VALUES(latitude),
         longitude = VALUES(longitude),
         altitude = VALUES(altitude),
         speed = VALUES(speed),
         accuracy = VALUES(accuracy),
         is_active = 1,
         updated_at = NOW()`,
      [req.user.id, latitude, longitude, altitude || 0, speed || 0, accuracy || 0]
    )

    res.json({ code: 0, msg: '位置已更新' })

    broadcastLocation({ userId: req.user.id, latitude, longitude, altitude, speed })
  } catch (err) {
    console.error('Location error:', err)
    res.json({ code: 500, msg: '更新失败' })
  }
})

// 剔除队员（仅队长可操作）
router.post('/remove-member', auth, async (req, res) => {
  try {
    const { userId } = req.body

    // 检查当前用户是否是队长
    const [membership] = await pool.query(
      `SELECT tm.team_id FROM team_members tm
       WHERE tm.user_id = ? AND tm.role = "leader"`,
      [req.user.id]
    )

    if (membership.length === 0) {
      return res.json({ code: 403, msg: '只有队长可以移除成员' })
    }

    // 不能移除自己
    if (userId === req.user.id) {
      return res.json({ code: 400, msg: '不能移除自己' })
    }

    // 验证目标用户在同一队伍中
    const [target] = await pool.query(
      'SELECT user_id FROM team_members WHERE team_id = ? AND user_id = ?',
      [membership[0].team_id, userId]
    )
    if (target.length === 0) {
      return res.json({ code: 404, msg: '该用户不在队伍中' })
    }

    await pool.query(
      'DELETE FROM team_members WHERE team_id = ? AND user_id = ?',
      [membership[0].team_id, userId]
    )

    // 通知被移除的用户
    await pool.query(
      'INSERT INTO notifications (user_id, type, title, content) VALUES (?, "system", "已被移出队伍", "你已被队长移出队伍")',
      [userId]
    )

    res.json({ code: 0, msg: '已移除' })
  } catch (err) {
    res.json({ code: 500, msg: '移除失败' })
  }
})

// 申请成为队长
router.post('/apply-leader', auth, async (req, res) => {
  try {
    // 查找用户所在的队伍
    const [memberships] = await pool.query(
      `SELECT tm.team_id, tm.role FROM team_members tm WHERE tm.user_id = ?`,
      [req.user.id]
    )

    if (memberships.length === 0) {
      return res.json({ code: 400, msg: '你不在任何队伍中' })
    }

    const { team_id, role } = memberships[0]

    if (role === 'leader') {
      return res.json({ code: 400, msg: '你已经是队长了' })
    }

    // 检查是否已有待处理的申请
    const [existing] = await pool.query(
      'SELECT id FROM leader_applications WHERE team_id = ? AND applicant_id = ? AND status = "pending"',
      [team_id, req.user.id]
    )
    if (existing.length > 0) {
      return res.json({ code: 400, msg: '你已提交申请，请等待队长审核' })
    }

    // 创建申请
    await pool.query(
      'INSERT INTO leader_applications (team_id, applicant_id) VALUES (?, ?)',
      [team_id, req.user.id]
    )

    // 获取队长信息并通知
    const [leader] = await pool.query(
      'SELECT user_id FROM team_members WHERE team_id = ? AND role = "leader"',
      [team_id]
    )

    if (leader.length > 0) {
      await pool.query(
        'INSERT INTO notifications (user_id, type, title, content, related_id) VALUES (?, "leader_application", "队长申请", ?, ?)',
        [leader[0].user_id, `${req.user.nick_name || req.user.username} 申请成为队长`, String(team_id)]
      )
    }

    res.json({ code: 0, msg: '申请已提交，等待队长审核' })
  } catch (err) {
    console.error('Apply leader error:', err)
    res.json({ code: 500, msg: '申请失败' })
  }
})

// 处理队长申请（同意/拒绝）
router.post('/handle-application', auth, async (req, res) => {
  try {
    const { applicationId, action } = req.body // action: approve / reject

    // 检查当前用户是否是队长
    const [membership] = await pool.query(
      'SELECT team_id FROM team_members WHERE user_id = ? AND role = "leader"',
      [req.user.id]
    )
    if (membership.length === 0) {
      return res.json({ code: 403, msg: '只有队长可以处理申请' })
    }

    const teamId = membership[0].team_id

    // 获取申请信息
    const [applications] = await pool.query(
      'SELECT * FROM leader_applications WHERE id = ? AND team_id = ? AND status = "pending"',
      [applicationId, teamId]
    )
    if (applications.length === 0) {
      return res.json({ code: 404, msg: '申请不存在或已处理' })
    }

    const application = applications[0]

    if (action === 'approve') {
      // 同意：申请人变成队长，原队长变成队员
      await pool.query(
        'UPDATE team_members SET role = "member" WHERE team_id = ? AND user_id = ?',
        [teamId, req.user.id]
      )
      await pool.query(
        'UPDATE team_members SET role = "leader" WHERE team_id = ? AND user_id = ?',
        [teamId, application.applicant_id]
      )
      await pool.query(
        'UPDATE teams SET creator_id = ? WHERE id = ?',
        [application.applicant_id, teamId]
      )

      // 通知申请人
      await pool.query(
        'INSERT INTO notifications (user_id, type, title, content, related_id) VALUES (?, "system", "队长申请通过", "你已成为新队长", ?)',
        [application.applicant_id, String(teamId)]
      )
    } else {
      // 拒绝
      await pool.query(
        'INSERT INTO notifications (user_id, type, title, content, related_id) VALUES (?, "system", "队长申请被拒", "你的队长申请被拒绝了", ?)',
        [application.applicant_id, String(teamId)]
      )
    }

    // 更新申请状态
    await pool.query(
      'UPDATE leader_applications SET status = ?, resolved_at = NOW() WHERE id = ?',
      [action === 'approve' ? 'approved' : 'rejected', applicationId]
    )

    res.json({ code: 0, msg: action === 'approve' ? '已同意' : '已拒绝' })
  } catch (err) {
    console.error('Handle application error:', err)
    res.json({ code: 500, msg: '操作失败' })
  }
})

// 获取待处理的队长申请列表
router.get('/applications', auth, async (req, res) => {
  try {
    // 检查是否是队长
    const [membership] = await pool.query(
      'SELECT team_id FROM team_members WHERE user_id = ? AND role = "leader"',
      [req.user.id]
    )
    if (membership.length === 0) {
      return res.json({ code: 0, data: [] })
    }

    const [applications] = await pool.query(
      `SELECT la.*, u.nick_name, u.username, u.avatar_url
       FROM leader_applications la
       JOIN users u ON la.applicant_id = u.id
       WHERE la.team_id = ? AND la.status = "pending"
       ORDER BY la.created_at DESC`,
      [membership[0].team_id]
    )

    res.json({ code: 0, data: applications })
  } catch (err) {
    res.json({ code: 500, msg: '获取失败' })
  }
})

// 退出队伍
router.post('/leave', auth, async (req, res) => {
  try {
    const [membership] = await pool.query(
      'SELECT team_id, role FROM team_members WHERE user_id = ?',
      [req.user.id]
    )
    if (membership.length === 0) {
      return res.json({ code: 400, msg: '你不在任何队伍中' })
    }

    if (membership[0].role === 'leader') {
      return res.json({ code: 400, msg: '队长不能直接退出，请先转让队长或解散队伍' })
    }

    await pool.query('DELETE FROM team_members WHERE user_id = ?', [req.user.id])
    res.json({ code: 0, msg: '已退出队伍' })
  } catch (err) {
    res.json({ code: 500, msg: '退出失败' })
  }
})

// 解散队伍
router.post('/disband', auth, async (req, res) => {
  try {
    const [teams] = await pool.query('SELECT id FROM teams WHERE creator_id = ?', [req.user.id])
    if (teams.length === 0) {
      return res.json({ code: 404, msg: '你没有创建的队伍' })
    }

    const teamId = teams[0].id
    await pool.query('DELETE FROM team_members WHERE team_id = ?', [teamId])
    await pool.query('DELETE FROM leader_applications WHERE team_id = ?', [teamId])
    await pool.query('DELETE FROM teams WHERE id = ?', [teamId])

    res.json({ code: 0, msg: '队伍已解散' })
  } catch (err) {
    res.json({ code: 500, msg: '解散失败' })
  }
})

// 接受队伍邀请（直接入队）
router.post('/accept-invite', auth, async (req, res) => {
  try {
    const { teamCode, notificationId } = req.body

    if (!teamCode || teamCode.length !== 6) {
      return res.json({ code: 400, msg: '邀请码无效' })
    }

    // 查找目标队伍
    const [teams] = await pool.query('SELECT * FROM teams WHERE team_code = ?', [teamCode.toUpperCase()])
    if (teams.length === 0) {
      return res.json({ code: 404, msg: '队伍不存在' })
    }

    const team = teams[0]

    // 检查是否已在目标队伍中
    const [alreadyInTarget] = await pool.query(
      'SELECT id FROM team_members WHERE team_id = ? AND user_id = ?',
      [team.id, req.user.id]
    )
    if (alreadyInTarget.length > 0) {
      return res.json({ code: 400, msg: '你已在该队伍中' })
    }

    // 检查是否在其他队伍中
    const [myTeams] = await pool.query(
      'SELECT team_id, role FROM team_members WHERE user_id = ?',
      [req.user.id]
    )

    if (myTeams.length > 0) {
      // 已有队伍，需要先退出
      return res.json({ code: 400, msg: 'need_leave', data: { currentTeamId: myTeams[0].team_id } })
    }

    // 无队伍，直接加入
    const [count] = await pool.query(
      'SELECT COUNT(*) as cnt FROM team_members WHERE team_id = ?',
      [team.id]
    )
    if (count[0].cnt >= team.max_members) {
      return res.json({ code: 400, msg: '队伍已满' })
    }

    await pool.query(
      'INSERT INTO team_members (team_id, user_id, role) VALUES (?, ?, "member")',
      [team.id, req.user.id]
    )

    // 标记通知已读
    if (notificationId) {
      await pool.query('UPDATE notifications SET is_read = 1 WHERE id = ?', [notificationId])
    }

    // 通知队长
    await pool.query(
      'INSERT INTO notifications (user_id, type, title, content, related_id) VALUES (?, "system", "新成员加入", ?, ?)',
      [team.creator_id, `${req.user.nick_name || req.user.username} 通过邀请加入了队伍`, String(team.id)]
    )

    res.json({ code: 0, data: team, msg: '加入成功' })
  } catch (err) {
    console.error('Accept invite error:', err)
    res.json({ code: 500, msg: '操作失败' })
  }
})

module.exports = router
