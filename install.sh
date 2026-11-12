#!/bin/bash
set -e
echo "=== PandaV7 部署脚本 ==="
[ "$(id -u)" -eq 0 ] || { echo "需 root"; exit 1; }
# 目录
cp -a fisher-node /opt/fisher-node
cp -a fengjc_site /opt/fengjc_site
cp -a frps /opt/frps
mkdir -p /etc/nginx/conf.d /etc/nginx/snippets
cp nginx/fisher.conf /etc/nginx/conf.d/
cp nginx/fisher-static.conf /etc/nginx/snippets/
cp systemd/*.service /etc/systemd/system/
# 依赖
cd /opt/fisher-node && npm i --omit=dev
npm i -g bytenode
# 数据库
sqlite3 /opt/fisher-node/data/fisher.db < /opt/fisher-node/schema.sql 2>/dev/null || true
# 服务
systemctl daemon-reload
echo "完成。请先填 /opt/fisher-node/.env 再 systemctl enable --now fisher-node fisher-sms-shim fisher-v7cfg frps"
