#!/bin/bash
# ============================================
# 本地上传代码到 ECS 的脚本
# 在本地 Windows (Git Bash) 或 Mac 上运行
# ============================================

ECS_IP="8.134.127.141"
ECS_USER="root"
REMOTE_DIR="/opt/ridge-guardian"

echo "请修改此脚本中的 ECS_IP 为你的服务器公网 IP"
echo "用法: bash deploy/upload.sh"
echo ""

# 检查 IP 是否已修改
if [ "$ECS_IP" = "你的ECS公网IP" ]; then
    echo "请先编辑 deploy/upload.sh，填入你的 ECS 公网 IP"
    exit 1
fi

echo "正在上传代码到 ${ECS_USER}@${ECS_IP}:${REMOTE_DIR} ..."

# 排除不需要的文件
rsync -avz --progress \
    --exclude 'node_modules' \
    --exclude '.git' \
    --exclude 'server/.env' \
    --exclude '*.log' \
    -e "ssh -o StrictHostKeyChecking=no" \
    ./ ${ECS_USER}@${ECS_IP}:${REMOTE_DIR}/

echo ""
echo "上传完成！"
echo "然后 SSH 到服务器运行: bash /opt/ridge-guardian/deploy/setup-server.sh"
