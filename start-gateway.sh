#!/usr/bin/env bash
# Chạy cả 2 game sau 1 port: http://<host>:8555/spy/ và http://<host>:8555/monopoly/
#   ./start-gateway.sh          # khởi động (bỏ qua phần đang chạy)
#   ./start-gateway.sh stop     # dừng cả 3 tiến trình
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GATEWAY_PORT="${GATEWAY_PORT:-8555}"
MONOPOLY_PORT="${MONOPOLY_PORT:-3011}"
SPY_PORT="${SPY_PORT:-3012}"
LOG_DIR="$ROOT_DIR/logs"
PID_DIR="$ROOT_DIR/.pids"
mkdir -p "$LOG_DIR" "$PID_DIR"

if ! command -v node >/dev/null 2>&1; then
  for d in "$HOME/.local/node-v20.18.1-linux-x64/bin"; do [ -x "$d/node" ] && export PATH="$d:$PATH"; done
fi
command -v node >/dev/null 2>&1 || { echo "Error: node not found in PATH." >&2; exit 1; }

NAMES=(gw-monopoly gw-spy gw-gateway)

if [ "${1:-}" = "stop" ]; then
  for n in "${NAMES[@]}"; do
    f="$PID_DIR/$n.pid"
    if [ -f "$f" ] && kill -0 "$(cat "$f")" 2>/dev/null; then
      pkill -P "$(cat "$f")" 2>/dev/null || true
      kill "$(cat "$f")" 2>/dev/null && echo "[$n] stopped"
    fi
    rm -f "$f"
  done
  exit 0
fi

if [ ! -d "$ROOT_DIR/who-is-spy/dist" ] || [ "${BUILD:-0}" = "1" ]; then
  echo "[who-is-spy] Building frontend..."
  (cd "$ROOT_DIR/who-is-spy" && npm run build)
fi

start() {
  local name="$1" dir="$2" port="$3" script="$4"
  local pid_file="$PID_DIR/$name.pid"
  if [ -f "$pid_file" ] && kill -0 "$(cat "$pid_file")" 2>/dev/null; then
    echo "[$name] already running (PID $(cat "$pid_file"))"; return
  fi
  (
    cd "$dir"
    export PORT="$port" GATEWAY_PORT MONOPOLY_PORT SPY_PORT
    exec nohup node "$script" >"$LOG_DIR/$name.log" 2>&1
  ) &
  echo $! >"$pid_file"
  sleep 0.7
  kill -0 "$(cat "$pid_file")" 2>/dev/null || { echo "[$name] failed, see $LOG_DIR/$name.log" >&2; exit 1; }
  echo "[$name] running (PID $(cat "$pid_file"))"
}

start gw-monopoly "$ROOT_DIR/monopoly-deal" "$MONOPOLY_PORT" server.js
start gw-spy "$ROOT_DIR/who-is-spy" "$SPY_PORT" server.js
start gw-gateway "$ROOT_DIR" "$GATEWAY_PORT" gateway.js

echo "Mở: http://<host>:$GATEWAY_PORT/spy/  và  http://<host>:$GATEWAY_PORT/monopoly/"
