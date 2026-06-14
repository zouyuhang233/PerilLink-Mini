<template>
  <div v-loading="loading">
    <div class="page-header">
      <el-button link @click="router.back()"><el-icon><ArrowLeft /></el-icon> 返回</el-button>
      <h2>队伍详情</h2>
    </div>

    <el-row :gutter="16">
      <el-col :span="8">
        <el-card shadow="never">
          <template #header><span>队伍信息</span></template>
          <el-descriptions :column="1" border>
            <el-descriptions-item label="ID">{{ team.id }}</el-descriptions-item>
            <el-descriptions-item label="名称">{{ team.name }}</el-descriptions-item>
            <el-descriptions-item label="邀请码">
              <el-tag effect="plain" size="small">{{ team.team_code }}</el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="创建者">{{ team.creator_name }}</el-descriptions-item>
            <el-descriptions-item label="成员上限">{{ team.max_members || 20 }}</el-descriptions-item>
            <el-descriptions-item label="创建时间">{{ formatTime(team.created_at) }}</el-descriptions-item>
          </el-descriptions>
        </el-card>
      </el-col>

      <el-col :span="16">
        <el-card shadow="never">
          <template #header><span>成员列表（{{ members.length }}人）</span></template>
          <el-table :data="members" stripe size="small">
            <el-table-column prop="user_id" label="用户ID" width="80" />
            <el-table-column prop="nick_name" label="昵称" width="120" />
            <el-table-column prop="username" label="用户名" width="120" />
            <el-table-column label="角色" width="80">
              <template #default="{ row }">
                <el-tag :type="row.role === 'leader' ? 'warning' : 'info'" size="small">
                  {{ row.role === 'leader' ? '队长' : '成员' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="80">
              <template #default="{ row }">
                <el-tag :type="row.online ? 'success' : 'info'" size="small">
                  {{ row.online ? '在线' : '离线' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="joined_at" label="加入时间" width="170">
              <template #default="{ row }">{{ formatTime(row.joined_at) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="80">
              <template #default="{ row }">
                <el-popconfirm v-if="row.role !== 'leader'" title="确定移除该成员？" @confirm="removeMember(row.user_id)">
                  <template #reference><el-button link type="danger" size="small">移除</el-button></template>
                </el-popconfirm>
              </template>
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
import { ElMessage } from 'element-plus'
import api from '../../api'
import { formatTime } from '../../utils/format'

const route = useRoute()
const router = useRouter()
const loading = ref(false)
const team = ref({})
const members = ref([])

async function loadData() {
  loading.value = true
  try {
    const res = await api.get(`/teams/${route.params.id}`)
    team.value = res.data.team || res.data
    members.value = res.data.members || []
  } catch {} finally { loading.value = false }
}

async function removeMember(userId) {
  try {
    await api.delete(`/teams/${route.params.id}/member/${userId}`)
    ElMessage.success('已移除')
    loadData()
  } catch {}
}

onMounted(loadData)
</script>
