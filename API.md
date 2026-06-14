# 穹脊守望者 — 后端 API 接口文档

> 基础地址：`https://zouyuhang.online/api`（生产环境）  
> 数据格式：JSON  
> 字符编码：UTF-8

---

## 通用说明

### 请求头

| Header | 值 | 说明 |
|--------|-----|------|
| `Content-Type` | `application/json` | 请求体格式 |
| `Authorization` | `Bearer <token>` | 登录后携带，除登录/注册外所有接口必传 |

### 通用响应格式

```json
{
  "code": 0,
  "msg": "操作成功",
  "data": {}
}
```

| code | 含义 |
|------|------|
| `0` | 成功 |
| `400` | 参数错误 |
| `401` | 未登录 / Token 过期 |
| `403` | 无权限 |
| `404` | 资源不存在 |
| `429` | 请求过于频繁 |
| `500` | 服务器内部错误 |

### 安全策略

| 策略 | 说明 |
|------|------|
| 速率限制 | 登录/注册：20 次/5 分钟；通用 API：60 次/分钟 |
| 密码存储 | scrypt 算法（带随机盐值），兼容旧版 SHA-256 自动升级 |
| 输入净化 | 自动去除请求体中的 HTML 标签 |
| CORS | 仅允许 `zouyuhang.online` 域名跨域请求 |
| 请求体限制 | 最大 1MB |

---

## 1. 用户模块

### 1.1 注册

**POST** `/user/register`

**请求体：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| username | string | 是 | 登录账号，3-20位 |
| password | string | 是 | 密码，至少6位 |
| nickName | string | 否 | 昵称，默认使用账号 |

**请求示例：**

```json
{
  "username": "hiker01",
  "password": "123456",
  "nickName": "登山者"
}
```

**成功响应：**

```json
{
  "code": 0,
  "msg": "注册成功",
  "data": {
    "token": "a1b2c3d4...",
    "user": {
      "id": 1,
      "username": "hiker01",
      "nick_name": "登山者",
      "avatar_url": "",
      "created_at": "2026-05-03T10:00:00.000Z"
    }
  }
}
```

---

### 1.2 登录

**POST** `/user/login`

**请求体：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| username | string | 是 | 登录账号 |
| password | string | 是 | 密码 |

**成功响应：**

```json
{
  "code": 0,
  "data": {
    "token": "a1b2c3d4...",
    "user": {
      "id": 1,
      "username": "hiker01",
      "nick_name": "登山者",
      "avatar_url": "https://...",
      "phone": null,
      "created_at": "2026-05-03T10:00:00.000Z"
    }
  }
}
```

**失败响应：**

```json
{
  "code": 400,
  "msg": "账号或密码错误"
}
```

> 注：无论用户名不存在还是密码错误，均返回相同错误信息，防止用户枚举攻击。

---

### 1.3 获取个人信息

**GET** `/user/profile`

**响应示例：**

```json
{
  "code": 0,
  "data": {
    "id": 1,
    "username": "hiker01",
    "nick_name": "登山者",
    "avatar_url": "https://...",
    "phone": "13800138000",
    "created_at": "2026-05-03T10:00:00.000Z"
  }
}
```

---

### 1.4 更新个人信息

**PUT** `/user/profile`

**请求体：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| nickName | string | 否 | 新昵称 |
| avatarUrl | string | 否 | 新头像 URL |
| phone | string | 否 | 手机号 |

---

### 1.5 修改密码

**PUT** `/user/password`

**请求体：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| oldPassword | string | 是 | 旧密码 |
| newPassword | string | 是 | 新密码（至少6位） |

---

### 1.6 搜索用户

**GET** `/user/search?keyword=xxx`

按用户名模糊搜索，用于添加好友。

**响应示例：**

```json
{
  "code": 0,
  "data": [
    {
      "id": 2,
      "username": "hiker02",
      "nick_name": "队友A",
      "avatar_url": ""
    }
  ]
}
```

---

### 1.7 退出登录

**POST** `/user/logout`

---

## 2. 队伍模块

### 2.1 创建队伍

**POST** `/team/create`

创建者自动成为队长，生成6位随机邀请码。

**请求体：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| name | string | 是 | 队伍名称 |
| description | string | 否 | 描述 |

