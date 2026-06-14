<template>
  <div>
    <div class="page-header"><h2>设备管理</h2></div>
    <div class="filter-bar">
      <el-input v-model="keyword" placeholder="搜索设备ID/名称/用户" prefix-icon="Search" clearable style="width:280px" @clear="loadData" @keyup.enter="loadData" />
      <el-button type="primary" @click="loadData">搜索</el-button>
    </div>

    <el-card shadow="never">
      <el-table :data="list" stripe v-loading="loading">
        <el-table-column prop="device_id" label="设备ID" width="140" />
        <el-table-column prop="name" label="名称" width="140" />
        <el-table-column prop="type" label="类型" width="80" />
        <el-table-column label="电量" width="140">
          <template #default="{ row }">
            <el-progress :percentage="row.battery || 0" :color="batteryColor(row.battery)" :stroke-width="8" />
          </template>
        </el-table-column>
        <el-table-column label="绑定用户" width="120">
          <template #default="{ row }">{{ row.nick_name || row.username || '未绑定' }}</template>
        </el-table-column>
        <el-table-column label="最后上报" width="170">
          <template #default="{ row }">{{ formatTime(row.last_report) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="80">
          <template #default="{ row }">
            <el-tag :type="isOnline(row) ? 'success' : 'info'" size="small">
              {{ isOnline(row) ? '在线' : '离线' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-popconfirm title="确定解绑该设备？" @confirm="unbindDevice(row.device_id)">
              <template #reference><el-button link type="warning" size="small" :disabled="!row.user_id">解绑</el-button></template>
            </el-popconfirm>
            <el-popconfirm title="确定删除该设备？" @confirm="deleteDevice(row.device_id)">
              <template #reference><el-button link type="danger" size="small">删除</el-button></template>
            </el-popconfirm>
          </template>
        </el-table-column>
      </el-table>
      <div style="margin-top:16px;display:flex;justify-content:flex-end">
        <el-pagination v-model:current-page="page" :page-size="pageSize" :total="total" layout="total, prev, pager, next" @current-change="loadData" />
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import api from '../../api'
import { formatTime } from '../../utils/format'

const list = ref([])
const loading = ref(false)
const page = ref(1)
const pageSize = 20
const total = ref(0)
const keyword = ref('')

function batteryColor(b) { return (b || 0) > 60 ? 'var(--green)' : (b || 0) > 20 ? 'var(--orange)' : 'var(--red)' }
function isOnline(row) { return row.last_report && (Date.now() - new Date(row.last_report).getTime()) < 300000 }

async function loadData() {
  loading.value = true
  try {
    const res = await api.get('/devices', { params: { keyword: keyword.value, page: page.value, pageSize } })
    list.value = res.data.list
    total.value = res.data.total
  } catch {} finally { loading.value = false }
}

async function unbindDevice(deviceId) {
  try {
    await api.post(`/devices/${deviceId}/unbind`)
    ElMessage.success('已解绑')
    loadData()
  } catch {}
}

async function deleteDevice(deviceId) {
  try {
    await api.delete(`/devices/${deviceId}`)
    ElMessage.success('已删除')
    loadData()
  } catch {}
}

onMounted(loadData)
</script>
