# 穹脊守望者 - 项目完整分析文档

> **项目名称**: 穹脊守望者 (Ridge Guardian)
> **项目定位**: 智能登山背包伴侣 / 户外探险安全监控平台
> **开发团队**: 险境互联 (东华理工大学)
> **微信 AppID**: `wxc3ebf565714abea9`
> **服务器域名**: `zouyuhang.online`
> **文档生成时间**: 2026年6月13日

---

## 📋 目录

1. [项目概述](#项目概述)
2. [系统架构](#系统架构)
3. [技术栈](#技术栈)
4. [目录结构](#目录结构)
5. [小程序端功能模块](#小程序端功能模块)
6. [可视化大屏功能模块](#可视化大屏功能模块)
7. [后端服务架构](#后端服务架构)
8. [数据库设计](#数据库设计)
9. [API 接口文档](#api-接口文档)
10. [实时通信机制](#实时通信机制)
11. [安全机制](#安全机制)
12. [UI/UX 设计规范](#uiux-设计规范)
13. [部署架构](#部署架构)
14. [第三方服务集成](#第三方服务集成)
15. [项目亮点与创新](#项目亮点与创新)
16. [已知问题与优化建议](#已知问题与优化建议)

---

## 项目概述

### 项目背景

"穹脊守望者"是一款面向户外探险活动的智能安全监控系统，专为登山、徒步、野外探险等场景设计。系统通过物联网设备、移动应用和云端服务的深度整合，实现了对户外活动人员的全方位安全监护。

### 核心价值

- **实时定位追踪**: 基于 GPS 的高精度位置追踪，支持轨迹记录与回放
- **智能预警系统**: 多类型环境与安全预警（跌落、滑倒、溺水、迷路、求助、温度异常）
- **团队协作管理**: 团队创建、成员管理、实时位置共享
- **SOS 紧急求救**: 一键求救，自动通知紧急联系人
- **数据可视化**: 大屏指挥中心，全局态势感知

### 目标用户

- 户外探险团队领队
- 登山徒步爱好者
- 户外运动俱乐部
- 救援指挥中心
- 户外安全管理人员

---

## 系统架构

### 整体架构图

```
┌─────────────────────────────────────────────────────────────────────┐
│                        用户层 (User Layer)                          │
├─────────────────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐              │
│  │ 微信小程序   │  │  可视化大屏  │  │  管理后台   │              │
│  │ (移动端)     │  │ (指挥中心)   │  │ (运维管理)  │              │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘              │
└─────────┼─────────────────┼─────────────────┼───────────────────────┘
          │                 │                 │
          ▼                 ▼                 ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        接入层 (Access Layer)                        │
│                    Nginx 反向代理 + SSL 终结                        │
│              zouyuhang.online (HTTPS / WSS / SSE)                   │
└─────────────────────────────┬───────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────────┐
│                       服务层 (Service Layer)                        │
│                    Node.js + Express 4.18                           │
├─────────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐                │
│  │  REST API   │  │  SSE 推送   │  │  定时任务   │                │
│  │  (业务接口) │  │  (实时通信) │  │  (数据清理) │                │
│  └─────────────┘  └─────────────┘  └─────────────┘                │
└─────────────────────────────┬───────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────────┐
│                       数据层 (Data Layer)                           │
│                     MySQL 8.0 + 连接池                              │
├─────────────────────────────────────────────────────────────────────┤
│  16 张数据表: users, devices, tracks, alerts, teams, ...           │
└─────────────────────────────────────────────────────────────────────┘
```

### 数据流向

1. **小程序 → 服务器**: 用户操作触发 API 调用（位置上报、警报触发、消息发送等）
2. **服务器 → 大屏**: 通过 SSE 实时推送位置、警报、设备状态等数据
3. **服务器 → 小程序**: 响应请求，返回业务数据
4. **大屏 → 服务器**: 查询统计数据，获取历史轨迹

---

## 技术栈

### 前端技术

| 层级 | 技术选型 | 版本 | 说明 |
|------|----------|------|------|
| **小程序框架** | 微信小程序原生 | 基础库 3.15.2 | 原生开发，性能最优 |
| **大屏前端** | Vanilla JS + ES Modules | - | 无框架依赖，轻量高效 |
| **管理后台** | Vue 3 + Vite | 3.x | 现代化前端构建工具 |
| **UI 组件库** | Element Plus | - | Vue 3 组件库 |
| **图表库** | ECharts | - | 数据可视化 |
| **地图服务** | 高德地图 (AMap) | JS API 2.0 | 2D 地图 + 地理编码 |
| **CSS 方案** | CSS Custom Properties | - | 主题切换 + 设计系统 |

### 后端技术

| 层级 | 技术选型 | 版本 | 说明 |
|------|----------|------|------|
| **运行时** | Node.js | LTS | 服务端 JavaScript 运行环境 |
| **Web 框架** | Express | 4.18 | 轻量级 Web 框架 |
| **数据库** | MySQL | 8.0 | 关系型数据库 |
| **数据库驱动** | mysql2 | - | 支持 Promise 的 MySQL 驱动 |
| **跨域处理** | cors | - | CORS 中间件 |
| **环境配置** | dotenv | - | 环境变量管理 |
| **HTTP 客户端** | axios | - | 第三方 API 调用 |
| **定时任务** | node-cron | - | 定时数据清理 |

### 部署环境

| 组件 | 配置 |
|------|------|
| **服务器** | 阿里云 ECS (8.134.127.141) |
| **操作系统** | Linux (Ubuntu/CentOS) |
| **Web 服务器** | Nginx (反向代理 + SSL) |
| **SSL 证书** | Let's Encrypt (免费) |
| **域名** | zouyuhang.online |

---

## 目录结构

```
穹脊守望者/
├── 📁 小程序端 (WeChat Miniprogram)
│   ├── app.js                    # 小程序入口文件
│   ├── app.json                  # 小程序配置 (17个页面, 权限声明)
│   ├── app.wxss                  # 全局样式系统 (~420行)
│   ├── project.config.json       # 开发工具配置
│   ├── sitemap.json              # 站点地图
│   ├── .eslintrc.js              # ESLint 配置
│   │
│   ├── 📁 components/            # 公共组件
│   │   ├── icon/                 # 图标组件 (36个内置图标)
│   │   ├── tab-bar/              # 自定义底部导航栏
│   │   ├── track-float/          # 全局轨迹录制浮窗 (V2.7.0)
│   │   └── navigation-bar/       # 自定义顶部导航栏
│   │
│   ├── 📁 pages/                 # 页面目录 (17个页面)
│   │   ├── index/                # 首页仪表盘
│   │   ├── login/                # 登录注册
│   │   ├── team/                 # 团队定位
│   │   ├── team-manage/          # 团队管理
│   │   ├── friends/              # 好友系统
│   │   ├── chat/                 # 实时聊天
│   │   ├── notifications/        # 通知中心
│   │   ├── alerts/               # 警报列表
│   │   ├── device/               # 设备管理
│   │   ├── device-connect/       # 蓝牙连接
│   │   ├── tracks/               # 轨迹历史
│   │   ├── track-detail/         # 轨迹详情
│   │   ├── settings/             # 系统设置
│   │   ├── profile/              # 个人中心
│   │   ├── personal-info/        # 个人信息编辑
│   │   ├── emergency/            # 紧急联系人
│   │   └── changelog/            # 版本更新日志
│   │
│   ├── 📁 utils/                 # 工具函数
│   │   ├── api.js                # API 请求封装
│   │   └── iconfont.wxss         # 图标字体样式
│   │
│   └── 📁 audio/                 # 音频资源
│       └── alert.wav             # 警报提示音
│
├── 📁 可视化大屏 (Visual Big Screen)
│   ├── index.html                # 大屏主页面
│   ├── 📁 css/
│   │   └── style.css             # 大屏样式 (~1500行)
│   └── 📁 js/
│       ├── app.js                # 主控制器
│       ├── api.js                # API 封装
│       ├── config.js             # 配置常量
│       ├── panel.js              # 面板渲染
│       ├── amap-scene.js         # 高德地图场景
│       ├── sse-client.js         # SSE 客户端
│       └── icons.js              # SVG 图标系统
│
├── 📁 后端服务 (Backend Server)
│   ├── app.js                    # Express 入口
│   ├── package.json              # 依赖配置
│   ├── .env                      # 环境变量
│   ├── 📁 config/
│   │   └── db.js                 # 数据库连接池
│   ├── 📁 middleware/
│   │   ├── auth.js               # 用户认证中间件
│   │   └── adminAuth.js          # 管理员认证中间件
│   ├── 📁 routes/                # 路由模块 (14个)
│   │   ├── user.js               # 用户管理
│   │   ├── device.js             # 设备管理
│   │   ├── track.js              # 轨迹管理
│   │   ├── alert.js              # 警报管理
│   │   ├── team.js               # 团队管理
│   │   ├── friend.js             # 好友系统
│   │   ├── chat.js               # 聊天系统
│   │   ├── notification.js       # 通知系统
│   │   ├── emergency.js          # 紧急联系人
│   │   ├── dashboard.js          # 大屏数据接口
│   │   ├── sse.js                # SSE 推送接口
│   │   ├── amap.js               # 高德地图代理
│   │   └── admin.js              # 管理后台接口
│   ├── 📁 realtime/
│   │   └── sse-hub.js            # SSE 客户端管理
│   └── 📁 scripts/
│       ├── init-db.js            # 数据库初始化
│       └── add-admin-table.js    # 管理员表创建
│
├── 📁 管理后台 (Admin Panel)
│   ├── package.json
│   ├── vite.config.js
│   ├── index.html
│   ├── dist/                     # 构建产物
│   └── 📁 src/
│       ├── main.js
│       ├── App.vue
│       ├── 📁 api/
│       ├── 📁 router/
│       ├── 📁 styles/
│       ├── 📁 utils/
│       └── 📁 views/             # 视图组件
│           ├── Layout.vue
│           ├── Login.vue
│           ├── dashboard/
│           ├── user/
│           ├── device/
│           ├── team/
│           ├── alert/
│           ├── track/
│           └── system/
│
└── 📁 部署配置 (Deploy Scripts)
    ├── nginx-ridge.conf          # Nginx 配置
    ├── nginx-ssl.sh              # SSL 证书脚本
    ├── setup-server.sh           # 服务器初始化
    ├── upload.sh                 # 代码上传
    └── auto-deploy.py            # 自动化部署
```

---

## 小程序端功能模块

### 1. 首页仪表盘 (index)

**功能概述**: 用户登录后的主界面，展示关键信息概览和快捷操作入口

**核心功能**:
- **智能问候**: 根据时间段显示不同问候语（早安/午安/晚安）
- **环境监控卡片**: 实时显示温度、湿度、海拔、设备电量
- **快捷统计**: 团队成员数、活跃警报数、历史轨迹数
- **可折叠操作菜单**: 长按展开更多快捷功能
- **设备状态卡片**: 显示当前绑定设备的连接状态

**数据流**:
```
用户登录 → 获取 Token → 请求环境数据 → 请求统计数据 → 渲染界面
```

### 2. 登录注册 (login)

**功能概述**: 用户身份认证入口，支持账号密码登录和注册

**核心功能**:
- **登录验证**: 用户名 + 密码登录，支持表单验证
- **新用户注册**: 用户名/密码/昵称注册，实时验证
- **Token 管理**: 登录成功后存储 Token 到本地
- **自动登录**: 已登录用户自动跳转首页

**验证规则**:
- 用户名: 4-20位字母数字下划线
- 密码: 6-20位非空字符
- 昵称: 2-20位字符

### 3. 团队定位 (team)

**功能概述**: 团队协作核心页面，支持地图/列表双视图，实时位置追踪

**核心功能**:
- **地图视图**: 高德地图显示所有成员位置，不同状态不同颜色标记
- **列表视图**: 按状态排序显示成员信息（危险 > 掉队 > 正常 > 离线）
- **GPS 轨迹录制**: 通过 `app.startGlobalTracking()` / `app.stopGlobalTracking()` 管理全局录制状态，后台持续定位，每 10 秒批量上报
- **全局录制浮窗**（V2.7.0）：录制状态存储在 `app.globalData`，使用 `<track-float>` 组件在所有页面显示悬浮胶囊条，切换页面不丢失
- **SOS 求救**: 一键触发紧急警报
- **成员详情**: 点击查看成员详细信息、位置、状态
- **逆地理编码**: 经纬度转换为可读地址

**成员状态定义**:
| 状态 | 颜色 | 含义 |
|------|------|------|
| danger | 🔴 红色 | 触发警报或 SOS |
| lagging | 🟡 黄色 | 掉队（与团队距离过远） |
| normal | 🟢 绿色 | 正常在线 |
| offline | ⚪ 灰色 | 离线（超过5分钟无位置更新） |

### 4. 团队管理 (team-manage)

**功能概述**: 团队创建、加入、成员管理的完整功能

**核心功能**:
- **创建团队**: 生成6位邀请码，设置团队名称和描述
- **加入团队**: 通过邀请码加入团队
- **队长申请**: 普通成员可申请成为队长
- **成员管理**: 踢出成员、邀请好友加入
- **团队操作**: 退出团队、解散团队（仅队长）

**邀请码机制**:
- 6位随机字母数字组合
- 创建时生成，可随时更换
- 加入时验证有效性

### 5. 好友系统 (friends)

**功能概述**: 用户社交关系管理

**核心功能**:
- **搜索用户**: 通过用户名或昵称搜索
- **好友申请**: 发送/接受/拒绝好友请求
- **好友列表**: 查看所有好友
- **删除好友**: 解除好友关系
- **邀请入团**: 邀请好友加入当前团队

### 6. 实时聊天 (chat)

**功能概述**: 微信风格的即时通讯界面

**核心功能**:
- **消息收发**: 文本消息发送与接收
- **气泡样式**: 微信风格绿色气泡，左侧白色气泡
- **时间分隔**: 智能时间分割线（今天/昨天/日期）
- **自动刷新**: 3秒轮询获取新消息
- **已读状态**: 消息已读标记

### 7. 通知中心 (notifications)

**功能概述**: 统一消息通知管理

**通知类型**:
| 类型 | 说明 |
|------|------|
| friend_request | 好友申请 |
| leader_apply | 队长申请 |
| team_invite | 团队邀请 |
| system | 系统通知 |

**操作**: 标记已读、全部已读、删除通知

### 8. 警报列表 (alerts)

**功能概述**: 安全警报查看与管理

**警报类型**:
| 类型 | 图标 | 说明 |
|------|------|------|
| fall | 💧 跌倒 | 检测到跌落 |
| slide | ⚠️ 滑倒 | 检测到滑倒 |
| drowning | 🌊 溺水 | 检测到溺水 |
| lost | 🧭 迷路 | 检测到迷路 |
| help | 🆘 求助 | 主动求助 |
| temperature | 🌡️ 温度 | 温度异常 |

**筛选功能**: 全部 / 活跃 / 已解决

### 9. 设备管理 (device)

**功能概述**: 智能背包设备管理与自检

**核心功能**:
- **设备信息**: 显示设备型号、MAC 地址、绑定时间
- **电量显示**: 实时电量百分比，低电量预警
- **一键自检**: 6大子系统自动检测
- **解绑设备**: 解除设备绑定关系

**自检项目**:
| 子系统 | 检测内容 |
|--------|----------|
| 蓝牙 | 蓝牙连接状态 |
| GPS | GPS 定位功能 |
| 传感器 | 温湿度/气压传感器 |
| 警报 | 警报系统功能 |
| 电源 | 电池健康状态 |
| 存储 | 数据存储功能 |

### 10. 蓝牙连接 (device-connect)

**功能概述**: 蓝牙设备扫描与连接

**核心功能**:
- **蓝牙扫描**: 调用 `wx.openBluetoothAdapter` 扫描附近设备
- **信号强度**: RSSI 信号强度显示（1-4格信号）
- **设备绑定**: 选择设备进行绑定
- **连接状态**: 实时显示连接状态

### 11. 轨迹历史 (tracks)

**功能概述**: 历史运动轨迹查看

**核心功能**:
- **轨迹列表**: 显示所有历史轨迹
- **轨迹信息**: 名称、时长、距离、日期
- **轨迹删除**: 删除不需要的轨迹
- **详情查看**: 点击进入轨迹详情

### 12. 轨迹详情 (track-detail)

**功能概述**: 单条轨迹的详细展示

**核心功能**:
- **地图展示**: 高德地图显示轨迹折线
- **轨迹信息**: 起点、终点、时长、距离、速度
- **数据统计**: 海拔变化、运动数据

### 13. 系统设置 (settings)

**功能概述**: 应用个性化设置

**设置项**:
| 设置 | 说明 |
|------|------|
| 夜间模式 | 切换深色/浅色主题 |
| 警报音量 | 5级音量调节 |
| 紧急联系人 | 管理紧急联系人 |

### 14. 个人中心 (profile)

**功能概述**: 用户个人信息展示

**展示内容**:
- 头像、昵称、用户名
- 统计数据（团队数、轨迹数、设备数）
- 退出登录

### 15. 个人信息编辑 (personal-info)

**功能概述**: 编辑个人资料

**可编辑项**: 头像、昵称、性别、手机号、紧急联系人

### 16. 紧急联系人 (emergency)

**功能概述**: 紧急联系人管理与 SOS 求救

**核心功能**:
- **添加联系人**: 姓名、手机号、关系
- **删除联系人**: 移除联系人
- **SOS 求救**: 一键发送求救信息，包含 GPS 位置
- **通知方式**: 短信 + 邮件（预留接口）

### 17. 版本更新 (changelog)

**功能概述**: 展示版本更新日志

---

## 可视化大屏功能模块

### 整体布局

```
┌─────────────────────────────────────────────────────────────────────┐
│  顶部状态栏: 品牌 | 在线人数 | 警报数 | 时钟 | 网络状态 | 主题 | 全屏  │
├──────────┬──────────────────────────────────────┬───────────────────┤
│          │                                      │                   │
│  左侧面板 │          中央地图区域                │    右侧面板       │
│          │                                      │                   │
│ • 团队选择│    高德地图 (AMap 2D)                │  • 警报列表       │
│ • 团队信息│    • 成员标记 (彩色脉冲)            │  • 设备监控       │
│ • 成员列表│    • 设备标记                        │  • 数据概览       │
│          │    • 警报标记 (闪烁)                 │    (6个统计卡片)   │
│          │    • 轨迹折线                        │                   │
│          │    • 工具栏                          │                   │
├──────────┴──────────────────────────────────────┴───────────────────┤
│  底部轨迹栏: 水平滚动轨迹列表，按用户分组，点击加载轨迹到地图          │
└─────────────────────────────────────────────────────────────────────┘
```

### 功能模块详解

#### 1. 顶部状态栏

| 元素 | 功能 |
|------|------|
| 品牌标识 | "穹脊守望者" Logo + 标语 |
| 在线人数 | 实时在线用户数 |
| 活跃警报 | 未解决警报数量 |
| 时钟 | 实时时间显示 |
| 网络状态 | SSE 已连接 / 轮询模式 |
| 主题切换 | 深色/浅色主题切换 |
| 全屏按钮 | 进入/退出全屏模式 |

#### 2. 左侧面板

**团队选择器**:
- 下拉选择所有团队或特定团队
- 自动筛选显示对应成员

**团队信息**:
- 团队名称、队长、成员数
- 创建时间、团队描述

**成员列表**:
- 按状态排序: 危险 > 掉队 > 正常 > 离线
- 显示: 头像、昵称、状态、最后更新时间
- 点击定位到地图

#### 3. 中央地图区域

**地图标记**:
| 标记类型 | 样式 | 说明 |
|----------|------|------|
| 成员 | 彩色圆形脉冲 | 颜色对应状态 |
| 设备 | ⌚ 手表图标 | 设备位置 |
| 警报 | ⚠️ 警告图标 | 闪烁动画 |
| 营地 | ⛺ 帐篷图标 | 团队营地位置 |

**工具栏**:
- 总览: 显示所有标记
- 顶部: 返回初始视角
- 缩放: 放大/缩小
- 全屏: 地图全屏

**轨迹显示**: 点击底部轨迹或成员轨迹按钮，在地图上绘制折线

#### 4. 右侧面板

**警报列表**:
- 实时显示活跃警报
- 显示: 类型、位置、时间、用户
- 一键解决按钮

**设备监控**:
- 设备列表 + 电量条
- 低电量设备高亮警告

**数据概览** (6个统计卡片):
| 卡片 | 数据 |
|------|------|
| 总用户数 | 注册用户总数 |
| 在线用户 | 当前在线用户数 |
| 团队总数 | 创建的团队数 |
| 设备总数 | 绑定的设备数 |
| 活跃警报 | 未解决警报数 |
| 历史轨迹 | 轨迹记录总数 |

点击卡片打开详情弹窗，显示对应数据列表。

#### 5. 底部轨迹栏

- 水平滚动轨迹列表
- 按用户分组显示
- 显示: 用户名、轨迹名称、日期
- 点击加载轨迹到地图

### 实时数据更新

**SSE 推送事件**:
| 事件类型 | 数据内容 |
|----------|----------|
| location | 用户位置更新 |
| alert | 新警报/警报解决 |
| device | 设备状态变化 |
| track | 轨迹开始/结束 |
| env | 环境数据更新 |

**轮询兜底**: SSE 断开时自动降级为 5秒轮询

---

## 后端服务架构

### Express 应用配置

```javascript
// server/app.js 核心配置
- CORS: 白名单限制 (zouyuhang.online)
- 安全头: X-Content-Type-Options, X-Frame-Options, X-XSS-Protection, HSTS
- 速率限制: 
  - 认证接口: 20次/5分钟
  - API 接口: 60次/分钟
- 输入净化: 移除 HTML 标签
- 请求体限制: 1MB
```

### 路由模块 (14个)

#### 1. 用户路由 (user.js)

| 接口 | 方法 | 说明 |
|------|------|------|
| /api/user/register | POST | 用户注册 |
| /api/user/login | POST | 用户登录 |
| /api/user/profile | GET | 获取个人信息 |
| /api/user/profile | PUT | 更新个人信息 |
| /api/user/password | PUT | 修改密码 |
| /api/user/search | GET | 搜索用户 |
| /api/user/logout | POST | 退出登录 |

#### 2. 设备路由 (device.js)

| 接口 | 方法 | 说明 |
|------|------|------|
| /api/device/bind | POST | 绑定设备 |
| /api/device/info | GET | 获取设备信息 |
| /api/device/report | POST | 上报设备数据 |
| /api/device/check | POST | 设备自检 |
| /api/device/unbind | POST | 解绑设备 |
| /api/device/env-report | POST | 上报环境数据 |

#### 3. 轨迹路由 (track.js)

| 接口 | 方法 | 说明 |
|------|------|------|
| /api/track/start | POST | 开始记录轨迹 |
| /api/track/point | POST | 上传轨迹点 (支持批量) |
| /api/track/stop | POST | 停止记录轨迹 |
| /api/track/active | GET | 获取当前活跃轨迹 |
| /api/track/list | GET | 获取轨迹列表 |
| /api/track/:id | GET | 获取轨迹详情 |
| /api/track/:id | DELETE | 删除轨迹 |

#### 4. 警报路由 (alert.js)

| 接口 | 方法 | 说明 |
|------|------|------|
| /api/alert/create | POST | 创建警报 |
| /api/alert/list | GET | 获取警报列表 |
| /api/alert/:id/resolve | POST | 解决警报 |
| /api/alert/:id | DELETE | 删除警报 |

**警报类型**: fall, slide, drowning, lost, help, temperature

#### 5. 团队路由 (team.js)

| 接口 | 方法 | 说明 |
|------|------|------|
| /api/team/create | POST | 创建团队 |
| /api/team/join | POST | 加入团队 |
| /api/team/info | GET | 获取团队信息 |
| /api/team/members | GET | 获取成员列表 |
| /api/team/location | POST | 上报位置 |
| /api/team/remove | POST | 移除成员 |
| /api/team/apply-leader | POST | 申请队长 |
| /api/team/handle-apply | POST | 处理队长申请 |
| /api/team/leave | POST | 退出团队 |
| /api/team/disband | POST | 解散团队 |

#### 6. 好友路由 (friend.js)

| 接口 | 方法 | 说明 |
|------|------|------|
| /api/friend/add | POST | 添加好友 |
| /api/friend/handle | POST | 处理好友申请 |
| /api/friend/list | GET | 好友列表 |
| /api/friend/pending | GET | 待处理申请 |
| /api/friend/delete | POST | 删除好友 |
| /api/friend/invite-team | POST | 邀请加入团队 |

#### 7. 聊天路由 (chat.js)

| 接口 | 方法 | 说明 |
|------|------|------|
| /api/chat/send | POST | 发送消息 |
| /api/chat/history | GET | 获取聊天记录 |
| /api/chat/recent | GET | 最近聊天列表 |
| /api/chat/unread | GET | 未读消息数 |

#### 8. 通知路由 (notification.js)

| 接口 | 方法 | 说明 |
|------|------|------|
| /api/notification/list | GET | 通知列表 |
| /api/notification/read | POST | 标记已读 |
| /api/notification/read-all | POST | 全部已读 |
| /api/notification/:id | DELETE | 删除通知 |

#### 9. 紧急联系人路由 (emergency.js)

| 接口 | 方法 | 说明 |
|------|------|------|
| /api/emergency/contacts | GET | 获取联系人列表 |
| /api/emergency/contacts | POST | 添加联系人 |
| /api/emergency/contacts/:id | DELETE | 删除联系人 |
| /api/emergency/sos | POST | 发送 SOS 求救 |

#### 10. 大屏数据路由 (dashboard.js)

| 接口 | 方法 | 说明 |
|------|------|------|
| /api/dashboard/stats | GET | 全局统计数据 |
| /api/dashboard/all-users | GET | 所有用户列表 |
| /api/dashboard/all-teams | GET | 所有团队列表 |
| /api/dashboard/all-locations | GET | 所有位置数据 |
| /api/dashboard/all-alerts | GET | 所有警报 |
| /api/dashboard/all-devices | GET | 所有设备 |
| /api/dashboard/track-list | GET | 轨迹列表 |
| /api/dashboard/track-points | GET | 轨迹点数据 |
| /api/dashboard/env-data | GET | 环境数据 |
| /api/dashboard/resolve-alert | POST | 解决警报 |

#### 11. SSE 推送路由 (sse.js)

| 接口 | 方法 | 说明 |
|------|------|------|
| /api/sse/stream | GET | SSE 事件流 |

**无需认证**，支持以下事件类型:
- `location`: 位置更新
- `alert`: 警报事件
- `device`: 设备状态
- `track`: 轨迹事件
- `env`: 环境数据

#### 12. 高德地图代理 (amap.js)

| 接口 | 方法 | 说明 |
|------|------|------|
| /api/amap/reverse-geocode | GET | 逆地理编码 |
| /api/amap/geocode | GET | 地理编码 |
| /api/amap/direction | GET | 驾车路线规划 |
| /api/amap/weather | GET | 天气查询 |

**缓存策略**: 内存缓存，10分钟过期

#### 13. 管理后台路由 (admin.js)

| 接口 | 方法 | 说明 |
|------|------|------|
| /api/admin/login | POST | 管理员登录 |
| /api/admin/users | GET | 用户列表 |
| /api/admin/users/:id | GET | 用户详情 |
| /api/admin/users/:id/status | PUT | 启用/禁用用户 |
| /api/admin/users/:id | DELETE | 删除用户 (级联) |
| /api/admin/devices | GET | 设备列表 |
| /api/admin/devices/:id/unbind | POST | 强制解绑 |
| /api/admin/devices/:id | DELETE | 删除设备 |
| /api/admin/teams | GET | 团队列表 |
| /api/admin/teams/:id | GET | 团队详情 |
| /api/admin/teams/:id/disband | POST | 强制解散 |
| /api/admin/teams/:id/remove | POST | 移除成员 |
| /api/admin/alerts | GET | 警报列表 |
| /api/admin/alerts/:id/resolve | POST | 解决警报 |
| /api/admin/alerts/:id | DELETE | 删除警报 |
| /api/admin/tracks | GET | 轨迹列表 |
| /api/admin/tracks/:id | GET | 轨迹详情 |
| /api/admin/tracks/:id | DELETE | 删除轨迹 |
| /api/admin/stats | GET | 全局统计 |
| /api/admin/trend | GET | 30天趋势数据 |

### 中间件

#### 认证中间件 (auth.js)

```javascript
// Token 认证流程
1. 从 Header 提取 Bearer Token
2. 查询数据库验证 Token 有效性
3. 检查 Token 过期时间
4. 将用户信息挂载到 req.user
5. 返回 401 如验证失败
```

#### 管理员认证中间件 (adminAuth.js)

```javascript
// 管理员 Token 认证流程
1. 从 Header 提取 Bearer Token
2. 查询 admins 表验证 Token
3. 将管理员信息挂载到 req.admin
4. 返回 401 如验证失败
```

---

## 数据库设计

### 数据库配置

```javascript
// server/config/db.js
- 数据库: MySQL 8.0
- 字符集: utf8mb4 (支持 Emoji)
- 时区: +08:00 (中国时区)
- 连接池: 最大 10 连接
```

### 数据表结构 (16张表)

#### 1. users (用户表)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT | 主键 |
| username | VARCHAR(50) | 用户名 (唯一) |
| password | VARCHAR(255) | 密码 (scrypt 加密) |
| salt | VARCHAR(32) | 密码盐 |
| nickname | VARCHAR(50) | 昵称 |
| avatar | VARCHAR(255) | 头像 URL |
| gender | ENUM | 性别 |
| phone | VARCHAR(20) | 手机号 |
| token | VARCHAR(64) | 登录 Token |
| token_expire | DATETIME | Token 过期时间 |
| status | TINYINT | 状态 (0禁用/1启用) |
| created_at | DATETIME | 创建时间 |
| updated_at | DATETIME | 更新时间 |

#### 2. devices (设备表)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT | 主键 |
| user_id | INT | 用户ID (外键) |
| device_id | VARCHAR(50) | 设备唯一标识 |
| mac_address | VARCHAR(17) | MAC 地址 |
| model | VARCHAR(50) | 设备型号 |
| battery | INT | 电量百分比 |
| status | TINYINT | 状态 |
| bound_at | DATETIME | 绑定时间 |
| last_report | DATETIME | 最后上报时间 |

#### 3. device_checks (设备自检表)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT | 主键 |
| device_id | INT | 设备ID (外键) |
| check_type | VARCHAR(20) | 检测类型 |
| status | TINYINT | 检测结果 |
| message | VARCHAR(255) | 检测信息 |
| checked_at | DATETIME | 检测时间 |

#### 4. tracks (轨迹表)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT | 主键 |
| user_id | INT | 用户ID (外键) |
| name | VARCHAR(100) | 轨迹名称 |
| start_time | DATETIME | 开始时间 |
| end_time | DATETIME | 结束时间 |
| duration | INT | 时长 (秒) |
| distance | FLOAT | 距离 (米) |
| status | TINYINT | 状态 (0进行中/1已完成) |

#### 5. track_points (轨迹点表)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT | 主键 |
| track_id | INT | 轨迹ID (外键) |
| latitude | DECIMAL(10,7) | 纬度 |
| longitude | DECIMAL(10,7) | 经度 |
| altitude | FLOAT | 海拔 |
| speed | FLOAT | 速度 |
| recorded_at | DATETIME | 记录时间 |

#### 6. alerts (警报表)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT | 主键 |
| user_id | INT | 用户ID (外键) |
| team_id | INT | 团队ID |
| type | VARCHAR(20) | 警报类型 |
| latitude | DECIMAL(10,7) | 纬度 |
| longitude | DECIMAL(10,7) | 经度 |
| message | TEXT | 警报信息 |
| status | TINYINT | 状态 (0活跃/1已解决) |
| created_at | DATETIME | 创建时间 |
| resolved_at | DATETIME | 解决时间 |

#### 7. teams (团队表)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT | 主键 |
| name | VARCHAR(50) | 团队名称 |
| description | TEXT | 团队描述 |
| invite_code | VARCHAR(6) | 邀请码 (唯一) |
| leader_id | INT | 队长ID (外键) |
| status | TINYINT | 状态 |
| created_at | DATETIME | 创建时间 |

#### 8. team_members (团队成员表)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT | 主键 |
| team_id | INT | 团队ID (外键) |
| user_id | INT | 用户ID (外键) |
| role | VARCHAR(20) | 角色 (leader/member) |
| joined_at | DATETIME | 加入时间 |

#### 9. user_locations (用户位置表)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT | 主键 |
| user_id | INT | 用户ID (外键) |
| latitude | DECIMAL(10,7) | 纬度 |
| longitude | DECIMAL(10,7) | 经度 |
| altitude | FLOAT | 海拔 |
| speed | FLOAT | 速度 |
| heading | FLOAT | 方向 |
| accuracy | FLOAT | 精度 |
| recorded_at | DATETIME | 记录时间 |

#### 10. emergency_contacts (紧急联系人表)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT | 主键 |
| user_id | INT | 用户ID (外键) |
| name | VARCHAR(50) | 联系人姓名 |
| phone | VARCHAR(20) | 手机号 |
| relationship | VARCHAR(20) | 关系 |
| created_at | DATETIME | 创建时间 |

#### 11. env_data (环境数据表)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT | 主键 |
| user_id | INT | 用户ID (外键) |
| device_id | INT | 设备ID |
| temperature | FLOAT | 温度 |
| humidity | FLOAT | 湿度 |
| pressure | FLOAT | 气压 |
| altitude | FLOAT | 海拔 |
| recorded_at | DATETIME | 记录时间 |

#### 12. friends (好友表)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT | 主键 |
| user_id | INT | 用户ID |
| friend_id | INT | 好友ID |
| status | TINYINT | 状态 (0待接受/1已接受) |
| created_at | DATETIME | 创建时间 |

#### 13. messages (消息表)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT | 主键 |
| sender_id | INT | 发送者ID |
| receiver_id | INT | 接收者ID |
| content | TEXT | 消息内容 |
| is_read | TINYINT | 是否已读 |
| created_at | DATETIME | 发送时间 |

#### 14. leader_applications (队长申请表)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT | 主键 |
| team_id | INT | 团队ID |
| user_id | INT | 申请人ID |
| status | TINYINT | 状态 (0待处理/1批准/2拒绝) |
| reason | TEXT | 申请理由 |
| created_at | DATETIME | 申请时间 |
| handled_at | DATETIME | 处理时间 |

#### 15. notifications (通知表)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT | 主键 |
| user_id | INT | 用户ID (外键) |
| type | VARCHAR(30) | 通知类型 |
| title | VARCHAR(100) | 标题 |
| content | TEXT | 内容 |
| is_read | TINYINT | 是否已读 |
| related_id | INT | 关联ID |
| created_at | DATETIME | 创建时间 |

#### 16. admins (管理员表)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT | 主键 |
| username | VARCHAR(50) | 用户名 |
| password | VARCHAR(255) | 密码 |
| token | VARCHAR(64) | 登录 Token |
| created_at | DATETIME | 创建时间 |

---

## API 接口文档

### 请求规范

**Base URL**: `https://zouyuhang.online/api` 或 `https://8.134.127.141/api`

**请求头**:
```http
Content-Type: application/json
Authorization: Bearer <token>
```

**响应格式**:
```json
{
  "code": 200,
  "message": "success",
  "data": { ... }
}
```

**错误响应**:
```json
{
  "code": 400,
  "message": "错误信息",
  "data": null
}
```

### 通用状态码

| 状态码 | 说明 |
|--------|------|
| 200 | 成功 |
| 201 | 创建成功 |
| 400 | 请求参数错误 |
| 401 | 未授权 (Token 无效或过期) |
| 403 | 禁止访问 |
| 404 | 资源不存在 |
| 409 | 资源冲突 (如用户名已存在) |
| 429 | 请求过于频繁 |
| 500 | 服务器内部错误 |

### 接口详细说明

> 完整 API 文档请参考: [API.md](./API.md)

---

## 实时通信机制

### SSE (Server-Sent Events) 实现

#### 架构设计

```
┌─────────────────────────────────────────────────────────────┐
│                     SSE Hub (sse-hub.js)                    │
│                                                             │
│  clients: Set<Response>  ─── 存储所有连接的客户端            │
│                                                             │
│  broadcast(event, data)  ─── 向所有客户端广播事件            │
│  addClient(res)          ─── 添加新客户端连接                │
│  removeClient(res)       ─── 移除断开的客户端                │
└─────────────────────────────────────────────────────────────┘
         ▲                    ▲                    ▲
         │                    │                    │
    ┌────┴────┐          ┌────┴────┐          ┌────┴────┐
    │ 小程序  │          │  大屏   │          │ 管理后台│
    │  客户端 │          │  客户端 │          │  客户端 │
    └─────────┘          └─────────┘          └─────────┘
```

#### 事件类型

| 事件 | 触发时机 | 数据格式 |
|------|----------|----------|
| `location` | 用户上报位置 | `{userId, latitude, longitude, altitude, speed, timestamp}` |
| `alert` | 创建/解决警报 | `{alertId, userId, type, latitude, longitude, status}` |
| `device` | 设备状态变化 | `{deviceId, userId, battery, status}` |
| `track` | 轨迹开始/结束 | `{trackId, userId, status, name}` |
| `env` | 环境数据上报 | `{userId, temperature, humidity, pressure, altitude}` |

#### 连接管理

```javascript
// 服务端 (sse-hub.js)
class SSEHub {
  constructor() {
    this.clients = new Set();
  }
  
  addClient(res) {
    this.clients.add(res);
    // 30秒心跳保活
    const heartbeat = setInterval(() => {
      res.write(':heartbeat\n\n');
    }, 30000);
    
    res.on('close', () => {
      this.clients.delete(res);
      clearInterval(heartbeat);
    });
  }
  
  broadcast(event, data) {
    const message = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    this.clients.forEach(client => {
      client.write(message);
    });
  }
}
```

```javascript
// 客户端 (sse-client.js)
class SSEClient {
  constructor(url) {
    this.url = url;
    this.listeners = new Map();
    this.connect();
  }
  
  connect() {
    this.eventSource = new EventSource(this.url);
    
    this.eventSource.onopen = () => {
      console.log('SSE connected');
    };
    
    this.eventSource.onerror = () => {
      // 自动重连
      setTimeout(() => this.connect(), 3000);
    };
  }
  
  on(event, callback) {
    this.eventSource.addEventListener(event, (e) => {
      const data = JSON.parse(e.data);
      callback(data);
    });
  }
}
```

---

## 安全机制

### 1. 认证安全

**密码加密**:
```javascript
// scrypt 算法 + 随机盐
const salt = crypto.randomBytes(16).toString('hex');
const hash = crypto.scryptSync(password, salt, 64).toString('hex');
// 存储: salt + hash
```

**Token 机制**:
```javascript
// 生成: 32字节随机十六进制
const token = crypto.randomBytes(32).toString('hex');
// 存储: 数据库 users.token 字段
// 过期: 7天有效期
// 验证: 每次请求查询数据库验证
```

**密码迁移**: 自动将旧的 SHA-256 密码升级为 scrypt

### 2. 传输安全

**HTTPS**: 全站强制 HTTPS，Let's Encrypt 证书

**安全头**:
```nginx
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
X-XSS-Protection: 1; mode=block
Strict-Transport-Security: max-age=31536000; includeSubDomains
```

### 3. 接口安全

**CORS 白名单**:
```javascript
const whitelist = [
  'https://zouyuhang.online',
  'https://www.zouyuhang.online',
  'http://localhost:3000'
];
```

**速率限制**:
```javascript
// 认证接口: 20次/5分钟
const authLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 20
});

// API 接口: 60次/分钟
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60
});
```

**输入净化**:
```javascript
// 移除 HTML 标签，防止 XSS
function sanitize(str) {
  return str.replace(/<[^>]*>/g, '');
}
```

### 4. 数据安全

**SQL 注入防护**: 使用参数化查询 (mysql2 prepared statements)

**请求体限制**: 最大 1MB，防止大 payload 攻击

**敏感数据**: 
- 密码不返回给前端
- Token 仅在登录时返回
- 管理员接口单独认证

---

## UI/UX 设计规范

### 小程序设计系统

#### 颜色方案

```css
/* 浅色主题 (默认) */
:root {
  --primary: #1A3A5C;      /* 主色 - 深蓝 */
  --accent: #FF6B35;       /* 强调色 - 橙色 */
  --bg-primary: #FFFFFF;   /* 主背景 */
  --bg-card: #F8F9FA;      /* 卡片背景 */
  --text-primary: #1A1A2E; /* 主文本 */
  --text-secondary: #8E8E9E; /* 次文本 */
  --text-tertiary: #B0B0C0;  /* 辅助文本 */
  --success: #34C759;      /* 成功 - 绿色 */
  --warning: #FF9500;      /* 警告 - 橙色 */
  --danger: #FF3B30;       /* 危险 - 红色 */
}

/* 深色主题 (夜间模式) */
.night {
  --primary: #4A90D9;
  --bg-primary: #1A1A2E;
  --bg-card: #252540;
  --text-primary: #FFFFFF;
  --text-secondary: #A0A0B0;
}
```

#### 字体规范

```css
--font-xs: 20rpx;   /* 辅助文字 */
--font-sm: 24rpx;   /* 小字 */
--font-base: 28rpx; /* 正文 */
--font-md: 32rpx;   /* 标题 */
--font-lg: 36rpx;   /* 大标题 */
--font-xl: 44rpx;   /* 特大标题 */
```

#### 间距规范

```css
--space-xs: 8rpx;
--space-sm: 16rpx;
--space-md: 24rpx;
--space-lg: 32rpx;
--space-xl: 48rpx;
```

#### 圆角规范

```css
--radius-sm: 8rpx;
--radius-md: 14rpx;  /* 默认 */
--radius-lg: 20rpx;
--radius-full: 999rpx; /* 胶囊 */
```

#### 阴影规范

```css
--shadow-sm: 0 2rpx 8rpx rgba(0,0,0,0.05);
--shadow-md: 0 4rpx 16rpx rgba(0,0,0,0.08);
--shadow-lg: 0 8rpx 32rpx rgba(0,0,0,0.12);
```

#### 动画规范

```css
/* 页面进入 */
@keyframes fadeIn {
  from { opacity: 0; transform: translateY(20rpx); }
  to { opacity: 1; transform: translateY(0); }
}

/* 列表项逐个进入 */
@keyframes fadeUp {
  from { opacity: 0; transform: translateY(30rpx); }
  to { opacity: 1; transform: translateY(0); }
}

/* 警报脉冲 */
@keyframes pulse {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.1); opacity: 0.8; }
}

/* 弹窗进入 */
@keyframes slideUp {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}
```

### 大屏设计系统

#### 颜色方案

```css
/* 深色主题 (默认) */
:root {
  --bg-primary: #060a1a;     /* 主背景 - 深蓝黑 */
  --bg-secondary: #0d1428;   /* 次背景 */
  --bg-card: #111a35;        /* 卡片背景 */
  --accent: #00d4ff;         /* 强调色 - 青色 */
  --accent-secondary: #7c4dff; /* 次强调 - 紫色 */
  --text-primary: #ffffff;
  --text-secondary: #8892b0;
  --success: #00e676;
  --warning: #ffab00;
  --danger: #ff1744;
  --border: rgba(0, 212, 255, 0.2);
}

/* 浅色主题 */
[data-theme="light"] {
  --bg-primary: #f0f2f5;
  --bg-secondary: #ffffff;
  --bg-card: #ffffff;
  --text-primary: #1a1a2e;
  --border: rgba(0, 0, 0, 0.1);
}
```

#### 布局规范

```css
/* 1920x1080 基准设计 */
大屏 {
  宽度: 1920px;
  高度: 1080px;
  缩放: CSS transform 根据实际屏幕自适应;
}

/* 三栏布局 */
左侧面板: 280px;
中央地图: flex: 1;
右侧面板: 320px;
```

#### 地图标记样式

```css
/* 成员标记 */
.member-marker {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  /* 颜色根据状态变化 */
}
.member-marker.danger { background: #ff1744; }
.member-marker.lagging { background: #ffab00; }
.member-marker.normal { background: #00e676; }

/* 脉冲动画 */
.member-marker::after {
  content: '';
  position: absolute;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  animation: markerPulse 2s infinite;
}

/* 警报标记 */
.alert-marker {
  animation: alertFlash 1s infinite;
}
```

---

## 部署架构

### 服务器配置

**Nginx 配置** (nginx-ridge.conf):

```nginx
# HTTP 重定向到 HTTPS
server {
    listen 80;
    server_name zouyuhang.online www.zouyuhang.online;
    return 301 https://$server_name$request_uri;
}

# HTTPS 主配置
server {
    listen 443 ssl http2;
    server_name zouyuhang.online www.zouyuhang.online;
    
    # SSL 证书
    ssl_certificate /etc/letsencrypt/live/zouyuhang.online/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/zouyuhang.online/privkey.pem;
    
    # 安全头
    add_header X-Frame-Options "DENY" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Strict-Transport-Security "max-age=31536000" always;
    
    # API 代理
    location /api/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
    
    # SSE 特殊配置
    location /api/sse/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 86400s;  # 24小时
        chunked_transfer_encoding off;
    }
    
    # 大屏静态文件
    location /big-screen/ {
        alias /var/www/ridge/visual-big-screen/;
        index index.html;
    }
    
    # 管理后台
    location /admin/ {
        alias /var/www/ridge/admin/dist/;
        index index.html;
        try_files $uri $uri/ /admin/index.html;
    }
    
    # 博客 (备用)
    location / {
        proxy_pass http://127.0.0.1:3001;
    }
}
```

### 部署流程

#### 1. 服务器初始化 (setup-server.sh)

```bash
#!/bin/bash
# 安装 Node.js 18.x
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# 安装 MySQL 8.0
sudo apt-get install -y mysql-server

# 安装 Nginx
sudo apt-get install -y nginx

# 安装 Certbot (SSL)
sudo apt-get install -y certbot python3-certbot-nginx

# 创建项目目录
sudo mkdir -p /var/www/ridge
sudo chown -R $USER:$USER /var/www/ridge
```

#### 2. 代码上传 (upload.sh)

```bash
#!/bin/bash
# 上传代码到服务器
rsync -avz --exclude 'node_modules' \
  --exclude '.env' \
  ./ user@8.134.127.141:/var/www/ridge/
```

#### 3. SSL 证书申请 (nginx-ssl.sh)

```bash
#!/bin/bash
sudo certbot --nginx -d zouyuhang.online -d www.zouyuhang.online
```

#### 4. 自动化部署 (auto-deploy.py)

```python
#!/usr/bin/env python3
# 自动化部署脚本
# 1. 构建管理后台 (npm run build)
# 2. 上传代码
# 3. 安装依赖 (npm install --production)
# 4. 重启服务 (pm2 restart ridge-server)
# 5. 重载 Nginx (sudo systemctl reload nginx)
```

### 进程管理

使用 PM2 管理 Node.js 进程:

```bash
# 启动服务
pm2 start server/app.js --name ridge-server

# 查看状态
pm2 status

# 查看日志
pm2 logs ridge-server

# 重启服务
pm2 restart ridge-server

# 开机自启
pm2 startup
pm2 save
```

---

## 第三方服务集成

### 1. 高德地图 (AMap)

**使用场景**:
- 小程序: 团队定位地图、轨迹显示
- 大屏: 指挥中心地图、标记显示
- 服务端: 逆地理编码、路线规划、天气查询

**API 密钥**:
- Web 端 Key: `AMAP_WEB_KEY` (前端使用)
- REST Key: `AMAP_REST_KEY` (服务端代理)

**代理缓存**:
```javascript
// 服务端代理高德 API，10分钟内存缓存
const cache = new Map();
const CACHE_TTL = 10 * 60 * 1000;

function getCached(key) {
  const item = cache.get(key);
  if (item && Date.now() - item.time < CACHE_TTL) {
    return item.data;
  }
  cache.delete(key);
  return null;
}
```

### 2. 微信小程序

**已使用功能**:
- `wx.openBluetoothAdapter`: 蓝牙扫描
- `wx.getLocation`: GPS 定位
- `wx.onLocationChange`: 持续定位
- `wx.request`: HTTP 请求
- `wx.getStorageSync`: 本地存储

**预留功能**:
- `wx.login` + `code2session`: 微信登录 (当前使用账号密码)
- `wx.requestSubscribeMessage`: 订阅消息

### 3. 阿里云短信 (预留)

**使用场景**: SOS 求救时通知紧急联系人

**配置项**:
```env
ALI_ACCESS_KEY=your_access_key
ALI_ACCESS_SECRET=your_access_secret
ALI_SMS_SIGN_NAME=穹脊守望者
ALI_SMS_TEMPLATE_CODE=SMS_xxxxxx
```

### 4. EmailJS (预留)

**使用场景**: SOS 求救时发送邮件通知

**配置项**:
```env
EMAILJS_SERVICE_ID=your_service_id
EMAILJS_TEMPLATE_ID=your_template_id
EMAILJS_USER_ID=your_user_id
```

---

## 项目亮点与创新

### 1. 全链路实时通信

- **SSE 推送**: 服务器主动推送位置、警报、设备状态
- **轮询兜底**: SSE 断开时自动降级为轮询，保证数据实时性
- **多端同步**: 小程序、大屏、管理后台数据实时同步

### 2. 智能状态判断

```javascript
// 成员状态自动判断
function getMemberStatus(member) {
  const now = Date.now();
  const lastUpdate = new Date(member.last_location_time).getTime();
  
  // 超过5分钟无更新 → 离线
  if (now - lastUpdate > 5 * 60 * 1000) {
    return 'offline';
  }
  
  // 有活跃警报 → 危险
  if (member.has_active_alert) {
    return 'danger';
  }
  
  // 与团队中心距离超过阈值 → 掉队
  if (member.distance_from_center > LAGGING_THRESHOLD) {
    return 'lagging';
  }
  
  return 'normal';
}
```

### 3. 密码安全升级

```javascript
// 自动迁移旧密码 (SHA-256 → scrypt)
if (user.password.length === 64) {
  // 旧密码，验证后自动升级
  const isValid = verifyLegacyPassword(password, user.password);
  if (isValid) {
    const newHash = await hashPassword(password);
    await updateUserPassword(user.id, newHash);
  }
}
```

### 4. 大屏自适应缩放

```javascript
// 根据实际屏幕尺寸缩放大屏
function scaleScreen() {
  const scaleX = window.innerWidth / 1920;
  const scaleY = window.innerHeight / 1080;
  const scale = Math.min(scaleX, scaleY);
  
  document.querySelector('.screen').style.transform = 
    `scale(${scale}) translate(-50%, -50%)`;
}
```

### 5. 批量轨迹点上传

```javascript
// 支持批量上传轨迹点，减少请求次数
// 小程序端: 积累10个点后批量上传
// 接口: POST /api/track/point
// Body: { trackId, points: [{lat, lng, alt, speed, time}, ...] }
```

### 6. 组件化设计

- **图标组件**: 36个内置图标，统一接口
- **导航栏组件**: 适配不同机型
- **TabBar 组件**: 红点提示，安全区域适配
- **轨迹录制浮窗组件** (V2.7.0): 跨页面持久显示，收起/展开双状态，全局同步录制状态

---

## 已知问题与优化建议

### 当前限制

| 问题 | 说明 | 影响 |
|------|------|------|
| API 直接使用 IP | `https://8.134.127.141/api` | 不利于 SEO，SSL 证书警告 |
| SSE 内存存储 | 客户端连接存储在内存 | 服务器重启丢失连接 |
| 单点故障 | 单服务器部署 | 服务器宕机服务不可用 |
| 无微信登录 | 使用账号密码登录 | 用户体验不够便捷 |
| 短信/邮件未实现 | SOS 通知功能预留 | 紧急通知无法送达 |

### 优化建议

#### 短期优化 (1-2周)

1. **域名备案**: 完成 ICP 备案，使用域名访问
2. **微信登录**: 实现 `wx.login` + `code2session` 一键登录
3. **消息推送**: 实现微信订阅消息，离线也能收到通知
4. **错误监控**: 集成 Sentry 等错误监控服务

#### 中期优化 (1-2月)

1. **Redis 缓存**: 引入 Redis 缓存热点数据，减少数据库压力
2. **WebSocket**: 将 SSE 升级为 WebSocket，支持双向通信
3. **负载均衡**: 使用 Nginx upstream 实现多实例负载均衡
4. **CDN 加速**: 静态资源使用 CDN 加速

#### 长期规划 (3-6月)

1. **微服务架构**: 拆分为用户服务、设备服务、消息服务等
2. **容器化部署**: 使用 Docker + Docker Compose 简化部署
3. **消息队列**: 引入 RabbitMQ/Kafka 处理高并发场景
4. **数据持久化**: 轨迹数据使用时序数据库 (InfluxDB)
5. **AI 预警**: 引入机器学习，实现智能风险预测

---

## 附录

### A. 环境变量配置

```env
# 服务器配置
PORT=3000
NODE_ENV=production

# 数据库配置
DB_HOST=localhost
DB_PORT=3306
DB_USER=ridge_user
DB_PASSWORD=your_password
DB_NAME=ridge_guardian

# 微信小程序
WECHAT_APPID=wxc3ebf565714abea9
WECHAT_SECRET=your_secret

# 高德地图
AMAP_WEB_KEY=your_web_key
AMAP_REST_KEY=your_rest_key

# 阿里云短信
ALI_ACCESS_KEY=your_access_key
ALI_ACCESS_SECRET=your_access_secret

# EmailJS
EMAILJS_SERVICE_ID=your_service_id
EMAILJS_TEMPLATE_ID=your_template_id
EMAILJS_USER_ID=your_user_id
```

### B. 数据库初始化

```bash
# 1. 创建数据库
mysql -u root -p
CREATE DATABASE ridge_guardian CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

# 2. 创建用户
CREATE USER 'ridge_user'@'localhost' IDENTIFIED BY 'your_password';
GRANT ALL PRIVILEGES ON ridge_guardian.* TO 'ridge_user'@'localhost';
FLUSH PRIVILEGES;

# 3. 初始化表结构
cd server
node scripts/init-db.js

# 4. 创建管理员
node scripts/add-admin-table.js
```

### C. 快速启动

```bash
# 1. 克隆项目
git clone <repository-url>
cd ridge-guardian

# 2. 安装后端依赖
cd server
npm install

# 3. 配置环境变量
cp .env.example .env
# 编辑 .env 填入配置

# 4. 初始化数据库
node scripts/init-db.js

# 5. 启动后端服务
npm start

# 6. 启动小程序开发
# 使用微信开发者工具打开项目根目录

# 7. 启动大屏开发
# 直接用浏览器打开 visual-big-screen/index.html

# 8. 启动管理后台开发
cd admin
npm install
npm run dev
```

### D. 版本历史

| 版本 | 日期 | 更新内容 |
|------|------|----------|
| v1.0.0 | 2026-03 | 初始版本发布 |
| v2.0.0 | 2026-05 | 接入 Node.js + MySQL 后端 |
| v2.6.0 | 2026-05 | 指挥中心大屏、SSE 推送、安全加固 |
| v2.7.0 | 2026-06 | 全局轨迹录制浮窗、录制状态持久化 |

> 详细更新日志请参考: [CHANGELOG.md](./CHANGELOG.md)

### E. 相关文档

- [README.md](./README.md) - 项目简介
- [API.md](./API.md) - API 接口文档
- [DEPLOY.md](./DEPLOY.md) - 部署指南
- [CHANGELOG.md](./CHANGELOG.md) - 版本更新日志

---

## 版权信息

**项目名称**: 穹脊守望者 (Ridge Guardian)
**开发团队**: 险境互联
**所属院校**: 东华理工大学
**开发时间**: 2026年

---

*本文档最后更新于 2026年6月13日*
