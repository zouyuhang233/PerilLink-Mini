# 穹脊守望者 — 部署指南

> 域名：`zouyuhang.online`
> 服务器：阿里云 ECS

---

## 一、部署步骤总览

```
1. 阿里云控制台操作（安全组、域名解析）
2. 上传代码到 ECS
3. 在服务器运行部署脚本
4. 申请 SSL 证书并替换
5. 微信小程序后台配置合法域名
6. 上传小程序新版本
```

---

## 二、阿里云控制台操作

### 2.1 安全组放行端口

ECS 控制台 → 实例 → 安全组 → 配置规则 → 入方向：

| 端口 | 协议 | 授权对象 | 用途 |
|------|------|----------|------|
| 80 | TCP | 0.0.0.0/0 | HTTP |
| 443 | TCP | 0.0.0.0/0 | HTTPS |
| 22 | TCP | 你的IP | SSH |

### 2.2 域名解析

域名控制台 → 域名解析 → 添加记录：

| 主机记录 | 记录类型 | 记录值 |
|----------|----------|--------|
| @ | A | 你的ECS公网IP |
| www | A | 你的ECS公网IP |

### 2.3 申请免费 SSL 证书

1. 阿里云控制台 → 云安全 → SSL证书 → 免费证书 → 购买（0元）
2. 证书详情 → 域名验证 → DNS验证
3. 在域名解析中添加对应的 TXT 记录
4. 验证通过后下载证书（Nginx 格式）

---

## 三、部署操作

### 方式一：Git 部署（推荐）

如果你的代码已推送到 GitHub/Gitee：

```bash
# SSH 登录 ECS
ssh root@你的ECS公网IP

# 克隆代码
cd /opt
git clone https://你的仓库地址.git ridge-guardian

# 运行部署脚本
cd ridge-guardian
bash deploy/setup-server.sh
```

### 方式二：直接上传

```bash
# 1. 在本地修改 deploy/upload.sh 中的 ECS_IP
# 2. 运行上传脚本
bash deploy/upload.sh

# 3. SSH 登录服务器运行部署脚本
ssh root@你的ECS公网IP
cd /opt/ridge-guardian
bash deploy/setup-server.sh
```

### 方式三：scp 手动上传

```bash
# 在本地 Git Bash / 终端中运行
scp -r ./* root@你的ECS公网IP:/opt/ridge-guardian/

# SSH 登录服务器
ssh root@你的ECS公网IP
cd /opt/ridge-guardian
npm install --production
npm run db:init
pm2 start server/app.js --name ridge-guardian
```

---

## 四、SSL 证书替换

部署脚本会先使用自签证书。拿到阿里云正式证书后：

```bash
# 1. 将证书上传到服务器
scp /path/to/zouyuhang.online.pem root@你的ECS公网IP:/tmp/ssl/
scp /path/to/zouyuhang.online.key root@你的ECS公网IP:/tmp/ssl/

# 2. SSH 到服务器运行替换脚本
ssh root@你的ECS公网IP
bash /opt/ridge-guardian/deploy/nginx-ssl.sh
```

---

## 五、微信小程序后台配置

登录 [mp.weixin.qq.com](https://mp.weixin.qq.com)：

1. **开发管理** → **开发设置** → **服务器域名**
2. 添加 `request 合法域名`：`https://zouyuhang.online`
3. 如果使用大屏 SSE，还需添加到 `uploadFile 合法域名` 和 `downloadFile 合法域名`

---

## 六、更新小程序

1. 修改 `utils/api.js` 中 `BASE_URL` 为 `https://zouyuhang.online/api`（已完成）
2. 微信开发者工具 → 上传新版本
3. 提交审核 → 发布

---

## 七、常用运维命令

```bash
# 查看服务状态
pm2 status

# 查看日志
pm2 logs ridge-guardian

# 重启服务
pm2 restart ridge-guardian

# 查看 Nginx 状态
systemctl status nginx

# 重载 Nginx 配置
nginx -t && systemctl reload nginx

# 查看端口占用
netstat -tlnp | grep 3000

# 进入 MySQL
mysql -u ridge_user -p
```

---

## 八、数据库管理

```bash
# 登录 MySQL
mysql -u root -p

# 查看数据库
SHOW DATABASES;

# 查看表
USE ridge_guardian;
SHOW TABLES;

# 导出数据
mysqldump -u ridge_user -p ridge_guardian > backup.sql

# 导入数据
mysql -u ridge_user -p ridge_guardian < backup.sql
```

---

## 九、排查问题

| 问题 | 解决方案 |
|------|----------|
| 访问 https 报错 | 检查 SSL 证书是否正确替换，`nginx -t` 测试 |
| API 返回 502 | PM2 进程挂了，`pm2 restart ridge-guardian` |
| 小程序请求失败 | 检查后台合法域名是否配置 |
| SSE 连接断开 | 检查 Nginx 的 `proxy_read_timeout` 设置 |
| 数据库连接失败 | 检查 `.env` 中的 DB 配置，确认 MySQL 已启动 |
