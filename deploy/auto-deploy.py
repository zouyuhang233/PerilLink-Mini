#!/usr/bin/env python3
"""穹脊守望者 — 自动部署脚本（上传代码 + 远程执行）"""
import os
import sys
import paramiko

ECS_IP = "8.134.127.141"
ECS_USER = "root"
ECS_PASS = "123456789zyhZ"
REMOTE_DIR = "/opt/ridge-guardian"
LOCAL_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# 不上传的目录/文件（.env 包含服务器专用密码，不应覆盖）
EXCLUDES = {"node_modules", ".git", "__pycache__", ".claude", ".env"}

def ssh_connect():
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(ECS_IP, username=ECS_USER, password=ECS_PASS, timeout=30)
    return client

def sftp_upload(sftp, local_path, remote_path):
    """递归上传目录（统一使用正斜杠）"""
    for item in os.listdir(local_path):
        if item in EXCLUDES:
            continue
        local_item = os.path.join(local_path, item)
        # 统一用正斜杠，避免 Windows 反斜杠问题
        remote_item = remote_path.rstrip("/") + "/" + item
        if os.path.isdir(local_item):
            try:
                sftp.mkdir(remote_item)
            except Exception:
                pass
            sftp_upload(sftp, local_item, remote_item)
        else:
            sftp.put(local_item, remote_item)
            print(f"  ↑ {remote_item}")

def run_cmd(ssh, cmd, label=""):
    """远程执行命令并打印输出"""
    if label:
        print(f"\n{'='*50}")
        print(f"  {label}")
        print(f"{'='*50}")
    stdin, stdout, stderr = ssh.exec_command(cmd, timeout=300)
    exit_code = stdout.channel.recv_exit_status()
    out = stdout.read().decode("utf-8", errors="replace")
    err = stderr.read().decode("utf-8", errors="replace")
    if out:
        print(out)
    if err:
        print(err)
    return exit_code

def main():
    import io
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8', errors='replace')
    print("=" * 50)
    print("  穹脊守望者 — 自动部署")
    print(f"  服务器: {ECS_IP}")
    print("=" * 50)

    # 1. 连接服务器
    print("\n[1/4] 连接服务器...")
    ssh = ssh_connect()
    print(f"已连接 {ECS_USER}@{ECS_IP}")

    # 2. 上传代码
    print(f"\n[2/4] 上传代码到 {REMOTE_DIR}...")
    sftp = ssh.open_sftp()
    try:
        sftp.mkdir(REMOTE_DIR)
    except Exception:
        pass
    sftp_upload(sftp, LOCAL_DIR, REMOTE_DIR)
    sftp.close()
    print("代码上传完成")

    # 3. 同步大屏 + 重启服务
    print("\n[3/4] 同步大屏文件并重启服务...")
    run_cmd(ssh, "rm -rf /var/www/big-screen && cp -r /opt/ridge-guardian/visual-big-screen /var/www/big-screen", "同步大屏静态文件")
    run_cmd(ssh, f"cd {REMOTE_DIR}/server && npm install --production 2>/dev/null", "安装依赖")
    run_cmd(ssh, "pm2 restart ridge-guardian 2>/dev/null || cd /opt/ridge-guardian/server && pm2 start app.js --name ridge-guardian", "重启 Node.js 服务")
    run_cmd(ssh, "nginx -t && systemctl reload nginx", "重载 Nginx")

    # 4. 验证
    print("\n[4/4] 验证服务...")
    run_cmd(ssh, "curl -s http://localhost:3000/api/health", "API 健康检查")
    run_cmd(ssh, "curl -sk -o /dev/null -w '%{http_code}' https://localhost/big-screen/index.html", "大屏健康检查")

    ssh.close()
    print("\n" + "=" * 50)
    print("  部署完成！")
    print(f"  访问: https://zouyuhang.online/api/health")
    print("=" * 50)

if __name__ == "__main__":
    main()
