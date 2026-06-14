const express = require('express')
const router = express.Router()
const pool = require('../config/db')
const auth = require('../middleware/auth')

// 获取紧急联系人列表
router.get('/contacts', auth, async (req, res) => {
  try {
    const [contacts] = await pool.query(
      'SELECT * FROM emergency_contacts WHERE user_id = ? ORDER BY created_at',
      [req.user.id]
    )
    res.json({ code: 0, data: contacts })
  } catch (err) {
    res.json({ code: 500, msg: '获取失败' })
  }
})

// 添加紧急联系人
router.post('/contacts', auth, async (req, res) => {
  try {
    const { name, phone, email, relationship } = req.body
    if (!name || (!phone && !email)) {
      return res.json({ code: 400, msg: '请填写姓名和联系方式' })
    }

    await pool.query(
      'INSERT INTO emergency_contacts (user_id, name, phone, email, relationship, created_at) VALUES (?, ?, ?, ?, ?, NOW())',
      [req.user.id, name, phone || null, email || null, relationship || '']
    )

    res.json({ code: 0, msg: '添加成功' })
  } catch (err) {
    res.json({ code: 500, msg: '添加失败' })
  }
})

// 更新紧急联系人
router.put('/contacts/:id', auth, async (req, res) => {
  try {
    const { name, phone, email, relationship } = req.body
    await pool.query(
      'UPDATE emergency_contacts SET name = COALESCE(?, name), phone = COALESCE(?, phone), email = COALESCE(?, email), relationship = COALESCE(?, relationship) WHERE id = ? AND user_id = ?',
      [name || null, phone || null, email || null, relationship || null, req.params.id, req.user.id]
    )
    res.json({ code: 0, msg: '更新成功' })
  } catch (err) {
    res.json({ code: 500, msg: '更新失败' })
  }
})

// 删除紧急联系人
router.delete('/contacts/:id', auth, async (req, res) => {
  try {
    await pool.query('DELETE FROM emergency_contacts WHERE id = ? AND user_id = ?', [req.params.id, req.user.id])
    res.json({ code: 0, msg: '已删除' })
  } catch (err) {
    res.json({ code: 500, msg: '删除失败' })
  }
})

// 从好友添加紧急联系人
router.post('/add-friend', auth, async (req, res) => {
  try {
    const { friendId } = req.body
    if (!friendId) {
      return res.json({ code: 400, msg: '请选择好友' })
    }

    // 验证好友关系
    const [friendship] = await pool.query(
      'SELECT id FROM friends WHERE ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)) AND status = 1',
      [req.user.id, friendId, friendId, req.user.id]
    )
    if (friendship.length === 0) {
      return res.json({ code: 400, msg: '对方不是你的好友' })
    }

    // 获取好友信息
    const [friendUser] = await pool.query(
      'SELECT id, nick_name, username FROM users WHERE id = ?',
      [friendId]
    )
    if (friendUser.length === 0) {
      return res.json({ code: 404, msg: '用户不存在' })
    }

    const friend = friendUser[0]

    // 检查是否已是紧急联系人
    const [existing] = await pool.query(
      'SELECT id FROM emergency_contacts WHERE user_id = ? AND friend_id = ?',
      [req.user.id, friendId]
    )
    if (existing.length > 0) {
      return res.json({ code: 400, msg: '该好友已是紧急联系人' })
    }

    // 添加为紧急联系人
    const friendName = friend.nick_name || friend.username || '好友'
    await pool.query(
      'INSERT INTO emergency_contacts (user_id, name, friend_id, relationship, created_at) VALUES (?, ?, ?, ?, NOW())',
      [req.user.id, friendName, friendId, '好友']
    )

    res.json({ code: 0, msg: '已添加' })
  } catch (err) {
    console.error('Add friend as contact error:', err)
    res.json({ code: 500, msg: '添加失败' })
  }
})

