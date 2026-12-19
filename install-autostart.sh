#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SYSTEMD_USER_DIR="$HOME/.config/systemd/user"
NODE_BIN="$(command -v node || true)"

if [ -z "$NODE_BIN" ]; then
  export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
  if [ -s "$NVM_DIR/nvm.sh" ]; then
    # shellcheck disable=SC1090
    source "$NVM_DIR/nvm.sh"
  fi
  NODE_BIN="$(command -v node || true)"
fi

if [ -z "$NODE_BIN" ]; then
  echo "Error: node binary not found." >&2
  exit 1
fi

MONOPOLY_PORT="${MONOPOLY_PORT:-3001}"
WHO_IS_SPY_PORT="${WHO_IS_SPY_PORT:-3002}"

if [ ! -d "$ROOT_DIR/who-is-spy/dist" ]; then
  echo "[who-is-spy] Building frontend..."
  (cd "$ROOT_DIR/who-is-spy" && npm run build)
fi

mkdir -p "$SYSTEMD_USER_DIR"

cat >"$SYSTEMD_USER_DIR/boardgame-monopoly-deal.service" <<EOF
[Unit]
Description=Boardgame Hub - Monopoly Deal (port ${MONOPOLY_PORT})
After=network.target

[Service]
Type=simple
WorkingDirectory=${ROOT_DIR}/monopoly-deal
Environment=PORT=${MONOPOLY_PORT}
Environment=NODE_ENV=production
ExecStart=${NODE_BIN} ${ROOT_DIR}/monopoly-deal/server.js
Restart=always
RestartSec=3

[Install]
WantedBy=default.target
EOF

cat >"$SYSTEMD_USER_DIR/boardgame-who-is-spy.service" <<EOF
[Unit]
Description=Boardgame Hub - Who Is Spy (port ${WHO_IS_SPY_PORT})
After=network.target

[Service]
Type=simple
WorkingDirectory=${ROOT_DIR}/who-is-spy
Environment=PORT=${WHO_IS_SPY_PORT}
Environment=NODE_ENV=production
ExecStart=${NODE_BIN} ${ROOT_DIR}/who-is-spy/server.js
Restart=always
RestartSec=3

[Install]
WantedBy=default.target
EOF

systemctl --user daemon-reload
systemctl --user enable --now boardgame-monopoly-deal.service boardgame-who-is-spy.service

echo ""
echo "Installed and enabled auto-start services:"
systemctl --user is-enabled boardgame-monopoly-deal.service boardgame-who-is-spy.service
echo ""
echo "Note: To start automatically on server boot even before SSH login, run:"
echo "  sudo loginctl enable-linger $USER"
