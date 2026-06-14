<template>
  <div>
    <div class="page-header"><h2>预警管理</h2></div>
    <div class="filter-bar">
      <el-select v-model="filters.status" placeholder="状态" clearable style="width:120px" @change="loadData">
        <el-option label="活跃" value="active" /><el-option label="已解除" value="resolved" />
      </el-select>
      <el-select v-model="filters.type" placeholder="类型" clearable style="width:140px" @change="loadData">
        <el-option v-for="(v, k) in ALERT_TYPES" :key="k" :label="v.label" :value="k" />
      </el-select>
      <el-select v-model="filters.severity" placeholder="严重程度" clearable style="width:120px" @change="loadData">
        <el-option v-for="(v, k) in SEVERITY_MAP" :key="k" :label="v.label" :value="k" />
      </el-select>
      <el-button type="primary" @click="loadData">搜索</el-button>
    </div>

    <el-card shadow="never">
      <el-table :data="list" stripe v-loading="loading">
        <el-table-column prop="id" label="ID" width="60" />
        <el-table-column label="类型" width="100">
          <template #default="{ row }">
            <el-tag :color="ALERT_TYPES[row.type]?.color" effect="dark" size="small">
              {{ ALERT_TYPES[row.type]?.label || row.type }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="title" label="标题" min-width="160" />
        <el-table-column prop="nick_name" label="用户" width="100" />
        <el-table-column label="严重程度" width="100">
          <template #default="{ row }">
            <el-tag :type="SEVERITY_MAP[row.severity]?.type || 'info'" size="small">
              {{ SEVERITY_MAP[row.severity]?.label || row.severity }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="80">
          <template #default="{ row }">
            <el-tag :type="row.status === 'active' ? 'danger' : 'success'" size="small">
              {{ row.status === 'active' ? '活跃' : '已解除' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="created_at" label="时间" width="170">
          <template #default="{ row }">{{ formatTime(row.created_at) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-popconfirm v-if="row.status === 'active'" title="确定解除该预警？" @confirm="resolveAlert(row.id)">
              <template #reference><el-button link type="success" size="small">解除</el-button></template>
            </el-popconfirm>
            <el-popconfirm title="确定删除该预警？" @confirm="deleteAlert(row.id)">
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
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import api from '../../api'
import { formatTime, ALERT_TYPES, SEVERITY_MAP } from '../../utils/format'

const list = ref([])
const loading = ref(false)
const page = ref(1)
const pageSize = 20
const total = ref(0)
const filters = reactive({ status: '', type: '', severity: '' })

async function loadData() {
  loading.value = true
  try {
    const res = await api.get('/alerts', { params: { ...filters, page: page.value, pageSize } })
    list.value = res.data.list
    total.value = res.data.total
  } catch {} finally { loading.value = false }
}

async function resolveAlert(id) {
  try {
    await api.post(`/alerts/${id}/resolve`)
    ElMessage.success('已解除')
    loadData()
  } catch {}
}

async function deleteAlert(id) {
  try {
    await api.delete(`/alerts/${id}`)
    ElMessage.success('已删除')
    loadData()
  } catch {}
}

onMounted(loadData)
</script>
