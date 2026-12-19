#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if command -v systemctl >/dev/null 2>&1 \
  && [ -f "$HOME/.config/systemd/user/boardgame-monopoly-deal.service" ] \
  && [ -f "$HOME/.config/systemd/user/boardgame-who-is-spy.service" ]; then
  echo "Stopping boardgame-hub services via systemd --user..."
  systemctl --user stop boardgame-monopoly-deal.service boardgame-who-is-spy.service
  exit 0
fi

PID_DIR="$ROOT_DIR/.pids"
for name in monopoly-deal who-is-spy; do
  pid_file="$PID_DIR/$name.pid"
  if [ -f "$pid_file" ]; then
    pid="$(cat "$pid_file")"
    if kill -0 "$pid" 2>/dev/null; then
      kill "$pid"
      echo "[$name] Stopped (PID $pid)"
    else
      echo "[$name] Not running (stale PID $pid)"
    fi
    rm -f "$pid_file"
  else
    echo "[$name] No PID file found"
  fi
done
