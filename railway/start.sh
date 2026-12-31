#!/bin/sh
# Railway launcher for Trilium. prepare.mjs returns once the instance has a password; if something
# is wrong it keeps running and shows the reason as a page instead.
set -e
data=${TRILIUM_DATA_DIR:-/home/node/trilium-data}
mkdir -p "$data"
# Railway mounts the volume as root, and Trilium runs as the image's "node" user.
chown -R node:node "$data"
su -c "exec node --disable-warning=ExperimentalWarning /opt/railway/prepare.mjs" node

unset TRILIUM_PASSWORD
export HOME=/home/node
export TRILIUM_PORT="${PORT:-8080}"
export TRILIUM_NETWORK_HOST=0.0.0.0
# Railway's edge overwrites X-Forwarded-For, so its first address is the visitor's. Trilium takes
# subnets here, not "true"; these four are every address. Sign-in limits count per visitor with it.
export TRILIUM_NETWORK_TRUSTEDREVERSEPROXY="${TRILIUM_NETWORK_TRUSTEDREVERSEPROXY:-0.0.0.0/1,128.0.0.0/1,::/1,8000::/1}"

# Collect garbage before the container's limit is near, instead of at Node's own default.
limit=$(cat /sys/fs/cgroup/memory.max 2>/dev/null || echo max)
case $limit in
  *[!0-9]*|'') heap=2048 ;;
  *) heap=$((limit / 1048576 * 55 / 100)); [ "$heap" -gt 2048 ] && heap=2048; [ "$heap" -lt 200 ] && heap=200 ;;
esac
cd /usr/src/app
exec su -c "exec node --max-old-space-size=$heap ./main.mjs" node
