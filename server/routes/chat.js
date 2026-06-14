const express = require('express')
const router = express.Router()
const pool = require('../config/db')
const auth = require('../middleware/auth')

// 发送消息
router.post('/send', auth, async (req, res) => {
  try {
    const { receiverId, content, msgType } = req.body
    if (!receiverId || !content) {
      return res.json({ code: 400, msg: '参数错误' })
    }
    const allowedTypes = ['text', 'image', 'location']
    const type = allowedTypes.includes(msgType) ? msgType : 'text'

    // 检查是否是好友
    const [friendship] = await pool.query(
      `SELECT id FROM friends WHERE
       ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?))
       AND status = "accepted"`,
      [req.user.id, receiverId, receiverId, req.user.id]
    )
    if (friendship.length === 0) {
      return res.json({ code: 400, msg: '你们还不是好友' })
    }

    const [result] = await pool.query(
      'INSERT INTO messages (sender_id, receiver_id, content, msg_type) VALUES (?, ?, ?, ?)',
      [req.user.id, receiverId, content, type]
    )

    res.json({
      code: 0,
      data: {
        id: result.insertId,
        sender_id: req.user.id,
        receiver_id: receiverId,
        content,
        msg_type: type,
        created_at: new Date().toISOString()
      }
    })
  } catch (err) {
    console.error('Send message error:', err)
    res.json({ code: 500, msg: '发送失败' })
  }
})

// 获取与某人的聊天记录
router.get('/history', auth, async (req, res) => {
  try {
    const { friendId } = req.query
    if (!friendId) {
      return res.json({ code: 400, msg: '参数错误' })
    }

    const fId = parseInt(friendId)
    const page = Math.max(1, parseInt(req.query.page) || 1)
    const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize) || 50))
    const offset = (page - 1) * pageSize

    const [messages] = await pool.query(
      `SELECT m.*, u.nick_name as sender_name, u.avatar_url as sender_avatar
       FROM messages m
       JOIN users u ON m.sender_id = u.id
       WHERE (m.sender_id = ? AND m.receiver_id = ?) OR (m.sender_id = ? AND m.receiver_id = ?)
       ORDER BY m.created_at ASC
       LIMIT ? OFFSET ?`,
      [req.user.id, fId, fId, req.user.id, pageSize, offset]
    )

    // 标记为已读
    await pool.query(
      'UPDATE messages SET is_read = 1 WHERE sender_id = ? AND receiver_id = ? AND is_read = 0',
      [fId, req.user.id]
    )

    res.json({ code: 0, data: messages })
  } catch (err) {
    console.error('Chat history error:', err)
    res.json({ code: 500, msg: '获取失败' })
  }
})

// 获取最近聊天列表
router.get('/recent', auth, async (req, res) => {
  try {
    // 获取所有好友
    const [friends] = await pool.query(
      `SELECT
        CASE WHEN f.user_id = ? THEN f.friend_id ELSE f.user_id END as friend_id
       FROM friends f
       WHERE (f.user_id = ? OR f.friend_id = ?) AND f.status = "accepted"`,
      [req.user.id, req.user.id, req.user.id]
    )

    const chatList = []
    for (const friend of friends) {
      const friendId = friend.friend_id

      // 获取最后一条消息
      const [lastMsg] = await pool.query(
        `SELECT m.*, u.nick_name as sender_name
         FROM messages m
         JOIN users u ON m.sender_id = u.id
         WHERE (m.sender_id = ? AND m.receiver_id = ?) OR (m.sender_id = ? AND m.receiver_id = ?)
         ORDER BY m.created_at DESC LIMIT 1`,
        [req.user.id, friendId, friendId, req.user.id]
      )

      // 获取未读数量
      const [unread] = await pool.query(
        'SELECT COUNT(*) as count FROM messages WHERE sender_id = ? AND receiver_id = ? AND is_read = 0',
        [friendId, req.user.id]
      )

      // 获取好友信息
      const [userInfo] = await pool.query(
        'SELECT id, username, nick_name, avatar_url FROM users WHERE id = ?',
        [friendId]
      )

      chatList.push({
        friend_id: friendId,
        user: userInfo[0] || {},
        last_message: lastMsg[0] || null,
        unread_count: unread[0].count
      })
    }

    // 按最后消息时间排序
    chatList.sort((a, b) => {
      const timeA = a.last_message ? new Date(a.last_message.created_at) : 0
      const timeB = b.last_message ? new Date(b.last_message.created_at) : 0
      return timeB - timeA
    })

    res.json({ code: 0, data: chatList })
  } catch (err) {
    console.error('Recent chats error:', err)
    res.json({ code: 500, msg: '获取失败' })
  }
})

// 获取未读消息总数
router.get('/unread-count', auth, async (req, res) => {
  try {
    const [result] = await pool.query(
      'SELECT COUNT(*) as count FROM messages WHERE receiver_id = ? AND is_read = 0',
      [req.user.id]
    )
    res.json({ code: 0, data: { count: result[0].count } })
  } catch (err) {
    res.json({ code: 500, msg: '获取失败' })
  }
})

module.exports = router
