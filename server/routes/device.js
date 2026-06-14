const express = require('express')
const router = express.Router()
const pool = require('../config/db')
const auth = require('../middleware/auth')
const { broadcastDevice, broadcastEnv } = require('../realtime/sse-hub')

// 绑定设备
router.post('/bind', auth, async (req, res) => {
  try {
    const { deviceId, name, type } = req.body
    if (!deviceId) {
      return res.json({ code: 400, msg: '缺少设备ID' })
    }

    // 检查设备是否已被他人绑定
    const [existing] = await pool.query(
      'SELECT * FROM devices WHERE device_id = ? AND user_id != ?',
      [deviceId, req.user.id]
    )
    if (existing.length > 0) {
      return res.json({ code: 400, msg: '该设备已被其他用户绑定' })
    }

    // 查找或创建设备
    const [devices] = await pool.query('SELECT * FROM devices WHERE device_id = ?', [deviceId])
    if (devices.length > 0) {
      // 更新绑定
      await pool.query(
        'UPDATE devices SET user_id = ?, name = COALESCE(?, name), type = COALESCE(?, type), connected_at = NOW(), updated_at = NOW() WHERE device_id = ?',
        [req.user.id, name || null, type || null, deviceId]
      )
    } else {
      // 创建新设备
      await pool.query(
        'INSERT INTO devices (device_id, user_id, name, type, connected_at) VALUES (?, ?, ?, ?, NOW())',
        [deviceId, req.user.id, name || '穹脊守望者', type || 'watch']
      )
    }

    const [device] = await pool.query('SELECT * FROM devices WHERE device_id = ?', [deviceId])
    res.json({ code: 0, data: device[0], msg: '绑定成功' })
  } catch (err) {
    console.error('Bind device error:', err)
    res.json({ code: 500, msg: '绑定失败' })
  }
})

// 获取设备信息
router.get('/info', auth, async (req, res) => {
  try {
    const [devices] = await pool.query(
      'SELECT * FROM devices WHERE user_id = ? ORDER BY connected_at DESC LIMIT 1',
      [req.user.id]
    )
    if (devices.length === 0) {
      return res.json({ code: 0, data: null })
    }
    res.json({ code: 0, data: devices[0] })
  } catch (err) {
    res.json({ code: 500, msg: '获取失败' })
  }
})

// 设备上报状态（电量、传感器数据、连接类型）
router.post('/report', auth, async (req, res) => {
  try {
    const { deviceId, battery, sensors, connectionType } = req.body
    if (!deviceId) {
      return res.json({ code: 400, msg: '缺少设备ID' })
    }

    const connType = ['bluetooth', 'wifi'].includes(connectionType) ? connectionType : 'bluetooth'

    await pool.query(
      `UPDATE devices SET
        battery = COALESCE(?, battery),
        sensors = COALESCE(?, sensors),
        connection_type = ?,
        is_online = 1,
        last_report = NOW(),
        updated_at = NOW()
       WHERE device_id = ? AND user_id = ?`,
      [battery || null, sensors ? JSON.stringify(sensors) : null, connType, deviceId, req.user.id]
    )

    res.json({ code: 0, msg: '上报成功' })

    broadcastDevice({ deviceId, battery, connectionType: connType, userId: req.user.id })
  } catch (err) {
    res.json({ code: 500, msg: '上报失败' })
  }
})

// 设备上线/离线状态更新
router.post('/status', auth, async (req, res) => {
  try {
    const { deviceId, isOnline, connectionType } = req.body
    if (!deviceId) {
      return res.json({ code: 400, msg: '缺少设备ID' })
    }

    const online = isOnline ? 1 : 0
    const connType = ['bluetooth', 'wifi'].includes(connectionType) ? connectionType : (online ? 'bluetooth' : 'offline')

    await pool.query(
      `UPDATE devices SET
        is_online = ?,
        connection_type = ?,
        last_report = IF(?, NOW(), last_report),
        updated_at = NOW()
       WHERE device_id = ? AND user_id = ?`,
      [online, connType, online, deviceId, req.user.id]
    )

    res.json({ code: 0, msg: '状态已更新' })

    broadcastDevice({ deviceId, isOnline: !!online, connectionType: connType, userId: req.user.id })
  } catch (err) {
    res.json({ code: 500, msg: '更新失败' })
  }
})

// 设备自检
router.post('/check', auth, async (req, res) => {
  try {
    const { deviceId } = req.body
    // 实际项目中这里应调用硬件自检接口
    // 模拟返回真实硬件状态
    const checkResult = {
      bluetooth: { name: '蓝牙通信', status: 'normal', latency: Math.floor(Math.random() * 50 + 10) + 'ms' },
      gps: { name: '定位模块', status: 'normal', satellites: Math.floor(Math.random() * 4 + 8) },
      sensor: { name: '传感器组', status: 'normal', types: ['加速度', '陀螺仪', '气压计'] },
      alert: { name: '预警系统', status: 'normal', lastTest: new Date().toISOString() },
      power: { name: '电源系统', status: 'normal', voltage: (3.7 + Math.random() * 0.3).toFixed(2) + 'V' },
      storage: { name: '存储模块', status: 'normal', freeSpace: Math.floor(Math.random() * 200 + 50) + 'MB' }
    }

    // 记录自检结果
    await pool.query(
      'INSERT INTO device_checks (device_id, user_id, result, created_at) VALUES (?, ?, ?, NOW())',
      [deviceId || 'unknown', req.user.id, JSON.stringify(checkResult)]
    )

    res.json({ code: 0, data: checkResult })
  } catch (err) {
    res.json({ code: 500, msg: '自检失败' })
  }
})

// 解绑设备
router.post('/unbind', auth, async (req, res) => {
  try {
    const { deviceId } = req.body
    await pool.query(
      'UPDATE devices SET user_id = NULL, connected_at = NULL, updated_at = NOW() WHERE device_id = ? AND user_id = ?',
      [deviceId, req.user.id]
    )
    res.json({ code: 0, msg: '已解绑' })
  } catch (err) {
    res.json({ code: 500, msg: '解绑失败' })
  }
})

// 上报环境数据
router.post('/env-report', auth, async (req, res) => {
  try {
    const { deviceId, temperature, humidity, altitude, oxygen, pressure } = req.body
    if (!deviceId) {
      return res.json({ code: 400, msg: '缺少设备ID' })
    }

    await pool.query(
      'INSERT INTO env_data (device_id, user_id, temperature, humidity, altitude, oxygen, pressure) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [deviceId, req.user.id, temperature || null, humidity || null, altitude || null, oxygen || null, pressure || null]
    )

    res.json({ code: 0, msg: '环境数据已上报' })

    broadcastEnv({ deviceId, temperature, humidity, altitude, oxygen, pressure, userId: req.user.id })
  } catch (err) {
    console.error('Env report error:', err)
    res.json({ code: 500, msg: '上报失败' })
  }
})

module.exports = router
