/**
 * 数据库初始化脚本
 * 运行方式: node scripts/init-db.js
 */

const mysql = require('mysql2/promise')
require('dotenv').config({ path: '../.env' })

const createDatabaseSQL = `
CREATE DATABASE IF NOT EXISTS ridge_guardian
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;
`

const createTablesSQL = `
-- 用户表（支持账户密码登录）
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  openid VARCHAR(100) COMMENT '微信openid',
  token VARCHAR(64) COMMENT '登录token',
  session_key VARCHAR(100) COMMENT '微信session_key',
  username VARCHAR(50) UNIQUE COMMENT '登录账号',
  password VARCHAR(256) COMMENT '登录密码（scrypt加密）',
  nick_name VARCHAR(50) DEFAULT '' COMMENT '昵称',
  avatar_url VARCHAR(500) DEFAULT '' COMMENT '头像',
  phone VARCHAR(20) COMMENT '手机号',
  status TINYINT DEFAULT 1 COMMENT '状态: 1正常 0禁用',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_token (token),
  INDEX idx_openid (openid),
  INDEX idx_username (username)
) ENGINE=InnoDB COMMENT='用户表';

-- 设备表
CREATE TABLE IF NOT EXISTS devices (
  id INT AUTO_INCREMENT PRIMARY KEY,
  device_id VARCHAR(100) UNIQUE NOT NULL COMMENT '设备唯一标识',
  user_id INT COMMENT '绑定用户ID',
  name VARCHAR(50) DEFAULT '穹脊守望者' COMMENT '设备名称',
  type VARCHAR(30) DEFAULT 'watch' COMMENT '设备类型',
  connection_type VARCHAR(20) DEFAULT 'offline' COMMENT '连接类型: offline/bluetooth/wifi',
  is_online TINYINT DEFAULT 0 COMMENT '是否在线: 0离线 1在线',
  battery INT COMMENT '电量百分比',
  sensors JSON COMMENT '传感器数据',
  connected_at DATETIME COMMENT '绑定时间',
  last_report DATETIME COMMENT '最后上报时间',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_user_id (user_id),
  INDEX idx_device_id (device_id),
  INDEX idx_is_online (is_online)
) ENGINE=InnoDB COMMENT='设备表';

-- 设备自检记录
CREATE TABLE IF NOT EXISTS device_checks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  device_id VARCHAR(100) NOT NULL,
  user_id INT NOT NULL,
  result JSON COMMENT '自检结果',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_device_id (device_id)
) ENGINE=InnoDB COMMENT='设备自检记录';

-- 轨迹表
CREATE TABLE IF NOT EXISTS tracks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  track_id VARCHAR(50) UNIQUE NOT NULL COMMENT '轨迹ID',
  user_id INT NOT NULL,
  name VARCHAR(100) COMMENT '轨迹名称',
  start_time DATETIME COMMENT '开始时间',
  end_time DATETIME COMMENT '结束时间',
  point_count INT DEFAULT 0 COMMENT '轨迹点数量',
  total_distance DECIMAL(10,2) DEFAULT 0 COMMENT '总距离(米)',
  min_altitude DECIMAL(8,2) COMMENT '最低海拔',
  max_altitude DECIMAL(8,2) COMMENT '最高海拔',
  status VARCHAR(20) DEFAULT 'recording' COMMENT '状态: recording/completed',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_id (user_id),
  INDEX idx_track_id (track_id)
) ENGINE=InnoDB COMMENT='轨迹表';

-- 轨迹点表
CREATE TABLE IF NOT EXISTS track_points (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  track_id VARCHAR(50) NOT NULL,
  user_id INT NOT NULL,
  latitude DECIMAL(10,7) NOT NULL COMMENT '纬度',
  longitude DECIMAL(10,7) NOT NULL COMMENT '经度',
  altitude DECIMAL(8,2) DEFAULT 0 COMMENT '海拔',
  speed DECIMAL(6,2) DEFAULT 0 COMMENT '速度',
  accuracy DECIMAL(6,2) DEFAULT 0 COMMENT '精度',
  recorded_at DATETIME NOT NULL COMMENT '记录时间',
  INDEX idx_track_id (track_id),
  INDEX idx_recorded_at (recorded_at)
) ENGINE=InnoDB COMMENT='轨迹点表';

-- 预警表
CREATE TABLE IF NOT EXISTS alerts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  alert_id VARCHAR(50) UNIQUE NOT NULL COMMENT '预警ID',
  user_id INT NOT NULL,
  type VARCHAR(30) NOT NULL COMMENT '类型: fall/slip/drown/stray/help/env',
  title VARCHAR(100) NOT NULL COMMENT '标题',
  detail TEXT COMMENT '详情',
  severity VARCHAR(20) DEFAULT 'medium' COMMENT '严重程度: low/medium/high/critical',
  latitude DECIMAL(10,7) COMMENT '纬度',
  longitude DECIMAL(10,7) COMMENT '经度',
  device_id VARCHAR(100) COMMENT '关联设备',
  status VARCHAR(20) DEFAULT 'active' COMMENT '状态: active/resolved',
  resolved_at DATETIME COMMENT '解除时间',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_id (user_id),
  INDEX idx_status (status),
  INDEX idx_type (type)
) ENGINE=InnoDB COMMENT='预警表';

-- 队伍表
CREATE TABLE IF NOT EXISTS teams (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL COMMENT '队伍名称',
  description TEXT COMMENT '描述',
  creator_id INT NOT NULL COMMENT '创建者ID（队长）',
  team_code VARCHAR(6) UNIQUE NOT NULL COMMENT '6位邀请码',
  max_members INT DEFAULT 20 COMMENT '最大人数',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_team_code (team_code),
  INDEX idx_creator_id (creator_id)
) ENGINE=InnoDB COMMENT='队伍表';

-- 队伍成员表
CREATE TABLE IF NOT EXISTS team_members (
  id INT AUTO_INCREMENT PRIMARY KEY,
  team_id INT NOT NULL,
  user_id INT NOT NULL,
  role VARCHAR(20) DEFAULT 'member' COMMENT '角色: leader/member',
  joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_team_user (team_id, user_id),
  INDEX idx_team_id (team_id),
  INDEX idx_user_id (user_id)
) ENGINE=InnoDB COMMENT='队伍成员表';

-- 用户位置表（实时位置）
CREATE TABLE IF NOT EXISTS user_locations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNIQUE NOT NULL,
  latitude DECIMAL(10,7) NOT NULL,
  longitude DECIMAL(10,7) NOT NULL,
  altitude DECIMAL(8,2) DEFAULT 0,
  speed DECIMAL(6,2) DEFAULT 0,
  accuracy DECIMAL(6,2) DEFAULT 0,
  is_active TINYINT DEFAULT 1 COMMENT '是否在线',
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_user_id (user_id),
  INDEX idx_is_active (is_active)
) ENGINE=InnoDB COMMENT='用户位置表';

-- 紧急联系人表
CREATE TABLE IF NOT EXISTS emergency_contacts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  name VARCHAR(50) NOT NULL COMMENT '联系人姓名',
  phone VARCHAR(20) COMMENT '手机号',
  email VARCHAR(100) COMMENT '邮箱',
  friend_id INT COMMENT '关联好友ID',
  relationship VARCHAR(30) COMMENT '关系',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_id (user_id),
  INDEX idx_friend_id (friend_id)
) ENGINE=InnoDB COMMENT='紧急联系人表';

-- 环境数据表（设备上报）
CREATE TABLE IF NOT EXISTS env_data (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  device_id VARCHAR(100) NOT NULL,
  user_id INT NOT NULL,
  temperature DECIMAL(5,2) COMMENT '温度',
  humidity INT COMMENT '湿度',
  altitude DECIMAL(8,2) COMMENT '海拔',
  oxygen INT COMMENT '氧气浓度',
  pressure DECIMAL(8,2) COMMENT '气压',
  recorded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_device_id (device_id),
  INDEX idx_recorded_at (recorded_at)
) ENGINE=InnoDB COMMENT='环境数据表';

-- 好友关系表
CREATE TABLE IF NOT EXISTS friends (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL COMMENT '用户ID',
  friend_id INT NOT NULL COMMENT '好友ID',
  status VARCHAR(20) DEFAULT 'pending' COMMENT '状态: pending/accepted/rejected',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_user_friend (user_id, friend_id),
  INDEX idx_user_id (user_id),
  INDEX idx_friend_id (friend_id)
) ENGINE=InnoDB COMMENT='好友关系表';

-- 聊天消息表
CREATE TABLE IF NOT EXISTS messages (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  sender_id INT NOT NULL COMMENT '发送者ID',
  receiver_id INT NOT NULL COMMENT '接收者ID',
  content TEXT NOT NULL COMMENT '消息内容',
  msg_type VARCHAR(20) DEFAULT 'text' COMMENT '消息类型: text/image/system',
  is_read TINYINT DEFAULT 0 COMMENT '是否已读',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sender_id (sender_id),
  INDEX idx_receiver_id (receiver_id),
  INDEX idx_created_at (created_at)
) ENGINE=InnoDB COMMENT='聊天消息表';

-- 队长申请表
CREATE TABLE IF NOT EXISTS leader_applications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  team_id INT NOT NULL COMMENT '队伍ID',
  applicant_id INT NOT NULL COMMENT '申请人ID',
  status VARCHAR(20) DEFAULT 'pending' COMMENT '状态: pending/approved/rejected',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  resolved_at DATETIME COMMENT '处理时间',
  INDEX idx_team_id (team_id),
  INDEX idx_applicant_id (applicant_id),
  INDEX idx_status (status)
) ENGINE=InnoDB COMMENT='队长申请表';

-- 系统通知表
CREATE TABLE IF NOT EXISTS notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL COMMENT '接收者ID',
  type VARCHAR(30) NOT NULL COMMENT '类型: friend_request/leader_application/team_invite/message',
  title VARCHAR(100) NOT NULL COMMENT '标题',
  content TEXT COMMENT '内容',
  related_id VARCHAR(50) COMMENT '关联ID',
  is_read TINYINT DEFAULT 0 COMMENT '是否已读',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_id (user_id),
  INDEX idx_is_read (is_read)
) ENGINE=InnoDB COMMENT='系统通知表';
`

