<template>
  <div class="login-page" :class="{ dark: isDark }">
    <div class="login-card">
      <!-- 品牌 -->
      <div class="brand">
        <div class="brand-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24">
            <path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>
          </svg>
        </div>
        <h1>RidgeGuard</h1>
        <p>穹脊守望者 · 后台管理系统</p>
      </div>

      <!-- 表单 -->
      <el-form ref="formRef" :model="form" :rules="rules" @keyup.enter="handleLogin">
        <el-form-item prop="username">
          <el-input v-model="form.username" placeholder="管理员账号" prefix-icon="User" size="large" />
        </el-form-item>
        <el-form-item prop="password">
          <el-input v-model="form.password" placeholder="密码" type="password" prefix-icon="Lock" size="large" show-password />
        </el-form-item>
        <el-form-item>
          <el-button class="login-btn" size="large" :loading="loading" @click="handleLogin">
            登 录
          </el-button>
        </el-form-item>
      </el-form>

      <!-- 主题切换 -->
      <div class="login-footer">
        <button class="theme-switch" @click="toggleTheme">
          <svg v-if="!isDark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
          <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/></svg>
          <span>{{ isDark ? '亮色模式' : '暗色模式' }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import api from '../api'

const router = useRouter()
const formRef = ref()
const loading = ref(false)
const isDark = ref(localStorage.getItem('admin_theme') === 'dark')
const form = reactive({ username: '', password: '' })
const rules = {
  username: [{ required: true, message: '请输入账号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
}

function toggleTheme() {
  isDark.value = !isDark.value
  document.documentElement.classList.toggle('dark', isDark.value)
  localStorage.setItem('admin_theme', isDark.value ? 'dark' : 'light')
}

async function handleLogin() {
  try { await formRef.value.validate() } catch { return }
  loading.value = true
  try {
    const res = await api.post('/login', form)
    localStorage.setItem('admin_token', res.data.token)
    localStorage.setItem('admin_info', JSON.stringify(res.data.admin))
    ElMessage.success('登录成功')
    router.push('/dashboard')
  } catch {} finally { loading.value = false }
}

onMounted(() => {
  document.documentElement.classList.toggle('dark', isDark.value)
})
</script>

<style scoped>
.login-page {
  width: 100%;
  height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-page, #f0f2f5);
  transition: background 0.3s;
}

.login-card {
  width: 380px;
  padding: 40px 36px 28px;
  background: var(--bg-surface, #fff);
  border: 1px solid var(--border, #e5e7eb);
  border-radius: var(--radius-xl, 18px);
  box-shadow: var(--shadow-xl, 0 8px 32px rgba(0,0,0,0.10));
}

.brand {
  text-align: center;
  margin-bottom: 32px;
}
.brand-icon {
  width: 48px;
  height: 48px;
  margin: 0 auto 14px;
  background: var(--primary, #6366f1);
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
}
.brand h1 {
  font-size: 20px;
  font-weight: 800;
  color: var(--text-1, #1a1a2e);
  letter-spacing: -0.5px;
  margin-bottom: 4px;
}
.brand p {
  font-size: 13px;
  color: var(--text-3, #a0aec0);
  font-weight: 500;
}

.login-btn {
  width: 100%;
  height: 44px;
  font-size: 14px;
  font-weight: 600;
  border-radius: var(--radius-sm, 6px) !important;
  background: var(--primary, #6366f1) !important;
  border-color: var(--primary, #6366f1) !important;
  color: #fff !important;
  letter-spacing: 2px;
}
.login-btn:hover {
  background: var(--primary-hover, #4f46e5) !important;
}

.login-footer {
  text-align: center;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--border, #e5e7eb);
}
.theme-switch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border: none;
  background: var(--bg-surface-alt, #f7f8fa);
  border-radius: var(--radius-sm, 6px);
  color: var(--text-3, #a0aec0);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s;
}
.theme-switch:hover {
  background: var(--primary-light, rgba(99,102,241,0.08));
  color: var(--primary, #6366f1);
}
</style>
