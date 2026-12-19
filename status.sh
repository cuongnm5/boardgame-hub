#!/usr/bin/env bash
set -euo pipefail

if command -v systemctl >/dev/null 2>&1 \
  && [ -f "$HOME/.config/systemd/user/boardgame-monopoly-deal.service" ] \
  && [ -f "$HOME/.config/systemd/user/boardgame-who-is-spy.service" ]; then
  systemctl --user status --no-pager --lines=5 boardgame-monopoly-deal.service boardgame-who-is-spy.service || true
fi

echo ""
for entry in "monopoly-deal:3001" "who-is-spy:3002"; do
  name="${entry%%:*}"
  port="${entry##*:}"
  code="$(curl -s -o /dev/null -w "%{http_code}" "http://localhost:$port" || echo "ERR")"
  echo "[$name] http://localhost:$port -> HTTP $code"
done
