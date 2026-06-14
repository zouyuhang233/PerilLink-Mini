const express = require('express')
const router = express.Router()
const pool = require('../config/db')
const auth = require('../middleware/auth')

// 获取通知列表
router.get('/list', auth, async (req, res) => {
  try {
    const [notifications] = await pool.query(
      'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50',
      [req.user.id]
    )
    res.json({ code: 0, data: notifications })
  } catch (err) {
    res.json({ code: 500, msg: '获取失败' })
  }
})

// 获取未读通知数量
router.get('/unread-count', auth, async (req, res) => {
  try {
    const [result] = await pool.query(
      'SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0',
      [req.user.id]
    )
    res.json({ code: 0, data: { count: result[0].count } })
  } catch (err) {
    res.json({ code: 500, msg: '获取失败' })
  }
})

// 标记通知为已读
router.put('/read/:id', auth, async (req, res) => {
  try {
    await pool.query(
      'UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    )
    res.json({ code: 0, msg: '已读' })
  } catch (err) {
    res.json({ code: 500, msg: '操作失败' })
  }
})

// 标记所有通知为已读
router.put('/read-all', auth, async (req, res) => {
  try {
    await pool.query(
      'UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0',
      [req.user.id]
    )
    res.json({ code: 0, msg: '全部已读' })
  } catch (err) {
    res.json({ code: 500, msg: '操作失败' })
  }
})

// 删除通知
router.delete('/:id', auth, async (req, res) => {
  try {
    await pool.query('DELETE FROM notifications WHERE id = ? AND user_id = ?', [req.params.id, req.user.id])
    res.json({ code: 0, msg: '已删除' })
  } catch (err) {
    res.json({ code: 500, msg: '删除失败' })
  }
})

module.exports = router
