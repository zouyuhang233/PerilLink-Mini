#!/bin/bash
# ============================================
# SSL 证书替换脚本
# 当阿里云 SSL 证书下载后运行此脚本
# 证书文件放到 /tmp/ssl/ 目录下
# ============================================

DOMAIN="zouyuhang.online"

echo "请将阿里云下载的证书文件放到 /tmp/ssl/ 目录："
echo "  /tmp/ssl/${DOMAIN}.pem   (或 .crt)"
echo "  /tmp/ssl/${DOMAIN}.key"
echo ""

# 查找证书文件
CERT_FILE=$(find /tmp/ssl/ -name "*.pem" -o -name "*.crt" 2>/dev/null | head -1)
KEY_FILE=$(find /tmp/ssl/ -name "*.key" 2>/dev/null | head -1)

if [ -z "$CERT_FILE" ] || [ -z "$KEY_FILE" ]; then
    echo "错误：未找到证书文件"
    echo "请将阿里云下载的证书上传到 /tmp/ssl/ 目录"
    exit 1
fi

echo "找到证书: ${CERT_FILE}"
echo "找到密钥: ${KEY_FILE}"

# 备份旧证书
cp /etc/nginx/ssl/cert.pem /etc/nginx/ssl/cert.pem.bak 2>/dev/null
cp /etc/nginx/ssl/key.pem /etc/nginx/ssl/key.pem.bak 2>/dev/null

# 替换证书
cp "$CERT_FILE" /etc/nginx/ssl/cert.pem
cp "$KEY_FILE" /etc/nginx/ssl/key.pem

# 重载 Nginx
nginx -t && systemctl reload nginx

echo "SSL 证书替换完成！"
echo "现在可以通过 https://${DOMAIN} 访问了"