**成功响应：**

```json
{
  "code": 0,
  "msg": "队伍创建成功",
  "data": {
    "id": 1,
    "name": "登山小队",
    "team_code": "A3F8B2",
    "creator_id": 1,
    "created_at": "2026-05-03T10:30:00.000Z"
  }
}
```

---

### 2.2 加入队伍

**POST** `/team/join`

输入6位邀请码加入队伍，角色为队员。

**请求体：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| teamCode | string | 是 | 6位邀请码 |

---

### 2.3 获取队伍信息

**GET** `/team/info`

返回当前用户所在队伍信息及我的角色。

**响应示例：**

```json
{
  "code": 0,
  "data": {
    "id": 1,
    "name": "登山小队",
    "team_code": "A3F8B2",
    "creator_id": 1,
    "my_role": "leader"
  }
}
```

---

### 2.4 获取队员列表

**GET** `/team/members`

**响应示例：**

```json
{
  "code": 0,
  "data": [
    {
      "id": 1,
      "username": "hiker01",
      "nick_name": "队长",
      "role": "leader",
      "latitude": 28.6827,
      "longitude": 115.8579,
      "altitude": 2850
    },
    {
      "id": 2,
      "username": "hiker02",
      "nick_name": "队员A",
      "role": "member"
    }
  ]
}
```

---

### 2.5 剔除队员

**POST** `/team/remove-member`

仅队长可操作。

**请求体：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| userId | number | 是 | 要移除的用户 ID |

---

### 2.6 申请成为队长

**POST** `/team/apply-leader`

队员发起申请，队长收到通知。

---

### 2.7 获取队长申请列表

**GET** `/team/applications`

仅队长可调用，返回待处理的申请。

**响应示例：**

```json
{
  "code": 0,
  "data": [
    {
      "id": 1,
      "applicant_id": 2,
      "nick_name": "队员A",
      "username": "hiker02",
      "status": "pending",
      "created_at": "2026-05-03T11:00:00.000Z"
    }
  ]
}
```

---

### 2.8 处理队长申请

**POST** `/team/handle-application`

**请求体：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| applicationId | number | 是 | 申请 ID |
| action | string | 是 | `approve` 同意 / `reject` 拒绝 |

同意后：申请人变成队长，原队长变成队员。

---

### 2.9 退出队伍

**POST** `/team/leave`

队长不能直接退出，需先解散队伍。

---

### 2.10 解散队伍

**POST** `/team/disband`

仅创建者（队长）可操作。

---

### 2.11 上报位置

**POST** `/team/location`

**请求体：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| latitude | number | 是 | 纬度 |
| longitude | number | 是 | 经度 |
| altitude | number | 否 | 海拔 |
| speed | number | 否 | 速度 |
| accuracy | number | 否 | 精度 |

---

## 3. 好友模块

### 3.1 发送好友申请

**POST** `/friend/add`

**请求体：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| friendId | number | 是 | 目标用户 ID |

---

### 3.2 处理好友申请

**POST** `/friend/handle`

**请求体：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| friendId | number | 是 | 申请人 ID |
| action | string | 是 | `accept` 同意 / `reject` 拒绝 |

---

### 3.3 获取好友列表

**GET** `/friend/list`

**响应示例：**

```json
{
  "code": 0,
  "data": [
    {
      "id": 2,
      "username": "hiker02",
      "nick_name": "队友A",
      "avatar_url": "",
      "status": "accepted"
    }
  ]
}
```

---

### 3.4 获取待处理好友申请

**GET** `/friend/pending`

---

### 3.5 删除好友

**DELETE** `/friend/:friendId`

同时清除聊天记录。

---

### 3.6 邀请好友加入队伍

**POST** `/friend/invite-team`

**请求体：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| friendId | number | 是 | 好友 ID |

发送通知给好友，包含队伍邀请码。

---

## 4. 聊天模块

### 4.1 发送消息

**POST** `/chat/send`

仅好友之间可发送。

**请求体：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| receiverId | number | 是 | 接收者 ID |
| content | string | 是 | 消息内容 |
| msgType | string | 否 | 消息类型：`text`/`image`/`system`，默认 text |

**成功响应：**

