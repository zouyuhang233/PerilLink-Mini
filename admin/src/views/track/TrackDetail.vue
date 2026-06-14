<template>
  <div v-loading="loading">
    <!-- Header -->
    <div class="page-header">
      <h2>轨迹详情</h2>
    </div>

    <el-row :gutter="12">
      <!-- Left: Info -->
      <el-col :span="7">
        <!-- Stats cards in 2-col grid -->
        <el-card shadow="never" class="info-card" body-style="padding:12px">
          <template #header><span style="font-size:13px">轨迹统计</span></template>
          <div class="stats-grid">
            <div class="stat-item">
              <div class="stat-value">{{ formatDistance(track.total_distance || track.distance) }}</div>
              <div class="stat-label">距离</div>
            </div>
            <div class="stat-item">
              <div class="stat-value">{{ formatDuration(track.duration) }}</div>
              <div class="stat-label">时长</div>
            </div>
            <div class="stat-item">
              <div class="stat-value">{{ track.point_count || points.length }}</div>
              <div class="stat-label">轨迹点</div>
            </div>
            <div class="stat-item">
              <div class="stat-value">{{ avgSpeed }}</div>
              <div class="stat-label">均速</div>
            </div>
          </div>
        </el-card>

        <el-card shadow="never" class="info-card" body-style="padding:12px">
          <template #header><span style="font-size:13px">海拔信息</span></template>
          <div class="stats-grid">
            <div class="stat-item">
              <div class="stat-value alt-min">{{ track.min_altitude != null ? track.min_altitude.toFixed(1) + 'm' : '--' }}</div>
              <div class="stat-label">最低</div>
            </div>
            <div class="stat-item">
              <div class="stat-value alt-max">{{ track.max_altitude != null ? track.max_altitude.toFixed(1) + 'm' : '--' }}</div>
              <div class="stat-label">最高</div>
            </div>
            <div class="stat-item">
              <div class="stat-value alt-gain">+{{ elevationGain }}m</div>
              <div class="stat-label">爬升</div>
            </div>
            <div class="stat-item">
              <div class="stat-value alt-loss">-{{ elevationLoss }}m</div>
              <div class="stat-label">下降</div>
            </div>
          </div>
        </el-card>

        <!-- Basic info table -->
        <el-card shadow="never" class="info-card" body-style="padding:0">
          <el-descriptions :column="1" border size="small" class="compact-desc">
            <el-descriptions-item label="名称">{{ track.name || '--' }}</el-descriptions-item>
            <el-descriptions-item label="用户">
              <el-link type="primary" @click="track.user_id && router.push(`/users/${track.user_id}`)">
                {{ track.nick_name || track.username || '--' }}
              </el-link>
            </el-descriptions-item>
            <el-descriptions-item label="状态">
              <el-tag :type="track.status === 'recording' ? 'warning' : 'success'" size="small" effect="dark">
                {{ track.status === 'recording' ? '记录中' : '已完成' }}
              </el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="开始">{{ formatTime(track.start_time || track.created_at) }}</el-descriptions-item>
            <el-descriptions-item label="结束">{{ formatTime(track.end_time) }}</el-descriptions-item>
          </el-descriptions>
        </el-card>

        <!-- Elevation chart -->
        <el-card shadow="never" class="info-card" body-style="padding:8px">
          <template #header><span style="font-size:13px">海拔剖面</span></template>
          <div ref="elevChartRef" style="height:150px"></div>
        </el-card>
      </el-col>

      <!-- Right: Map -->
      <el-col :span="17">
        <el-card shadow="never" class="map-card">
          <template #header>
            <div style="display:flex;justify-content:space-between;align-items:center">
              <span>轨迹地图</span>
              <el-text type="info" size="small" v-if="points.length > 0">共 {{ points.length }} 个点</el-text>
            </div>
          </template>
          <div ref="mapRef" style="width:100%;height:calc(100vh - 160px);border-radius:6px;overflow:hidden"></div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import * as echarts from 'echarts'
import api from '../../api'
import { formatTime, formatDistance, formatDuration } from '../../utils/format'

const route = useRoute()
const router = useRouter()
const loading = ref(false)
const track = ref({})
const points = ref([])
const mapRef = ref()
const elevChartRef = ref()
let map = null
let elevChart = null

const avgSpeed = computed(() => {
  const dist = track.value.total_distance || track.value.distance || 0
  const dur = track.value.duration || 0
  if (!dist || !dur) return '--'
  const mps = dist / dur
  if (mps < 1) return (mps * 60).toFixed(1) + 'm/min'
  return mps.toFixed(1) + 'm/s'
})

const elevationGain = computed(() => {
  if (points.value.length < 2) return '0'
  let gain = 0
  for (let i = 1; i < points.value.length; i++) {
    const prev = points.value[i - 1].altitude || points.value[i - 1].alt || 0
    const curr = points.value[i].altitude || points.value[i].alt || 0
    if (curr > prev) gain += curr - prev
  }
  return gain.toFixed(0)
})

const elevationLoss = computed(() => {
  if (points.value.length < 2) return '0'
  let loss = 0
  for (let i = 1; i < points.value.length; i++) {
    const prev = points.value[i - 1].altitude || points.value[i - 1].alt || 0
    const curr = points.value[i].altitude || points.value[i].alt || 0
    if (curr < prev) loss += prev - curr
  }
  return loss.toFixed(0)
})

