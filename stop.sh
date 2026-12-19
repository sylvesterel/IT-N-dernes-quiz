#!/usr/bin/env bash
# Stopper alt og fjerner planlagt nedlukning.
set -uo pipefail
cd "$(dirname "$0")"
COMPOSE_PROFILES=quick,named docker compose down
if command -v systemctl >/dev/null 2>&1; then
  systemctl --user stop julequiz-stop.timer julequiz-stop.service >/dev/null 2>&1 || true
fi
if command -v atq >/dev/null 2>&1; then
  for j in $(atq -q j 2>/dev/null | awk '{print $1}'); do atrm "$j" 2>/dev/null || true; done
fi
echo "Stoppet. (data/state.json er bevaret — slet den for at starte et helt nyt spil)"
