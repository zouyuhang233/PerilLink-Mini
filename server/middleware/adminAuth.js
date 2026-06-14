const pool = require('../config/db')

async function adminAuthMiddleware(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '')
  if (!token) {
    return res.status(401).json({ code: 401, msg: '未登录' })
  }

  try {
    const [rows] = await pool.query('SELECT * FROM admins WHERE token = ? AND status = 1', [token])
    if (rows.length === 0) {
      return res.status(401).json({ code: 401, msg: '登录已过期' })
    }
    req.admin = rows[0]
    next()
  } catch (err) {
    console.error('Admin auth error:', err)
    res.status(500).json({ code: 500, msg: '服务器错误' })
  }
}

module.exports = adminAuthMiddleware
