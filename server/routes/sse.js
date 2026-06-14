const express = require('express')
const router = express.Router()
const { addClient } = require('../realtime/sse-hub')

// SSE 实时推送端点 — 免认证
router.get('/sse/stream', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no'
  })

  // 发送初始心跳
  res.write(':ok\n\n')

  // 加入客户端集合
  addClient(res)

  // 每 30 秒发送 keepalive
  const keepalive = setInterval(() => {
    res.write(':keepalive\n\n')
  }, 30000)

  req.on('close', () => {
    clearInterval(keepalive)
  })
})

module.exports = router
