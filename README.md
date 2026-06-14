# PerilLink — 小程序后台管理系统

> 穹脊守望者 · 后台管理 | 险境互联 · 东华理工大学

<p align="center">
  <img src="https://img.shields.io/badge/Vue-3.x-brightgreen" alt="Vue 3">
  <img src="https://img.shields.io/badge/Element_Plus-2.x-blue" alt="Element Plus">
  <img src="https://img.shields.io/badge/Vite-5.x-purple" alt="Vite">
</p>

---

## 📖 项目简介

穹脊守望者后台管理系统是基于 Vue 3 + Element Plus 构建的管理后台，用于管理小程序的用户、设备、轨迹、预警、团队等数据。

## ✨ 核心功能

| 模块 | 功能 |
|------|------|
| 📊 仪表盘 | 全局统计概览（用户/设备/预警/轨迹） |
| 👤 用户管理 | 用户列表、详情、启/禁用、删除 |
| ⌚ 设备管理 | 设备列表、强制解绑、删除 |
| 🛤️ 轨迹管理 | 轨迹列表、详情（地图+海拔图）、删除 |
| 🚨 预警管理 | 预警列表、解除、删除 |
| 👥 团队管理 | 团队列表、详情、解散、移除成员 |
| ⚙️ 系统设置 | 系统配置 |

## 🖥️ 界面预览

### 轨迹详情页
- 左侧：轨迹统计（距离/时长/点数/均速）、海拔信息（最低/最高/爬升/下降）、基本信息
- 右侧：高德地图显示轨迹折线（起点/终点标记）、海拔剖面图（ECharts）

### 轨迹列表页
- 支持搜索、分页
- 显示：ID、轨迹名称、用户、距离、时长、点数、状态、开始时间

## 📁 项目结构

```
admin/
├── index.html              # 入口 HTML（含高德地图 JS API）
├── package.json            # 依赖配置
├── vite.config.js          # Vite 构建配置
└── src/
    ├── main.js             # Vue 入口
    ├── App.vue             # 根组件
    ├── api/
    │   └── index.js        # API 请求封装
    ├── router/
    │   └── index.js        # 路由配置
    ├── styles/
    │   └── global.css      # 全局样式
    ├── utils/
    │   └── format.js       # 格式化工具（时间/距离/时长）
    └── views/
        ├── Layout.vue      # 布局组件（侧边栏+顶栏）
        ├── Login.vue       # 登录页
        ├── dashboard/
        │   └── Dashboard.vue
        ├── user/
        │   ├── UserList.vue
        │   └── UserDetail.vue
        ├── device/
        │   └── DeviceList.vue
        ├── track/
        │   ├── TrackList.vue
        │   └── TrackDetail.vue
        ├── alert/
        │   └── AlertList.vue
        ├── team/
        │   ├── TeamList.vue
        │   └── TeamDetail.vue
        └── system/
            └── Settings.vue
```

## 🚀 快速开始

### 安装依赖

```bash
npm install
```

### 开发模式

```bash
npm run dev
```

访问 http://localhost:5173

### 生产构建

```bash
npm run build
```

构建产物在 `dist/` 目录

### 部署

```bash
# 将 dist/ 目录复制到服务器
cp -r dist/ /var/www/admin/

# Nginx 配置
location /admin {
    root /var/www;
    index index.html;
    try_files $uri $uri/ /admin/index.html;
}
```

## 🔌 API 接口

管理后台通过 `/api/admin/` 前缀调用后端接口：

| 接口 | 说明 |
|------|------|
| `POST /admin/login` | 管理员登录 |
| `GET /admin/users` | 用户列表 |
| `GET /admin/users/:id` | 用户详情 |
| `PUT /admin/users/:id/status` | 启用/禁用用户 |
| `DELETE /admin/users/:id` | 删除用户 |
| `GET /admin/devices` | 设备列表 |
| `POST /admin/devices/:id/unbind` | 强制解绑 |
| `GET /admin/tracks` | 轨迹列表 |
| `GET /admin/tracks/:id` | 轨迹详情（含轨迹点） |
| `DELETE /admin/tracks/:id` | 删除轨迹 |
| `GET /admin/alerts` | 预警列表 |
| `POST /admin/alerts/:id/resolve` | 解除预警 |
| `GET /admin/teams` | 团队列表 |
| `GET /admin/stats` | 全局统计 |

## 🛠️ 技术栈

| 技术 | 说明 |
|------|------|
| Vue 3 | 前端框架（Composition API） |
| Element Plus | UI 组件库 |
| Vue Router | 路由管理 |
| Axios | HTTP 请求 |
| ECharts | 数据可视化（海拔剖面图） |
| 高德地图 JS API 2.0 | 轨迹地图展示 |
| Vite | 构建工具 |

## 👥 开发团队

- **团队名称**：险境互联
- **所属院校**：东华理工大学