async function initDatabase() {
  console.log('Initializing database...')

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '123456',
    multipleStatements: true
  })

  try {
    await conn.query(createDatabaseSQL)
    console.log('Database "ridge_guardian" created.')

    await conn.query('USE ridge_guardian')

    const statements = createTablesSQL
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0)

    for (const stmt of statements) {
      await conn.query(stmt)
    }
    console.log('All tables created successfully.')

    // 数据库迁移：为 emergency_contacts 添加 friend_id 列（如果不存在）
    try {
      const [columns] = await conn.query(
        "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = 'ridge_guardian' AND TABLE_NAME = 'emergency_contacts' AND COLUMN_NAME = 'friend_id'"
      )
      if (columns.length === 0) {
        await conn.query('ALTER TABLE emergency_contacts ADD COLUMN friend_id INT COMMENT "关联好友ID" AFTER email')
        await conn.query('ALTER TABLE emergency_contacts ADD INDEX idx_friend_id (friend_id)')
        console.log('Migration: added friend_id to emergency_contacts')
      }
    } catch (e) {
      console.log('Migration check skipped:', e.message)
    }

    // 数据库迁移：为 devices 添加 connection_type 和 is_online 列（如果不存在）
    try {
      const [cols] = await conn.query(
        "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = 'ridge_guardian' AND TABLE_NAME = 'devices' AND COLUMN_NAME = 'connection_type'"
      )
      if (cols.length === 0) {
        await conn.query("ALTER TABLE devices ADD COLUMN connection_type VARCHAR(20) DEFAULT 'offline' COMMENT '连接类型: offline/bluetooth/wifi' AFTER type")
        await conn.query("ALTER TABLE devices ADD COLUMN is_online TINYINT DEFAULT 0 COMMENT '是否在线: 0离线 1在线' AFTER connection_type")
        await conn.query('ALTER TABLE devices ADD INDEX idx_is_online (is_online)')
        console.log('Migration: added connection_type and is_online to devices')
      }
    } catch (e) {
      console.log('Migration check skipped:', e.message)
    }

    console.log('\nDone! Database is ready.')
  } catch (err) {
    console.error('Init error:', err)
    process.exit(1)
  } finally {
    await conn.end()
  }
}

initDatabase()