// 发送紧急求助
router.post('/send', auth, async (req, res) => {
  try {
    const { latitude, longitude, altitude } = req.body
    const lat = latitude != null ? parseFloat(latitude) : null
    const lng = longitude != null ? parseFloat(longitude) : null
    const alt = altitude != null ? parseFloat(altitude) : null

    // 获取用户信息
    const [user] = await pool.query('SELECT nick_name, username FROM users WHERE id = ?', [req.user.id])
    const userName = user[0]?.nick_name || user[0]?.username || '用户'

    // 创建预警记录（大屏可读取）
    const alertId = 'alert_' + Date.now()
    await pool.query(
      `INSERT INTO alerts (alert_id, user_id, type, title, detail, severity, latitude, longitude, status, created_at)
       VALUES (?, ?, 'help', '紧急求助', ?, 'high', ?, ?, 'active', NOW())`,
      [alertId, req.user.id, `${userName} 发送了紧急求助`, lat, lng]
    )

    // 构造求助信息
    const mapUrl = lat && lng
      ? `https://uri.amap.com/marker?position=${lng},${lat}&name=${encodeURIComponent(userName + ' 求助位置')}&coordinate=gaode`
      : '位置未知'

    const sosContent = `${userName} 发送了 SOS 紧急求助！位置：${lat || '未知'}, ${lng || '未知'}${alt ? ' 海拔' + alt + 'm' : ''}`

    // 1. 通知队伍所有成员
    let teamCount = 0
    const [membership] = await pool.query(
      'SELECT team_id FROM team_members WHERE user_id = ?',
      [req.user.id]
    )
    if (membership.length > 0) {
      const teamId = membership[0].team_id
      const [members] = await pool.query(
        'SELECT user_id FROM team_members WHERE team_id = ? AND user_id != ?',
        [teamId, req.user.id]
      )
      for (const m of members) {
        await pool.query(
          'INSERT INTO notifications (user_id, type, title, content, related_id) VALUES (?, "system", "SOS 紧急求助", ?, ?)',
          [m.user_id, sosContent, alertId]
        )
        // 为每个队员创建预警记录（显示在预警页面）
        const memberAlertId = 'alert_' + Date.now() + '_' + m.user_id
        await pool.query(
          `INSERT INTO alerts (alert_id, user_id, type, title, detail, severity, latitude, longitude, status, created_at)
           VALUES (?, ?, 'help', '队友 SOS 求助', ?, 'high', ?, ?, 'active', NOW())`,
          [memberAlertId, m.user_id, sosContent, lat, lng]
        )
      }
      teamCount = members.length
    }

    // 2. 通知紧急联系人（好友）
    const [contacts] = await pool.query(
      'SELECT * FROM emergency_contacts WHERE user_id = ?',
      [req.user.id]
    )

    let contactCount = 0
    for (const contact of contacts) {
      // 如果紧急联系人关联了好友ID，发送应用内通知
      if (contact.friend_id) {
        await pool.query(
          'INSERT INTO notifications (user_id, type, title, content, related_id) VALUES (?, "system", "好友 SOS 求助", ?, ?)',
          [contact.friend_id, sosContent, alertId]
        )
        // 也为紧急联系人创建预警记录
        const contactAlertId = 'alert_' + Date.now() + '_c' + contact.friend_id
        await pool.query(
          `INSERT INTO alerts (alert_id, user_id, type, title, detail, severity, latitude, longitude, status, created_at)
           VALUES (?, ?, 'help', '好友 SOS 求助', ?, 'high', ?, ?, 'active', NOW())`,
          [contactAlertId, contact.friend_id, sosContent, lat, lng]
        )
        contactCount++
      }
      // 短信/邮件通知（预留）
      if (contact.phone) {
        console.log(`[紧急短信] 发送给 ${contact.name}(${contact.phone})`)
      }
      if (contact.email) {
        console.log(`[紧急邮件] 发送给 ${contact.name}(${contact.email})`)
      }
    }

    const totalCount = teamCount + contactCount
    res.json({
      code: 0,
      msg: `SOS 已发送，通知了 ${teamCount} 位队友${contactCount > 0 ? ' 和 ' + contactCount + ' 位紧急联系人' : ''}`,
      data: { alertId, teamCount, contactCount }
    })
  } catch (err) {
    console.error('Emergency error:', err)
    res.json({ code: 500, msg: '发送失败' })
  }
})

module.exports = router
