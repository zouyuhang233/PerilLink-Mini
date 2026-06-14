const express = require('express')
const router = express.Router()
const axios = require('axios')
const auth = require('../middleware/auth')

const AMAP_KEY = process.env.AMAP_REST_KEY
const AMAP_BASE = 'https://restapi.amap.com/v3'

// 简易内存缓存（10分钟TTL）
const cache = new Map()
function getCached(key) {
  const entry = cache.get(key)
  if (entry && Date.now() - entry.ts < 600000) return entry.data
  return null
}
function setCache(key, data) {
  cache.set(key, { data, ts: Date.now() })
  if (cache.size > 200) {
    const oldest = cache.keys().next().value
    cache.delete(oldest)
  }
}

// 逆地理编码：坐标 → 地址
router.get('/reverse-geocode', auth, async (req, res) => {
  const { lat, lng } = req.query
  if (!lat || !lng) return res.json({ code: 400, msg: '缺少坐标参数' })

  const cacheKey = `regeo:${lng},${lat}`
  const cached = getCached(cacheKey)
  if (cached) return res.json({ code: 0, data: cached })

  try {
    const { data } = await axios.get(`${AMAP_BASE}/geocode/regeo`, {
      params: { key: AMAP_KEY, location: `${lng},${lat}`, output: 'json' }
    })
    if (data.status === '1') {
      setCache(cacheKey, data.regeocode)
      res.json({ code: 0, data: data.regeocode })
    } else {
      res.json({ code: 500, msg: data.info || '逆地理编码失败' })
    }
  } catch (err) {
    console.error('Amap reverse-geocode error:', err.message)
    res.json({ code: 500, msg: '请求高德API失败' })
  }
})

// 地理编码：地址 → 坐标
router.get('/geocode', auth, async (req, res) => {
  const { address, city } = req.query
  if (!address) return res.json({ code: 400, msg: '缺少地址参数' })

  const cacheKey = `geo:${address}:${city || ''}`
  const cached = getCached(cacheKey)
  if (cached) return res.json({ code: 0, data: cached })

  try {
    const { data } = await axios.get(`${AMAP_BASE}/geocode/geo`, {
      params: { key: AMAP_KEY, address, city, output: 'json' }
    })
    if (data.status === '1' && data.geocodes?.length > 0) {
      setCache(cacheKey, data.geocodes[0])
      res.json({ code: 0, data: data.geocodes[0] })
    } else {
      res.json({ code: 404, msg: '未找到地址' })
    }
  } catch (err) {
    console.error('Amap geocode error:', err.message)
    res.json({ code: 500, msg: '请求高德API失败' })
  }
})

// 路径规划
router.get('/direction', auth, async (req, res) => {
  const { origin, destination } = req.query
  if (!origin || !destination) return res.json({ code: 400, msg: '缺少起点或终点' })

  const cacheKey = `dir:${origin}:${destination}`
  const cached = getCached(cacheKey)
  if (cached) return res.json({ code: 0, data: cached })

  try {
    const { data } = await axios.get(`${AMAP_BASE}/direction/driving`, {
      params: { key: AMAP_KEY, origin, destination, output: 'json' }
    })
    if (data.status === '1') {
      setCache(cacheKey, data.route)
      res.json({ code: 0, data: data.route })
    } else {
      res.json({ code: 500, msg: data.info || '路径规划失败' })
    }
  } catch (err) {
    console.error('Amap direction error:', err.message)
    res.json({ code: 500, msg: '请求高德API失败' })
  }
})

// 天气查询
router.get('/weather', auth, async (req, res) => {
  const { city } = req.query
  if (!city) return res.json({ code: 400, msg: '缺少城市参数' })

  const cacheKey = `weather:${city}`
  const cached = getCached(cacheKey)
  if (cached) return res.json({ code: 0, data: cached })

  try {
    const { data } = await axios.get(`${AMAP_BASE}/weather/weather`, {
      params: { key: AMAP_KEY, city, output: 'json' }
    })
    if (data.status === '1') {
      const weather = data.lives?.[0] || {}
      setCache(cacheKey, weather)
      res.json({ code: 0, data: weather })
    } else {
      res.json({ code: 500, msg: data.info || '获取天气失败' })
    }
  } catch (err) {
    console.error('Amap weather error:', err.message)
    res.json({ code: 500, msg: '请求高德API失败' })
  }
})

module.exports = router
