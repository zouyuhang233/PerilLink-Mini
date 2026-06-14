<template>
  <div v-loading="loading">
    <div class="page-header">
      <div style="display:flex;align-items:center;gap:12px">
        <el-button @click="router.back()" style="padding:8px 16px">
          <el-icon style="margin-right:4px"><ArrowLeft /></el-icon> 返回
        </el-button>
        <h2>用户详情</h2>
      </div>
    </div>

    <el-row :gutter="16">
      <el-col :span="8">
        <el-card shadow="never">
          <template #header><span>基本信息</span></template>
          <el-descriptions :column="1" border>
            <el-descriptions-item label="ID">{{ user.id }}</el-descriptions-item>
            <el-descriptions-item label="用户名">{{ user.username }}</el-descriptions-item>
            <el-descriptions-item label="昵称">{{ user.nick_name || '--' }}</el-descriptions-item>
            <el-descriptions-item label="手机">{{ user.phone || '--' }}</el-descriptions-item>
            <el-descriptions-item label="性别">{{ ['未知','男','女'][user.gender] || '未知' }}</el-descriptions-item>
            <el-descriptions-item label="状态">
              <el-tag :type="user.status === 1 ? 'success' : 'danger'" size="small">
                {{ user.status === 1 ? '正常' : '禁用' }}
              </el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="队伍">
              <el-tag v-if="user.team_name" size="small">{{ user.team_name }}</el-tag>
              <span v-else class="text-dim">未加入</span>
            </el-descriptions-item>
            <el-descriptions-item label="注册时间">{{ formatTime(user.created_at) }}</el-descriptions-item>
          </el-descriptions>
        </el-card>
      </el-col>

      <el-col :span="16">
        <el-card shadow="never">
          <template #header><span>绑定设备</span></template>
          <el-table :data="devices" stripe size="small" empty-text="暂无设备">
            <el-table-column prop="device_id" label="设备ID" width="140" />
            <el-table-column prop="name" label="名称" width="120" />
            <el-table-column prop="type" label="类型" width="80" />
            <el-table-column label="电量" width="120">
              <template #default="{ row }">
                <el-progress :percentage="row.battery || 0" :stroke-width="6" />
              </template>
            </el-table-column>
            <el-table-column label="最后上报" width="170">
              <template #default="{ row }">{{ formatTime(row.last_report) }}</template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16" style="margin-top:16px">
      <el-col :span="12">
        <el-card shadow="never">
          <template #header><span>轨迹记录</span></template>
          <el-table :data="tracks" stripe size="small" empty-text="暂无轨迹">
            <el-table-column prop="name" label="名称" />
            <el-table-column label="距离" width="80">
              <template #default="{ row }">{{ formatDistance(row.distance) }}</template>
            </el-table-column>
            <el-table-column prop="created_at" label="时间" width="170">
              <template #default="{ row }">{{ formatTime(row.created_at) }}</template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
      <el-col :span="12">
        <el-card shadow="never">
          <template #header><span>预警记录</span></template>
          <el-table :data="alerts" stripe size="small" empty-text="暂无预警">
            <el-table-column label="类型" width="90">
              <template #default="{ row }">
                <el-tag :color="ALERT_TYPES[row.type]?.color" effect="dark" size="small">
                  {{ ALERT_TYPES[row.type]?.label || row.type }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="title" label="标题" />
            <el-table-column label="状态" width="70">
              <template #default="{ row }">
                <el-tag :type="row.status === 'active' ? 'danger' : 'success'" size="small">
                  {{ row.status === 'active' ? '活跃' : '已解除' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="created_at" label="时间" width="170">
              <template #default="{ row }">{{ formatTime(row.created_at) }}</template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '../../api'
import { formatTime, formatDistance, ALERT_TYPES } from '../../utils/format'

const route = useRoute()
const router = useRouter()
const loading = ref(false)
const user = ref({})
const devices = ref([])
const tracks = ref([])
const alerts = ref([])

async function loadData() {
  loading.value = true
  try {
    const res = await api.get(`/users/${route.params.id}`)
    user.value = res.data.user || res.data
    devices.value = res.data.devices || []
    tracks.value = res.data.tracks || []
    alerts.value = res.data.alerts || []
  } catch {} finally { loading.value = false }
}

onMounted(loadData)
</script>

<style scoped>
.text-dim { color: var(--el-text-color-secondary); font-size: 13px; }
</style>
