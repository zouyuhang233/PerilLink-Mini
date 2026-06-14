import { createRouter, createWebHashHistory } from 'vue-router'

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('../views/Login.vue')
  },
  {
    path: '/',
    component: () => import('../views/Layout.vue'),
    redirect: '/dashboard',
    children: [
      { path: 'dashboard', name: 'Dashboard', component: () => import('../views/dashboard/Dashboard.vue'), meta: { title: '仪表盘' } },
      { path: 'users', name: 'UserList', component: () => import('../views/user/UserList.vue'), meta: { title: '用户管理' } },
      { path: 'users/:id', name: 'UserDetail', component: () => import('../views/user/UserDetail.vue'), meta: { title: '用户详情' } },
      { path: 'devices', name: 'DeviceList', component: () => import('../views/device/DeviceList.vue'), meta: { title: '设备管理' } },
      { path: 'teams', name: 'TeamList', component: () => import('../views/team/TeamList.vue'), meta: { title: '队伍管理' } },
      { path: 'teams/:id', name: 'TeamDetail', component: () => import('../views/team/TeamDetail.vue'), meta: { title: '队伍详情' } },
      { path: 'alerts', name: 'AlertList', component: () => import('../views/alert/AlertList.vue'), meta: { title: '预警管理' } },
      { path: 'tracks', name: 'TrackList', component: () => import('../views/track/TrackList.vue'), meta: { title: '轨迹管理' } },
      { path: 'tracks/:trackId', name: 'TrackDetail', component: () => import('../views/track/TrackDetail.vue'), meta: { title: '轨迹详情' } },
      { path: 'settings', name: 'Settings', component: () => import('../views/system/Settings.vue'), meta: { title: '系统设置' } }
    ]
  }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

router.beforeEach((to, from, next) => {
  const token = localStorage.getItem('admin_token')
  if (to.path !== '/login' && !token) {
    next('/login')
  } else if (to.path === '/login' && token) {
    next('/dashboard')
  } else {
    next()
  }
})

export default router
