const express = require('express')
const router = express.Router()
const pool = require('../config/db')
const auth = require('../middleware/auth')
const { broadcastAlert } = require('../realtime/sse-hub')

// 创建预警
router.post('/create', auth, async (req, res) => {
  try {
    const { type, title, detail, severity, latitude, longitude, deviceId } = req.body
    if (!type || !title) {
      return res.json({ code: 400, msg: '缺少必要参数' })
    }

    const allowedTypes = ['fall', 'slide', 'drowning', 'lost', 'help', 'temperature']
    const allowedSeverity = ['low', 'medium', 'high', 'critical']
    if (!allowedTypes.includes(type)) {
      return res.json({ code: 400, msg: '无效的预警类型' })
    }
    const sev = allowedSeverity.includes(severity) ? severity : 'medium'

    const alertId = 'alert_' + Date.now()
    await pool.query(
      `INSERT INTO alerts (alert_id, user_id, type, title, detail, severity, latitude, longitude, device_id, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', NOW())`,
      [alertId, req.user.id, type, title, detail || '', sev, latitude || null, longitude || null, deviceId || null]
    )

    // 如果是高危预警，通知紧急联系人
    if (sev === 'high' || sev === 'critical') {
      await notifyEmergencyContacts(req.user.id, { type, title, detail, latitude, longitude })
    }

    res.json({ code: 0, data: { alertId }, msg: '预警已创建' })

    broadcastAlert({ alertId, type, title, severity, userId: req.user.id, latitude, longitude, status: 'active' })
  } catch (err) {
    console.error('Create alert error:', err)
    res.json({ code: 500, msg: '创建失败' })
  }
})

// 获取预警列表
router.get('/list', auth, async (req, res) => {
  try {
    const { status, type } = req.query
    const page = Math.max(1, parseInt(req.query.page) || 1)
    const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize) || 50))
    let sql = 'SELECT * FROM alerts WHERE user_id = ?'
    const params = [req.user.id]

    const allowedStatus = ['active', 'resolved']
    const allowedType = ['fall', 'slide', 'drowning', 'lost', 'help', 'temperature']
    if (status && allowedStatus.includes(status)) {
      sql += ' AND status = ?'
      params.push(status)
    }
    if (type && allowedType.includes(type)) {
      sql += ' AND type = ?'
      params.push(type)
    }

    sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?'
    params.push(pageSize, (page - 1) * pageSize)

    const [alerts] = await pool.query(sql, params)
    const [count] = await pool.query('SELECT COUNT(*) as total FROM alerts WHERE user_id = ?', [req.user.id])

    res.json({ code: 0, data: { list: alerts, total: count[0].total } })
  } catch (err) {
    res.json({ code: 500, msg: '获取失败' })
  }
})

// 解除预警
router.put('/:alertId/resolve', auth, async (req, res) => {
  try {
    await pool.query(
      'UPDATE alerts SET status = "resolved", resolved_at = NOW() WHERE alert_id = ? AND user_id = ?',
      [req.params.alertId, req.user.id]
    )
    res.json({ code: 0, msg: '已解除' })

    broadcastAlert({ alertId: req.params.alertId, status: 'resolved' })
  } catch (err) {
    res.json({ code: 500, msg: '解除失败' })
  }
})

// 删除预警
router.delete('/:alertId', auth, async (req, res) => {
  try {
    await pool.query('DELETE FROM alerts WHERE alert_id = ? AND user_id = ?', [req.params.alertId, req.user.id])
    res.json({ code: 0, msg: '已删除' })
  } catch (err) {
    res.json({ code: 500, msg: '删除失败' })
  }
})

// 通知紧急联系人
async function notifyEmergencyContacts(userId, alertData) {
  try {
    const [contacts] = await pool.query(
      'SELECT * FROM emergency_contacts WHERE user_id = ?',
      [userId]
    )

    const [user] = await pool.query('SELECT nick_name FROM users WHERE id = ?', [userId])
    const userName = user[0]?.nickName || '用户'

    for (const contact of contacts) {
      if (contact.phone) {
        // 发送短信（需要配置短信服务）
        console.log(`[SMS] 发送预警短信给 ${contact.name}(${contact.phone}): ${alertData.title}`)
      }
      if (contact.email) {
        // 发送邮件（需要配置邮件服务）
        console.log(`[Email] 发送预警邮件给 ${contact.name}(${contact.email}): ${alertData.title}`)
      }
    }
  } catch (err) {
    console.error('Notify contacts error:', err)
  }
}

module.exports = router