```json
{
  "code": 0,
  "data": {
    "id": 1,
    "sender_id": 1,
    "receiver_id": 2,
    "content": "你好",
    "msg_type": "text",
    "created_at": "2026-05-03T10:30:00.000Z"
  }
}
```

---

### 4.2 获取聊天记录

**GET** `/chat/history?friendId=2&page=1&pageSize=50`

自动标记未读消息为已读。

**响应示例：**

```json
{
  "code": 0,
  "data": [
    {
      "id": 1,
      "sender_id": 1,
      "receiver_id": 2,
      "content": "你好",
      "msg_type": "text",
      "sender_name": "登山者",
      "created_at": "2026-05-03T10:30:00.000Z"
    }
  ]
}
```

---

### 4.3 获取最近聊天列表

**GET** `/chat/recent`

**响应示例：**

```json
{
  "code": 0,
  "data": [
    {
      "friend_id": 2,
      "user": {
        "id": 2,
        "username": "hiker02",
        "nick_name": "队友A",
        "avatar_url": ""
      },
      "last_message": {
        "content": "明天几点出发？",
        "created_at": "2026-05-03T10:30:00.000Z"
      },
      "unread_count": 2
    }
  ]
}
```

---

### 4.4 获取未读消息数

**GET** `/chat/unread-count`

---

## 5. 通知模块

### 5.1 获取通知列表

**GET** `/notification/list`

**响应示例：**

```json
{
  "code": 0,
  "data": [
    {
      "id": 1,
      "type": "friend_request",
      "title": "好友申请",
      "content": "队友A 请求添加你为好友",
      "is_read": 0,
      "created_at": "2026-05-03T10:30:00.000Z"
    },
    {
      "id": 2,
      "type": "leader_application",
      "title": "队长申请",
      "content": "队员A 申请成为队长",
      "related_id": "1",
      "is_read": 0
    }
  ]
}
```

**通知类型：**

| type | 说明 |
|------|------|
| `friend_request` | 好友申请 |
| `leader_application` | 队长申请 |
| `team_invite` | 队伍邀请 |
| `message` | 聊天消息 |
| `system` | 系统通知 |

---

### 5.2 获取未读通知数

**GET** `/notification/unread-count`

---

### 5.3 标记通知为已读

**PUT** `/notification/read/:id`

---

### 5.4 标记所有通知为已读

**PUT** `/notification/read-all`

---

### 5.5 删除通知

**DELETE** `/notification/:id`

---

## 6. 设备模块

### 6.1 绑定设备

**POST** `/device/bind`

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| deviceId | string | 是 | 设备唯一标识 |
| name | string | 否 | 设备名称 |
| type | string | 否 | 设备类型 |

---

### 6.2 获取设备信息

**GET** `/device/info`

---

### 6.3 设备上报状态

**POST** `/device/report`

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| deviceId | string | 是 | 设备 ID |
| battery | number | 否 | 电量 (0-100) |
| sensors | object | 否 | 传感器数据 |

---

### 6.4 设备自检

**POST** `/device/check`

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| deviceId | string | 是 | 设备 ID |

---

### 6.5 解绑设备

**POST** `/device/unbind`

---

## 7. 轨迹模块

### 7.1 开始记录

**POST** `/track/start`

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| name | string | 否 | 轨迹名称 |

---

### 7.2 上报轨迹点

**POST** `/track/point`

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| trackId | string | 是 | 轨迹 ID |
| points | array | 是 | 轨迹点数组 |

points 元素：`latitude`, `longitude`, `altitude`, `speed`, `accuracy`, `timestamp`

---

### 7.3 停止并保存

**POST** `/track/stop`

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| trackId | string | 是 | 轨迹 ID |

---

### 7.4 获取轨迹列表

**GET** `/track/list?page=1&pageSize=20`

---

### 7.5 获取轨迹详情

**GET** `/track/:trackId`

---

### 7.6 删除轨迹

**DELETE** `/track/:trackId`

---

## 8. 预警模块

### 8.1 创建预警

**POST** `/alert/create`

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| type | string | 是 | `fall`/`slip`/`drown`/`stray`/`help`/`env` |
| title | string | 是 | 预警标题 |
| detail | string | 否 | 详情 |
| severity | string | 否 | `low`/`medium`/`high`/`critical` |
| latitude | number | 否 | 纬度 |
| longitude | number | 否 | 经度 |

