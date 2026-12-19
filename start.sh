#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MONOPOLY_PORT="${MONOPOLY_PORT:-3001}"
WHO_IS_SPY_PORT="${WHO_IS_SPY_PORT:-3002}"

# Ensure node/npm available (including nvm)
if ! command -v node >/dev/null 2>&1; then
  export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
  if [ -s "$NVM_DIR/nvm.sh" ]; then
    # shellcheck disable=SC1090
    source "$NVM_DIR/nvm.sh"
  fi
fi

if ! command -v node >/dev/null 2>&1; then
  echo "Error: node not found in PATH." >&2
  exit 1
fi

# Ensure dependencies and build exist
if [ ! -d "$ROOT_DIR/monopoly-deal/node_modules" ]; then
  echo "[monopoly-deal] Installing dependencies..."
  (cd "$ROOT_DIR/monopoly-deal" && npm install)
fi

if [ ! -d "$ROOT_DIR/who-is-spy/node_modules" ]; then
  echo "[who-is-spy] Installing dependencies..."
  (cd "$ROOT_DIR/who-is-spy" && npm install)
fi

if [ ! -d "$ROOT_DIR/who-is-spy/dist" ] || [ "${BUILD:-0}" = "1" ]; then
  echo "[who-is-spy] Building frontend..."
  (cd "$ROOT_DIR/who-is-spy" && npm run build)
fi

# Prefer systemd user services if installed
if command -v systemctl >/dev/null 2>&1 \
  && [ -f "$HOME/.config/systemd/user/boardgame-monopoly-deal.service" ] \
  && [ -f "$HOME/.config/systemd/user/boardgame-who-is-spy.service" ]; then
  echo "Starting boardgame-hub services via systemd --user..."
  systemctl --user daemon-reload
  systemctl --user start boardgame-monopoly-deal.service boardgame-who-is-spy.service
  systemctl --user status --no-pager --lines=3 boardgame-monopoly-deal.service boardgame-who-is-spy.service || true
  exit 0
fi

# Fallback: background processes with PID files & logs
LOG_DIR="$ROOT_DIR/logs"
PID_DIR="$ROOT_DIR/.pids"
mkdir -p "$LOG_DIR" "$PID_DIR"

start_app() {
  local name="$1"
  local dir="$2"
  local port="$3"
  local pid_file="$PID_DIR/$name.pid"
  local log_file="$LOG_DIR/$name.log"

  if [ -f "$pid_file" ] && kill -0 "$(cat "$pid_file")" 2>/dev/null; then
    echo "[$name] Already running (PID $(cat "$pid_file")) on port $port"
    return
  fi

  echo "[$name] Starting on port $port..."
  (cd "$dir" && nohup env PORT="$port" node server.js >"$log_file" 2>&1 & echo $! >"$pid_file")
  sleep 0.5
  if kill -0 "$(cat "$pid_file")" 2>/dev/null; then
    echo "[$name] Running at http://localhost:$port (PID $(cat "$pid_file"), log: $log_file)"
  else
    echo "[$name] Failed to start. Check $log_file" >&2
    exit 1
  fi
}

start_app "monopoly-deal" "$ROOT_DIR/monopoly-deal" "$MONOPOLY_PORT"
start_app "who-is-spy" "$ROOT_DIR/who-is-spy" "$WHO_IS_SPY_PORT"
