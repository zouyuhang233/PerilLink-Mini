/**
 * 管理员表迁移脚本
 * 运行方式: node scripts/add-admin-table.js
 */

const mysql = require('mysql2/promise')
const crypto = require('crypto')
require('dotenv').config({ path: '../.env' })

const createTableSQL = `
CREATE TABLE IF NOT EXISTS admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL COMMENT '管理员账号',
  password VARCHAR(256) NOT NULL COMMENT '密码（scrypt加密）',
  token VARCHAR(64) COMMENT '登录token',
  nick_name VARCHAR(50) DEFAULT '管理员' COMMENT '昵称',
  role VARCHAR(20) DEFAULT 'admin' COMMENT '角色: super_admin/admin',
  status TINYINT DEFAULT 1 COMMENT '状态: 1正常 0禁用',
  last_login DATETIME COMMENT '最后登录时间',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_token (token),
  INDEX idx_username (username)
) ENGINE=InnoDB COMMENT='管理员表';
`

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

async function migrate() {
  console.log('正在创建管理员表...')

  const dbConfig = {
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    database: process.env.DB_NAME || 'ridge_guardian'
  }
  if (process.env.DB_PASSWORD) dbConfig.password = process.env.DB_PASSWORD

  const conn = await mysql.createConnection(dbConfig)

  try {
    await conn.query(createTableSQL)
    console.log('admins 表创建成功')

    // 插入默认管理员
    const [existing] = await conn.query('SELECT id FROM admins WHERE username = ?', ['admin'])
    if (existing.length === 0) {
      const hashedPwd = hashPassword('admin123')
      await conn.query(
        'INSERT INTO admins (username, password, nick_name, role) VALUES (?, ?, ?, ?)',
        ['admin', hashedPwd, '超级管理员', 'super_admin']
      )
      console.log('默认管理员已创建: admin / admin123')
    } else {
      console.log('管理员账号已存在，跳过创建')
    }

    console.log('\n完成！')
  } catch (err) {
    console.error('迁移失败:', err)
    process.exit(1)
  } finally {
    await conn.end()
  }
}

migrate()
