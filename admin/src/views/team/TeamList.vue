<template>
  <div>
    <div class="page-header"><h2>队伍管理</h2></div>
    <div class="filter-bar">
      <el-input v-model="keyword" placeholder="搜索队伍名/创建者" prefix-icon="Search" clearable style="width:260px" @clear="loadData" @keyup.enter="loadData" />
      <el-button type="primary" @click="loadData">搜索</el-button>
    </div>

    <el-card shadow="never">
      <el-table :data="list" stripe v-loading="loading" row-key="id" @row-click="row => router.push(`/teams/${row.id}`)">
        <el-table-column prop="id" label="ID" width="60" />
        <el-table-column prop="name" label="队伍名称" width="160" />
        <el-table-column prop="team_code" label="邀请码" width="100">
          <template #default="{ row }">
            <el-tag effect="plain" size="small">{{ row.team_code }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="creator_name" label="创建者" width="120" />
        <el-table-column label="成员数" width="100">
          <template #default="{ row }">{{ row.member_count || 0 }} / {{ row.max_members || 20 }}</template>
        </el-table-column>
        <el-table-column label="在线" width="80">
          <template #default="{ row }">
            <span style="color:var(--green)">{{ row.online_count || 0 }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="created_at" label="创建时间" width="170">
          <template #default="{ row }">{{ formatTime(row.created_at) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="100" fixed="right">
          <template #default="{ row }">
            <el-popconfirm title="确定解散该队伍？所有成员将被移出。" @confirm="disbandTeam(row.id)">
              <template #reference>
                <el-button link type="danger" size="small" @click.stop>解散</el-button>
              </template>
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
import { formatTime } from '../../utils/format'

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
    const res = await api.get('/teams', { params: { keyword: keyword.value, page: page.value, pageSize } })
    list.value = res.data.list
    total.value = res.data.total
  } catch {} finally { loading.value = false }
}

async function disbandTeam(id) {
  try {
    await api.post(`/teams/${id}/disband`)
    ElMessage.success('队伍已解散')
    loadData()
  } catch {}
}

onMounted(loadData)
</script>
