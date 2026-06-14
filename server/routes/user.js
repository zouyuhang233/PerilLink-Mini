const express = require('express')
const router = express.Router()
const crypto = require('crypto')
const pool = require('../config/db')
const auth = require('../middleware/auth')

// 密码加密（使用 scrypt，比 SHA-256 安全得多）
function hashPassword(password, salt) {
  const s = salt || crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(password, s, 64).toString('hex')
  return `${s}:${hash}`
}

function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':')
  if (!salt || !hash) return false
  const verify = crypto.scryptSync(password, salt, 64).toString('hex')
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(verify, 'hex'))
}

// 兼容旧版 SHA-256 密码：登录成功后自动升级为 scrypt
function isLegacyHash(stored) {
  return !stored.includes(':')
}

// 输入长度校验
function validateInput(obj, rules) {
  for (const [key, { min, max, required }] of Object.entries(rules)) {
    const val = obj[key]
    if (required && (!val || !val.trim())) return `请输入${key}`
    if (val && min && val.length < min) return `${key}长度至少${min}位`
    if (val && max && val.length > max) return `${key}长度不能超过${max}位`
  }
  return null
}

// 注册
router.post('/register', async (req, res) => {
  try {
    const { username, password, nickName } = req.body
    const err = validateInput(req.body, {
      username: { min: 3, max: 20, required: true },
      password: { min: 6, max: 50, required: true }
    })
    if (err) return res.json({ code: 400, msg: err })

    const [existing] = await pool.query('SELECT id FROM users WHERE username = ?', [username])
    if (existing.length > 0) {
      return res.json({ code: 400, msg: '账号已存在' })
    }

    const token = crypto.randomBytes(32).toString('hex')
    const hashedPwd = hashPassword(password)

    await pool.query(
      'INSERT INTO users (username, password, token, nick_name) VALUES (?, ?, ?, ?)',
      [username, hashedPwd, token, nickName || username]
    )

    const [user] = await pool.query('SELECT id, username, nick_name, avatar_url, created_at FROM users WHERE username = ?', [username])

    res.json({ code: 0, data: { token, user: user[0] }, msg: '注册成功' })
  } catch (err) {
    console.error('Register error:', err.message)
    res.json({ code: 500, msg: '注册失败' })
  }
})

// 登录
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body
    if (!username || !password) {
      return res.json({ code: 400, msg: '请输入账号和密码' })
    }

    const [users] = await pool.query('SELECT * FROM users WHERE username = ?', [username])
    if (users.length === 0) {
      return res.json({ code: 400, msg: '账号或密码错误' })
    }

    const user = users[0]

    // 兼容旧版 SHA-256 密码
    let passwordValid = false
    if (isLegacyHash(user.password)) {
      passwordValid = user.password === crypto.createHash('sha256').update(password).digest('hex')
      if (passwordValid) {
        // 自动升级为 scrypt
        await pool.query('UPDATE users SET password = ? WHERE id = ?', [hashPassword(password), user.id])
      }
    } else {
      passwordValid = verifyPassword(password, user.password)
    }

    if (!passwordValid) {
      return res.json({ code: 400, msg: '账号或密码错误' })
    }

    if (user.status !== 1) {
      return res.json({ code: 400, msg: '账号已被禁用' })
    }

    const token = crypto.randomBytes(32).toString('hex')
    await pool.query('UPDATE users SET token = ?, updated_at = NOW() WHERE id = ?', [token, user.id])

    res.json({
      code: 0,
      data: {
        token,
        user: {
          id: user.id,
          username: user.username,
          nick_name: user.nick_name,
          avatar_url: user.avatar_url,
          phone: user.phone,
          created_at: user.created_at
        }
      }
    })
  } catch (err) {
    console.error('Login error:', err.message)
    res.json({ code: 500, msg: '登录失败' })
  }
})

// 获取用户信息
router.get('/profile', auth, async (req, res) => {
  try {
    const [user] = await pool.query(
      'SELECT id, username, nick_name, avatar_url, phone, created_at FROM users WHERE id = ?',
      [req.user.id]
    )
    res.json({ code: 0, data: user[0] })
  } catch (err) {
    res.json({ code: 500, msg: '获取失败' })
  }
})

// 更新用户信息
router.put('/profile', auth, async (req, res) => {
  try {
    const { nickName, avatarUrl, phone } = req.body
    await pool.query(
      'UPDATE users SET nick_name = COALESCE(?, nick_name), avatar_url = COALESCE(?, avatar_url), phone = COALESCE(?, phone), updated_at = NOW() WHERE id = ?',
      [nickName || null, avatarUrl || null, phone || null, req.user.id]
    )
    res.json({ code: 0, msg: '更新成功' })
  } catch (err) {
    res.json({ code: 500, msg: '更新失败' })
  }
})

// 修改密码
router.put('/password', auth, async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body
    if (!oldPassword || !newPassword) {
      return res.json({ code: 400, msg: '请输入旧密码和新密码' })
    }
    if (newPassword.length < 6) {
      return res.json({ code: 400, msg: '新密码长度至少6位' })
    }

    const [users] = await pool.query('SELECT password FROM users WHERE id = ?', [req.user.id])

    let oldValid = false
    if (isLegacyHash(users[0].password)) {
      oldValid = users[0].password === crypto.createHash('sha256').update(oldPassword).digest('hex')
    } else {
      oldValid = verifyPassword(oldPassword, users[0].password)
    }

    if (!oldValid) {
      return res.json({ code: 400, msg: '旧密码错误' })
    }

    await pool.query('UPDATE users SET password = ?, updated_at = NOW() WHERE id = ?', [hashPassword(newPassword), req.user.id])
    res.json({ code: 0, msg: '密码修改成功' })
  } catch (err) {
    res.json({ code: 500, msg: '修改失败' })
  }
})

// 搜索用户
router.get('/search', auth, async (req, res) => {
  try {
    const { keyword } = req.query
    if (!keyword) {
      return res.json({ code: 0, data: [] })
    }

    const [users] = await pool.query(
      'SELECT id, username, nick_name, avatar_url FROM users WHERE username LIKE ? AND id != ? LIMIT 20',
      [`%${keyword}%`, req.user.id]
    )
    res.json({ code: 0, data: users })
  } catch (err) {
    res.json({ code: 500, msg: '搜索失败' })
  }
})

// 退出登录
router.post('/logout', auth, async (req, res) => {
  try {
    await pool.query('UPDATE users SET token = NULL WHERE id = ?', [req.user.id])
    await pool.query('UPDATE user_locations SET is_active = 0 WHERE user_id = ?', [req.user.id])
    res.json({ code: 0, msg: '已退出' })
  } catch (err) {
    res.json({ code: 500, msg: '退出失败' })
  }
})

module.exports = router