async function loadData() {
  loading.value = true
  try {
    const res = await api.get(`/tracks/${route.params.trackId}`)
    track.value = res.data.track || res.data
    points.value = res.data.points || []
    if (track.value.start_time) {
      const start = new Date(track.value.start_time)
      const end = track.value.end_time ? new Date(track.value.end_time) : new Date()
      track.value.duration = Math.floor((end - start) / 1000)
    }
    await nextTick()
    renderMap()
    renderElevation()
  } catch (e) {
    ElMessage.error('加载轨迹数据失败')
  } finally {
    loading.value = false
  }
}

function renderMap() {
  if (!mapRef.value || points.value.length === 0) return
  const AMap = window.AMap
  if (!AMap) {
    console.warn('AMap not loaded')
    return
  }

  map = new AMap.Map(mapRef.value, {
    zoom: 14,
    mapStyle: 'amap://styles/dark',
    viewMode: '2D'
  })

  const path = points.value
    .map(p => {
      const lng = parseFloat(p.longitude || p.lng)
      const lat = parseFloat(p.latitude || p.lat)
      if (isNaN(lng) || isNaN(lat)) return null
      return [lng, lat]
    })
    .filter(Boolean)

  if (path.length === 0) return

  map.add(new AMap.Polyline({
    path,
    strokeColor: '#00d4ff',
    strokeWeight: 4,
    strokeOpacity: 0.9,
    lineJoin: 'round',
    showDir: true,
    lineCap: 'round'
  }))

  new AMap.Marker({
    position: path[0],
    content: '<div style="background:#00e676;color:#000;padding:3px 10px;border-radius:12px;font-size:11px;font-weight:600;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.3)">起点</div>',
    offset: new AMap.Pixel(-20, -20),
    map
  })

  new AMap.Marker({
    position: path[path.length - 1],
    content: '<div style="background:#ff1744;color:#fff;padding:3px 10px;border-radius:12px;font-size:11px;font-weight:600;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.3)">终点</div>',
    offset: new AMap.Pixel(-20, -20),
    map
  })

  map.setFitView(null, false, [40, 40, 40, 40])
}

function renderElevation() {
  if (!elevChartRef.value || points.value.length === 0) return
  elevChart = echarts.init(elevChartRef.value)

  const altData = points.value.map(p => p.altitude || p.alt || 0)

  elevChart.setOption({
    backgroundColor: 'transparent',
    grid: { top: 8, right: 8, bottom: 20, left: 36 },
    xAxis: {
      type: 'category',
      data: points.value.map((_, i) => i + 1),
      axisLabel: { color: '#6b7394', fontSize: 9 },
      axisLine: { lineStyle: { color: '#2a3050' } }
    },
    yAxis: {
      type: 'value',
      axisLabel: { color: '#6b7394', fontSize: 9 },
      splitLine: { lineStyle: { color: 'rgba(0,212,255,0.08)' } }
    },
    series: [{
      data: altData,
      type: 'line',
      smooth: true,
      symbol: 'none',
      lineStyle: { color: '#00ff88', width: 1.5 },
      areaStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: 'rgba(0,255,136,0.25)' },
          { offset: 1, color: 'rgba(0,255,136,0)' }
        ])
      }
    }],
    tooltip: { trigger: 'axis' }
  })

  window.addEventListener('resize', handleResize)
}

function handleResize() {
  if (elevChart) elevChart.resize()
}

onMounted(loadData)
onUnmounted(() => {
  if (map) { map.destroy(); map = null }
  if (elevChart) { elevChart.dispose(); elevChart = null }
  window.removeEventListener('resize', handleResize)
})
</script>

<style scoped>
.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  padding: 0 4px;
}

.page-header h2 {
  font-size: 18px;
  font-weight: 600;
  margin: 0;
  text-align: center;
  flex: 1;
}

.back-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px 16px;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 500;
  color: #606266;
  background: #f5f7fa;
  border: 1px solid #e4e7ed;
  cursor: pointer;
  transition: all 0.2s;
}

.back-btn:hover {
  color: #409eff;
  border-color: #c6e2ff;
  background: #ecf5ff;
}

.info-card {
  margin-bottom: 8px;
}

.info-card :deep(.el-card__header) {
  padding: 8px 12px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.stats-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.stat-item {
  text-align: center;
  padding: 8px 4px;
  background: var(--el-fill-color-lighter);
  border-radius: 6px;
}

.stat-value {
  font-size: 16px;
  font-weight: 700;
  color: var(--el-text-color-primary);
  margin-bottom: 2px;
}

.stat-label {
  font-size: 11px;
  color: var(--el-text-color-secondary);
}

.alt-min { color: #3b82f6; }
.alt-max { color: #ef4444; }
.alt-gain { color: #22c55e; }
.alt-loss { color: #f97316; }

.compact-desc :deep(.el-descriptions__label) {
  padding: 4px 8px !important;
  font-size: 12px !important;
}

.compact-desc :deep(.el-descriptions__content) {
  padding: 4px 8px !important;
  font-size: 12px !important;
}

.map-card {
  height: calc(100vh - 100px);
}

.map-card :deep(.el-card__header) {
  padding: 8px 16px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.map-card :deep(.el-card__body) {
  padding: 12px;
  height: calc(100% - 40px);
}
</style>
