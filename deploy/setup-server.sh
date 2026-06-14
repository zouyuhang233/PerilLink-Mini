#!/bin/bash
# ============================================
# 穹脊守望者 — 阿里云 ECS 一键部署脚本
# 在 ECS 服务器上以 root 运行此脚本
# ============================================

set -e

DOMAIN="zouyuhang.online"
APP_DIR="/opt/ridge-guardian"
DB_NAME="ridge_guardian"
DB_USER="ridge_user"
DB_PASS="$(openssl rand -base64 16)"
JWT_SECRET="$(openssl rand -hex 32)"

echo "=========================================="
echo "  穹脊守望者 — 服务器初始化"
echo "=========================================="

# 1. 更新系统
echo "[1/8] 更新系统..."
if command -v apt-get &> /dev/null; then
    apt-get update -y && apt-get upgrade -y
    apt-get install -y curl git build-essential
elif command -v yum &> /dev/null; then
    yum update -y
    yum install -y curl git gcc-c++ make
fi

# 2. 安装 Node.js 18
echo "[2/8] 安装 Node.js 18..."
if ! command -v node &> /dev/null || [[ "$(node -v)" != v18* ]]; then
    curl -fsSL https://rpm.nodesource.com/setup_18.x | bash - 2>/dev/null || \
    curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
    if command -v apt-get &> /dev/null; then
        apt-get install -y nodejs
    else
        yum install -y nodejs
    fi
fi
echo "Node.js $(node -v) 已安装"

# 3. 安装 MySQL
echo "[3/8] 安装 MySQL..."
if ! command -v mysql &> /dev/null; then
    if command -v apt-get &> /dev/null; then
        debconf-set-selections <<< "mysql-server mysql-server/root_password password ${DB_PASS}"
        debconf-set-selections <<< "mysql-server mysql-server/root_password_again password ${DB_PASS}"
        apt-get install -y mysql-server
    else
        yum install -y mysql-server
    fi
    systemctl start mysqld
    systemctl enable mysqld
fi

# 4. 安装 Nginx + PM2
echo "[4/8] 安装 Nginx 和 PM2..."
if ! command -v nginx &> /dev/null; then
    if command -v apt-get &> /dev/null; then
        apt-get install -y nginx
    else
        yum install -y nginx
    fi
fi
npm install -g pm2

# 5. 配置 MySQL
echo "[5/8] 配置数据库..."
mysql -u root -e "CREATE DATABASE IF NOT EXISTS ${DB_NAME} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;" 2>/dev/null || \
mysql -u root -p"${DB_PASS}" -e "CREATE DATABASE IF NOT EXISTS ${DB_NAME} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

mysql -u root -e "CREATE USER IF NOT EXISTS '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASS}';" 2>/dev/null || \
mysql -u root -p"${DB_PASS}" -e "CREATE USER IF NOT EXISTS '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASS}';"

mysql -u root -e "GRANT ALL PRIVILEGES ON ${DB_NAME}.* TO '${DB_USER}'@'localhost'; FLUSH PRIVILEGES;" 2>/dev/null || \
mysql -u root -p"${DB_PASS}" -e "GRANT ALL PRIVILEGES ON ${DB_NAME}.* TO '${DB_USER}'@'localhost'; FLUSH PRIVILEGES;"

echo "数据库用户: ${DB_USER}"
echo "数据库密码: ${DB_PASS}"

# 6. 部署应用
echo "[6/8] 部署应用代码..."
mkdir -p ${APP_DIR}

# 如果是 Git 仓库则拉取，否则等待上传
if [ -d "${APP_DIR}/.git" ]; then
    cd ${APP_DIR} && git pull
else
    echo "请将项目代码上传到 ${APP_DIR} 目录"
    echo "或者修改此脚本中的 git clone 地址"
fi

cd ${APP_DIR}/server

# 写入 .env
cat > .env << EOF
PORT=3000

DB_HOST=localhost
DB_PORT=3306
DB_USER=${DB_USER}
DB_PASSWORD=${DB_PASS}
DB_NAME=${DB_NAME}

WX_APPID=wxc3ebf565714abea9
WX_SECRET=3cd58781b0126744b53e893648d13fdf

AMAP_REST_KEY=000f5d6cf954cef7e26829f36ef8f45a
JWT_SECRET=${JWT_SECRET}
EOF

echo "已生成 .env 文件"

# 安装依赖
npm install --production

# 初始化数据库表
npm run db:init

# 7. PM2 启动
echo "[7/8] 启动 Node.js 服务..."
pm2 delete ridge-guardian 2>/dev/null || true
pm2 start app.js --name ridge-guardian
pm2 save
pm2 startup 2>/dev/null || true

# 8. 配置 Nginx
echo "[8/8] 配置 Nginx..."

# 复制大屏静态文件到 Nginx 目录
mkdir -p /var/www
cp -r ${APP_DIR}/visual-big-screen /var/www/big-screen

# 写入 Nginx 配置（CentOS 用 conf.d）
cat > /etc/nginx/conf.d/ridge.conf << 'NGINX_EOF'
# HTTP -> HTTPS 重定向
server {
    listen 80;
    server_name zouyuhang.online www.zouyuhang.online;
    return 301 https://$server_name$request_uri;
}

# HTTPS 主配置
server {
    listen 443 ssl http2;
    server_name zouyuhang.online www.zouyuhang.online;

    ssl_certificate /etc/nginx/ssl/cert.pem;
    ssl_certificate_key /etc/nginx/ssl/key.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;

    location /api/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /api/sse/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Connection "";
        proxy_http_version 1.1;
        chunked_transfer_encoding off;
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 86400s;
    }

    location /big-screen {
        root /var/www;
        index index.html;
        try_files $uri $uri/ /big-screen/index.html;
    }

    location / {
        root /var/www/html;
        index index.html;
    }
}
NGINX_EOF

# 生成自签证书（后续替换为正式证书）
mkdir -p /etc/nginx/ssl
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
    -keyout /etc/nginx/ssl/key.pem \
    -out /etc/nginx/ssl/cert.pem \
    -subj "/CN=${DOMAIN}" 2>/dev/null

# 清理默认配置，启用站点
rm -f /etc/nginx/sites-enabled/default 2>/dev/null
nginx -t && systemctl restart nginx
systemctl enable nginx

echo ""
echo "=========================================="
echo "  部署完成！"
echo "=========================================="
echo ""
echo "数据库密码: ${DB_PASS}"
echo "JWT密钥: ${JWT_SECRET}"
echo "请保存以上信息到安全的地方！"
echo ""
echo "下一步："
echo "1. 在阿里云控制台申请免费 SSL 证书"
echo "2. 将证书文件替换 /etc/nginx/ssl/ 下的自签证书"
echo "3. 在域名控制台添加 A 记录指向本机公网 IP"
echo "4. 在微信小程序后台添加合法域名 https://${DOMAIN}"
echo "5. 修改小程序 utils/api.js 中的 BASE_URL"
echo ""
