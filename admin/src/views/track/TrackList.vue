<template>
  <div>
    <div class="page-header"><h2>轨迹管理</h2></div>
    <div class="filter-bar">
      <el-input v-model="keyword" placeholder="搜索轨迹名/用户名" prefix-icon="Search" clearable style="width:260px" @clear="loadData" @keyup.enter="loadData" />
      <el-button type="primary" @click="loadData">搜索</el-button>
    </div>

    <el-card shadow="never">
      <el-table :data="list" stripe v-loading="loading" row-key="id"
        @row-click="row => router.push(`/tracks/${row.id}`)"
        style="cursor:pointer; width:100%">
        <el-table-column prop="id" label="ID" width="55" align="center" />
        <el-table-column prop="name" label="轨迹名称" align="center" show-overflow-tooltip />
        <el-table-column prop="nick_name" label="用户" width="80" align="center" show-overflow-tooltip />
        <el-table-column label="距离" width="90" align="center">
          <template #default="{ row }">{{ formatDistance(row.total_distance || row.distance) }}</template>
        </el-table-column>
        <el-table-column label="时长" width="90" align="center">
          <template #default="{ row }">{{ formatDuration(row.duration) }}</template>
        </el-table-column>
        <el-table-column prop="point_count" label="点数" width="60" align="center" />
        <el-table-column label="状态" width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 'recording' ? 'warning' : 'success'" size="small" effect="dark">
              {{ row.status === 'recording' ? '记录中' : '已完成' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="开始时间" width="170" align="center">
          <template #default="{ row }">{{ formatTime(row.start_time || row.created_at) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="70" fixed="right" align="center">
          <template #default="{ row }">
            <el-popconfirm title="确定删除？" @confirm="deleteTrack(row.id)">
              <template #reference><el-button link type="danger" size="small" @click.stop>删除</el-button></template>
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
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import api from '../../api'
import { formatTime, formatDistance, formatDuration } from '../../utils/format'

const router = useRouter()
const list = ref([])
const loading = ref(false)
const page = ref(1)
const pageSize = 20
const total = ref(0)
const keyword = ref('')

async function loadData() {
  loading.value = true
  try {
    const res = await api.get('/tracks', { params: { keyword: keyword.value, page: page.value, pageSize } })
    list.value = (res.data.list || []).map(row => {
      if (row.start_time && !row.duration) {
        const start = new Date(row.start_time)
        const end = row.end_time ? new Date(row.end_time) : new Date()
        row.duration = Math.floor((end - start) / 1000)
      }
      return row
    })
    total.value = res.data.total
  } catch (e) {
    ElMessage.error('加载失败')
  } finally {
    loading.value = false
  }
}

async function deleteTrack(id) {
  try {
    await api.delete(`/tracks/${id}`)
    ElMessage.success('已删除')
    loadData()
  } catch (e) {
    ElMessage.error('删除失败')
  }
}

onMounted(loadData)
</script>

<style scoped>
.page-header h2 {
  font-size: 20px;
  font-weight: 600;
  margin: 0;
}

.filter-bar {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
}
</style>
