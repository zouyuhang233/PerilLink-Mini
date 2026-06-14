<template>
  <div class="dashboard">
    <!-- 统计卡片 -->
    <div class="stats-row">
      <div class="stat-card" v-for="s in statsCards" :key="s.key">
        <div class="stat-top">
          <div class="stat-icon" :style="{ background: s.bg, color: s.color }">
            <el-icon :size="18"><component :is="s.icon" /></el-icon>
          </div>
          <span class="stat-badge" :style="{ color: s.color, background: s.bg }">{{ s.suffix }}</span>
        </div>
        <div class="stat-value">{{ stats[s.key] ?? '—' }}</div>
        <div class="stat-label">{{ s.label }}</div>
      </div>
    </div>

    <!-- 图表行 -->
    <div class="charts-row">
      <div class="card chart-card chart-wide">
        <div class="card-head">
          <span class="card-title">用户注册趋势</span>
          <span class="card-tag">近 30 天</span>
        </div>
        <div ref="userChartRef" style="height:260px"></div>
      </div>
      <div class="card chart-card chart-narrow">
        <div class="card-head">
          <span class="card-title">预警类型分布</span>
          <span class="card-tag">全部</span>
        </div>
        <div ref="alertChartRef" style="height:260px"></div>
      </div>
    </div>

    <!-- 最近预警 -->
    <div class="card">
      <div class="card-head">
        <span class="card-title">最近预警</span>
        <span class="card-tag">最近 10 条</span>
      </div>
      <el-table :data="recentAlerts" stripe>
        <el-table-column prop="type" label="类型" width="100">
          <template #default="{ row }">
            <span class="type-pill" :style="getTypeStyle(row.type)">{{ getTypeLabel(row.type) }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="title" label="标题" min-width="160" />
        <el-table-column prop="nick_name" label="用户" width="100" />
        <el-table-column prop="severity" label="严重程度" width="100">
          <template #default="{ row }">
            <span class="sev-dot" :class="'sev-' + row.severity"></span>
            {{ sevLabels[row.severity] || row.severity }}
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="90">
          <template #default="{ row }">
            <span class="status-pill" :class="row.status === 'active' ? 's-active' : 's-resolved'">
              {{ row.status === 'active' ? '活跃' : '已解除' }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="created_at" label="时间" width="160">
          <template #default="{ row }">{{ formatTime(row.created_at) }}</template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, reactive, nextTick } from 'vue'
import * as echarts from 'echarts'
import api from '../../api'
import { formatTime, ALERT_TYPES } from '../../utils/format'

const stats = reactive({})
const recentAlerts = ref([])
const userChartRef = ref()
const alertChartRef = ref()

const statsCards = [
  { key: 'totalUsers',   label: '注册用户', icon: 'User',          color: '#6366f1', bg: 'rgba(99,102,241,0.08)',  suffix: '人' },
  { key: 'onlineUsers',  label: '在线人数', icon: 'Connection',    color: '#10b981', bg: 'rgba(16,185,129,0.08)',  suffix: '人' },
  { key: 'totalTeams',   label: '队伍总数', icon: 'UserFilled',    color: '#f59e0b', bg: 'rgba(245,158,11,0.08)',  suffix: '支' },
  { key: 'activeAlerts', label: '活跃预警', icon: 'Bell',          color: '#ef4444', bg: 'rgba(239,68,68,0.08)',   suffix: '条' },
]

const sevLabels = { low: '低', medium: '中', high: '高', critical: '紧急' }

function getTypeLabel(type) { return ALERT_TYPES[type]?.label || type }
function getTypeStyle(type) {
  const c = ALERT_TYPES[type]?.color || '#999'
  return { color: c, background: c + '14' }
}

async function loadStats() {
  try { const res = await api.get('/stats'); Object.assign(stats, res.data) } catch {}
}

async function loadTrend() {
  try {
    const res = await api.get('/stats/trend')
    const { userTrend, alertByType } = res.data
    await nextTick()

    const isDark = document.documentElement.classList.contains('dark')
    const text2 = isDark ? '#94a3b8' : '#6b7280'
    const text3 = isDark ? '#64748b' : '#9ca3af'
    const gridLine = isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)'
    const tooltipBg = isDark ? '#1e2235' : '#fff'
    const tooltipBorder = isDark ? '#2d3148' : '#e5e7eb'
    const tooltipText = isDark ? '#e2e8f0' : '#1a1a2e'

    // 用户趋势
    const userChart = echarts.init(userChartRef.value)
    userChart.setOption({
      backgroundColor: 'transparent',
      grid: { top: 16, right: 16, bottom: 28, left: 44 },
      xAxis: {
        type: 'category',
        data: userTrend.map(d => d.date?.slice(5)),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: text3, fontSize: 11 }
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: gridLine } },
        axisLabel: { color: text3, fontSize: 11 }
      },
      series: [{
        data: userTrend.map(d => d.count),
        type: 'line',
        smooth: true,
        lineStyle: { color: '#6366f1', width: 2.5 },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(99,102,241,0.15)' },
            { offset: 1, color: 'rgba(99,102,241,0)' }
          ])
        },
        itemStyle: { color: '#6366f1' },
        symbol: 'circle',
        symbolSize: 5
      }],
      tooltip: {
        trigger: 'axis',
        backgroundColor: tooltipBg,
        borderColor: tooltipBorder,
        textStyle: { color: tooltipText, fontSize: 12 },
        borderWidth: 1,
        padding: [8, 12]
      }
    })

    // 预警饼图
    const colors = ['#ef4444', '#f97316', '#3b82f6', '#f59e0b', '#ec4899', '#8b5cf6']
    const alertChart = echarts.init(alertChartRef.value)
    alertChart.setOption({
      backgroundColor: 'transparent',
      series: [{
        type: 'pie',
        radius: ['45%', '72%'],
        center: ['50%', '50%'],
        data: alertByType.map((d, i) => ({
          name: ALERT_TYPES[d.type]?.label || d.type,
          value: d.count,
          itemStyle: { color: colors[i % colors.length] }
        })),
        label: { color: text2, fontSize: 11, formatter: '{b}\n{d}%' },
        emphasis: { itemStyle: { shadowBlur: 8, shadowColor: 'rgba(0,0,0,0.15)' } },
        itemStyle: { borderRadius: 4, borderColor: isDark ? '#1a1d2e' : '#fff', borderWidth: 2 }
      }],
      tooltip: {
        trigger: 'item',
        backgroundColor: tooltipBg,
        borderColor: tooltipBorder,
        textStyle: { color: tooltipText, fontSize: 12 },
        borderWidth: 1,
        padding: [8, 12]
      }
    })

    window.addEventListener('resize', () => { userChart.resize(); alertChart.resize() })
  } catch {}
}

