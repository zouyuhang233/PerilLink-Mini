# PerilLink — 穹脊守望者

> 智能户外探险安全监控平台 | 险境互联 · 东华理工大学

<p align="center">
  <img src="https://img.shields.io/badge/微信小程序-原生开发-blue" alt="WeChat Mini Program">
  <img src="https://img.shields.io/badge/Node.js-18.x-green" alt="Node.js">
  <img src="https://img.shields.io/badge/MySQL-8.0-orange" alt="MySQL">
  <img src="https://img.shields.io/badge/版本-V2.7.1-brightgreen" alt="Version">
</p>

---

## 📖 项目简介

穹脊守望者（PerilLink）是一款面向户外探险活动的智能安全监控系统，专为登山、徒步、野外探险等场景设计。通过物联网设备、移动应用、可视化大屏和后台管理系统的深度整合，实现对户外活动人员的全方位安全监护。

## ✨ 核心功能

| 功能 | 说明 |
|------|------|
| 🛰️ 团队实时定位 | 高德地图 + GPS，每 30 秒上报位置 |
| 📍 GPS 轨迹记录 | 后台持续定位，每 10 秒批量上报，支持回放 |
| 🚨 险情预警 | 6 种类型（跌落/滑坠/溺水/掉队/求助/环境异常） |
| 🆘 SOS 紧急求助 | 一键求助，通知队伍全员 + 紧急联系人 |
| 💬 好友聊天 | 微信风格气泡界面，3 秒自动刷新 |
| 📊 指挥中心大屏 | 1920×1080 实时监控大屏，SSE 推送 |
| ⚙️ 后台管理 | Vue 3 + Element Plus 管理后台 |

## 🏗️ 系统架构

```
┌─────────────────────────────────────────────────────────────┐
│                        用户层                                │
├─────────────────────────────────────────────────────────────┤
│  微信小程序        指挥中心大屏        管理后台              │
│  (移动端)          (1920×1080)         (Vue 3)              │
└──────────┬──────────────┬────────────────┬──────────────────┘
           │              │                │
           ▼              ▼                ▼
┌─────────────────────────────────────────────────────────────┐
│                    Nginx 反向代理 + SSL                      │
│              zouyuhang.online (HTTPS / SSE)                  │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                  Node.js + Express 4.18                      │
│          REST API (52+) | SSE 推送 | 定时任务               │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                     MySQL 8.0 (16 张表)                     │
└─────────────────────────────────────────────────────────────┘
```

## 📁 项目结构

```
PerilLink-Mini/
├── app.js / app.json / app.wxss    小程序入口
├── pages/                           17 个页面
│   ├── index/                       首页仪表盘
│   ├── team/                        团队定位（地图/列表）
│   ├── alerts/                      险情预警
│   ├── tracks/                      轨迹历史
│   └── ...
├── components/                      自定义组件
│   ├── icon/                        SVG 图标（36 个）
│   ├── tab-bar/                     底部导航栏
│   └── track-float/                 全局轨迹录制浮窗
├── utils/
│   └── api.js                       API 封装（52 个接口）
├── server/                          后端服务
│   ├── app.js                       Express 入口
│   ├── routes/                      14 个路由模块
│   └── scripts/                     数据库初始化
├── admin/                           管理后台（Vue 3）
├── visual-big-screen/               指挥中心大屏
└── deploy/                          部署脚本
```

## 🚀 快速开始

### 前端（小程序）

1. 下载 [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)
2. 导入项目目录，AppID：`wxc3ebf565714abea9`
3. 确保基础库版本 ≥ 3.0.0
4. 编译运行即可预览

### 后端

```bash
cd server
npm install
cp .env.example .env  # 编辑配置
npm run db:init       # 初始化数据库
npm run dev           # 开发模式
```

### 管理后台

```bash
cd admin
npm install
npm run dev           # 开发模式
npm run build         # 生产构建
```

### 指挥中心大屏

直接用浏览器打开 `visual-big-screen/index.html`

## 🌐 在线体验

| 平台 | 地址 |
|------|------|
| 管理后台 | https://zouyuhang.online/admin |
| 指挥中心 | https://zouyuhang.online/big-screen |
| API 服务 | https://zouyuhang.online/api |

## 📚 相关文档

- [API 接口文档](./API.md)
- [部署指南](./DEPLOY.md)
- [版本更新记录](./CHANGELOG.md)
- [项目分析文档](./小程序分析文档.md)

## 🛠️ 技术栈

### 前端（小程序）

| 技术 | 说明 |
|------|------|
| 微信小程序原生 | WXML / WXSS / JS |
| Skyline | 渲染引擎 |
| 高德地图 | 2D 地图 + 地理编码 |
| 自定义组件 | icon / tab-bar / track-float |

### 后端

| 技术 | 说明 |
|------|------|
| Node.js + Express | Web 框架 |
| MySQL 8.0 | 数据库 |
| SSE | 实时推送 |
| scrypt | 密码加密 |

### 管理后台

| 技术 | 说明 |
|------|------|
| Vue 3 | 前端框架 |
| Element Plus | UI 组件库 |
| ECharts | 数据可视化 |
| Vite | 构建工具 |

## 👥 开发团队

- **团队名称**：险境互联
- **所属院校**：东华理工大学
- **微信 AppID**：`wxc3ebf565714abea9`

## 📄 许可证

本项目仅供学习交流使用。