---

### 8.2 获取预警列表

**GET** `/alert/list?status=active&type=fall`

---

### 8.3 解除预警

**PUT** `/alert/:alertId/resolve`

---

### 8.4 删除预警

**DELETE** `/alert/:alertId`

---

## 9. 紧急求助模块

### 9.1 获取紧急联系人

**GET** `/emergency/contacts`

---

### 9.2 添加紧急联系人

**POST** `/emergency/contacts`

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| name | string | 是 | 姓名 |
| phone | string | 否 | 手机号 |
| email | string | 否 | 邮箱 |
| relationship | string | 否 | 关系 |

---

### 9.3 更新紧急联系人

**PUT** `/emergency/contacts/:id`

---

### 9.4 删除紧急联系人

**DELETE** `/emergency/contacts/:id`

---

### 9.5 发送紧急求助

**POST** `/emergency/send`

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| latitude | number | 否 | 纬度 |
| longitude | number | 否 | 经度 |
| altitude | number | 否 | 海拔 |

---

## 10. 健康检查

**GET** `/health`

无需鉴权。

```json
{
  "code": 0,
  "msg": "ok",
  "time": "2026-05-03T10:30:00.000Z"
}
```

---

## 11. 指挥中心大屏模块

> 以下接口均无需 Token 鉴权，供指挥中心可视化大屏直接调用。

### 11.1 全局统计

**GET** `/dashboard/stats`

**响应示例：**

```json
{
  "code": 0,
  "data": {
    "totalUsers": 12,
    "totalTeams": 3,
    "totalDevices": 8,
    "activeAlerts": 2,
    "onlineUsers": 5,
    "activeTracks": 1
  }
}
```

---

### 11.2 全量用户列表

**GET** `/dashboard/all-users`

返回所有注册用户，含队伍信息和最后位置时间。

**响应示例：**

```json
{
  "code": 0,
  "data": [
    {
      "id": 1,
      "username": "hiker01",
      "nick_name": "登山者",
      "avatar_url": "",
      "status": 1,
      "created_at": "2026-05-03T10:00:00.000Z",
      "team_id": 1,
      "team_name": "登山小队",
      "team_role": "leader",
      "is_active": 1,
      "last_location": "2026-05-03T10:30:00.000Z"
    }
  ]
}
```

---

### 11.3 全量队伍列表

**GET** `/dashboard/all-teams`

返回所有队伍，含成员数和在线数。

**响应示例：**

```json
{
  "code": 0,
  "data": [
    {
      "id": 1,
      "name": "登山小队",
      "team_code": "A3F8B2",
      "creator_name": "登山者",
      "member_count": 5,
      "online_count": 3,
      "created_at": "2026-05-03T10:30:00.000Z"
    }
  ]
}
```

---

### 11.4 全部在线位置

**GET** `/device/all-locations`

返回所有 `is_active=1` 的用户位置，含设备电量和队伍信息。

**响应示例：**

```json
{
  "code": 0,
  "data": [
    {
      "id": 1,
      "nick_name": "登山者",
      "username": "hiker01",
      "latitude": 28.6827,
      "longitude": 115.8579,
      "altitude": 2850,
      "speed": 1.2,
      "battery": 85,
      "device_id": "DEV001",
      "last_report": "2026-05-03T10:30:00.000Z",
      "team_id": 1,
      "team_name": "登山小队",
      "team_role": "leader",
      "updated_at": "2026-05-03T10:30:00.000Z"
    }
  ]
}
```

---

### 11.5 全系统预警列表

**GET** `/dashboard/all-alerts?status=active&type=fall&page=1&pageSize=100`

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| status | string | 否 | 筛选状态：`active`/`resolved` |
| type | string | 否 | 筛选类型：`fall`/`slip`/`drown`/`stray`/`help`/`env` |
| page | number | 否 | 页码，默认 1 |
| pageSize | number | 否 | 每页条数，默认 100 |

**响应示例：**

```json
{
  "code": 0,
  "data": {
    "list": [
      {
        "alert_id": 1,
        "user_id": 1,
        "type": "fall",
        "title": "跌倒预警",
        "detail": "检测到异常加速度",
        "severity": "high",
        "status": "active",
        "latitude": 28.6827,
        "longitude": 115.8579,
        "nick_name": "登山者",
        "username": "hiker01",
        "created_at": "2026-05-03T10:30:00.000Z"
      }
    ],
    "total": 5
  }
}
```