async function loadRecentAlerts() {
  try {
    const res = await api.get('/alerts', { params: { pageSize: 10 } })
    recentAlerts.value = res.data.list || []
  } catch {}
}

onMounted(() => {
  loadStats()
  loadTrend()
  loadRecentAlerts()
})
</script>

<style scoped>
.dashboard {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* ── 统计卡片 ── */
.stats-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}
.stat-card {
  background: var(--bg-surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  padding: 18px 20px;
  transition: all var(--transition);
}
.stat-card:hover {
  box-shadow: var(--shadow-md);
  transform: translateY(-1px);
}
.stat-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.stat-icon {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.stat-badge {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 4px;
}
.stat-value {
  font-size: 26px;
  font-weight: 800;
  color: var(--text-1);
  line-height: 1;
  letter-spacing: -1px;
  font-variant-numeric: tabular-nums;
}
.stat-label {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 6px;
  font-weight: 500;
}

/* ── 图表行 ── */
.charts-row {
  display: grid;
  grid-template-columns: 1.6fr 1fr;
  gap: 16px;
}
.card {
  background: var(--bg-surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  padding: 20px;
  transition: background var(--transition), border var(--transition);
}
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}
.card-title {
  font-size: 14px;
  font-weight: 700;
  color: var(--text-1);
}
.card-tag {
  font-size: 11px;
  color: var(--text-3);
  background: var(--bg-surface-alt);
  padding: 2px 10px;
  border-radius: 4px;
  font-weight: 500;
}

/* ── 类型/状态 pill ── */
.type-pill {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
}
.sev-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  margin-right: 4px;
  vertical-align: middle;
}
.sev-low    { background: var(--green); }
.sev-medium { background: var(--orange); }
.sev-high   { background: var(--red); }
.sev-critical { background: #dc2626; }

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
}
.s-active {
  color: var(--red);
  background: var(--red-bg);
}
.s-active::before {
  content: '';
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--red);
  animation: blink 2s infinite;
}
.s-resolved {
  color: var(--green);
  background: var(--green-bg);
}
@keyframes blink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
}
</style>
