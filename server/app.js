require('dotenv').config()
const express = require('express')
const cors = require('cors')
const path = require('path')

const app = express()
const PORT = process.env.PORT || 3000

// CORS — 仅允许指定来源
const ALLOWED_ORIGINS = [
  'https://zouyuhang.online',
  'https://www.zouyuhang.online'
]
app.use(cors({
  origin: function (origin, callback) {
    if (!origin || ALLOWED_ORIGINS.includes(origin)) {
      callback(null, true)
    } else {
      callback(null, false)
    }
  },
  credentials: true
}))

// 安全响应头
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('X-XSS-Protection', '1; mode=block')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  next()
})

// 请求体大小限制
app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: true, limit: '1mb' }))

// 全局速率限制（简易内存实现）
const rateLimitMap = new Map()
function rateLimit(windowMs, max) {
  return (req, res, next) => {
    const ip = req.ip || req.connection.remoteAddress
    const now = Date.now()
    const key = `${ip}:${req.path}`
    const record = rateLimitMap.get(key)
    if (!record || now - record.start > windowMs) {
      rateLimitMap.set(key, { start: now, count: 1 })
      return next()
    }
    record.count++
    if (record.count > max) {
      return res.status(429).json({ code: 429, msg: '请求过于频繁，请稍后再试' })
    }
    next()
  }
}

// 登录/注册接口限流：5分钟内最多20次
const authLimit = rateLimit(5 * 60 * 1000, 20)
// 通用接口限流：1分钟内最多60次
const apiLimit = rateLimit(60 * 1000, 60)

// 确保 API JSON 响应使用 UTF-8 编码
app.use('/api', (req, res, next) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  next()
})

// 请求日志
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`)
  next()
})

// 输入净化：去除 HTML 标签
function sanitize(obj) {
  if (typeof obj === 'string') {
    return obj.replace(/<[^>]*>/g, '').trim()
  }
  if (Array.isArray(obj)) return obj.map(sanitize)
  if (obj && typeof obj === 'object') {
    const clean = {}
    for (const [k, v] of Object.entries(obj)) {
      clean[k] = sanitize(v)
    }
    return clean
  }
  return obj
}
app.use('/api', (req, res, next) => {
  if (req.body) req.body = sanitize(req.body)
  if (req.query) req.query = sanitize(req.query)
  if (req.params) req.params = sanitize(req.params)
  next()
})

// 路由（带限流）
app.use('/api/user', authLimit, require('./routes/user'))
app.use('/api/device', apiLimit, require('./routes/device'))
app.use('/api/track', apiLimit, require('./routes/track'))
app.use('/api/alert', apiLimit, require('./routes/alert'))
app.use('/api/team', apiLimit, require('./routes/team'))
app.use('/api/emergency', apiLimit, require('./routes/emergency'))
app.use('/api/friend', apiLimit, require('./routes/friend'))
app.use('/api/chat', apiLimit, require('./routes/chat'))
app.use('/api/notification', apiLimit, require('./routes/notification'))
app.use('/api', apiLimit, require('./routes/sse'))
app.use('/api/dashboard', apiLimit, require('./routes/dashboard'))
app.use('/api/amap', apiLimit, require('./routes/amap'))
app.use('/api/admin', apiLimit, require('./routes/admin'))

// 健康检查（无限流）
app.get('/api/health', (req, res) => {
  res.json({ code: 0, msg: 'ok', time: new Date().toISOString() })
})

// 404
app.use((req, res) => {
  res.status(404).json({ code: 404, msg: '接口不存在' })
})

// 错误处理（不泄露内部信息）
app.use((err, req, res, next) => {
  console.error('Server error:', err.message)
  res.status(500).json({ code: 500, msg: '服务器内部错误' })
})

app.listen(PORT, () => {
  console.log(`Ridge Guardian server running on port ${PORT}`)
})

// 定期清理速率限制记录
setInterval(() => {
  const now = Date.now()
  for (const [key, record] of rateLimitMap) {
    if (now - record.start > 10 * 60 * 1000) rateLimitMap.delete(key)
  }
}, 5 * 60 * 1000)

// 定期检查设备在线状态：超过5分钟未上报的设备标记为离线
const pool = require('./config/db')
setInterval(async () => {
  try {
    await pool.query(
      "UPDATE devices SET is_online = 0, connection_type = 'offline' WHERE is_online = 1 AND last_report < DATE_SUB(NOW(), INTERVAL 5 MINUTE)"
    )
  } catch (e) { /* ignore */ }
}, 60 * 1000)  // 每分钟检查一次