---

### 11.6 全部设备状态

**GET** `/dashboard/all-devices`

**响应示例：**

```json
{
  "code": 0,
  "data": [
    {
      "device_id": "DEV001",
      "name": "登山背包传感器",
      "user_id": 1,
      "battery": 85,
      "last_report": "2026-05-03T10:30:00.000Z",
      "nick_name": "登山者",
      "username": "hiker01"
    }
  ]
}
```

---

### 11.7 轨迹列表

**GET** `/dashboard/track-list?page=1&pageSize=50`

**响应示例：**

```json
{
  "code": 0,
  "data": {
    "list": [
      {
        "track_id": "tr_abc123",
        "name": "上午登山",
        "user_id": 1,
        "status": "recording",
        "total_distance": 3200,
        "start_time": "2026-05-03T08:00:00.000Z",
        "end_time": null,
        "point_count": 48,
        "nick_name": "登山者"
      }
    ],
    "total": 10
  }
}
```

---

### 11.8 轨迹详情（含轨迹点）

**GET** `/dashboard/track-points/:trackId`

**响应示例：**

```json
{
  "code": 0,
  "data": {
    "track_id": "tr_abc123",
    "name": "上午登山",
    "status": "completed",
    "points": [
      {
        "id": 1,
        "latitude": 28.6827,
        "longitude": 115.8579,
        "altitude": 2850,
        "speed": 1.2,
        "recorded_at": "2026-05-03T08:00:00.000Z"
      }
    ]
  }
}
```

---

### 11.9 环境数据

**GET** `/dashboard/env-data`

返回最近 50 条环境数据记录。

**响应示例：**

```json
{
  "code": 0,
  "data": [
    {
      "id": 1,
      "device_id": "DEV001",
      "user_id": 1,
      "temperature": 22.5,
      "humidity": 65,
      "altitude": 2850,
      "device_name": "登山背包传感器",
      "nick_name": "登山者",
      "recorded_at": "2026-05-03T10:30:00.000Z"
    }
  ]
}
```

---

### 11.10 解除预警（管理员）

**POST** `/dashboard/resolve-alert`

**请求体：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| alertId | number | 是 | 预警 ID |

解除后通过 SSE 广播通知所有大屏客户端。

---

## 12. SSE 实时推送

**GET** `/api/sse/stream`

无需鉴权，建立 SSE 长连接。推送事件类型：

| 事件 | 说明 | 数据字段 |
|------|------|----------|
| `location` | 位置更新 | userId, latitude, longitude, altitude, speed |
| `alert` | 预警事件 | alert_id, type, title, severity, status, user_id |
| `device` | 设备状态 | deviceId, battery |
| `track` | 轨迹更新 | track_id, status |
| `env` | 环境数据 | device_id, temperature, humidity, altitude |

---

## 13. 高德地图代理

> 以下接口代理高德 REST API，带 10 分钟内存缓存。

### 13.1 逆地理编码

**GET** `/api/amap/reverse-geocode?lat=28.6827&lng=115.8579`

### 13.2 地理编码

**GET** `/api/amap/geocode?address=南昌市`

### 13.3 路线规划

**GET** `/api/amap/direction?origin=lat,lng&destination=lat,lng`

### 13.4 天气查询

**GET** `/api/amap/weather?city=360100`

---

## 数据库表结构

| 表名 | 用途 |
|------|------|
| `users` | 用户（支持账号密码 + 微信登录） |
| `devices` | 设备绑定 |
| `device_checks` | 自检记录 |
| `tracks` | 轨迹主表 |
| `track_points` | 轨迹点 |
| `alerts` | 预警记录 |
| `teams` | 队伍（6位邀请码） |
| `team_members` | 队伍成员（leader/member） |
| `user_locations` | 实时位置 |
| `emergency_contacts` | 紧急联系人 |
| `env_data` | 环境数据 |
| `friends` | 好友关系 |
| `messages` | 聊天消息 |
| `leader_applications` | 队长申请 |
| `notifications` | 系统通知 |
