#!/usr/bin/env bash
# Privat join-link til lobbyen, med QR-kode i terminalen. Kræver at quizzen kører (./start.sh).
#   ./link.sh          vis link + QR
#   ./link.sh new      nyt link: gamle links/QR-koder virker ikke længere, men dem der er med beholder pladsen
#   ./link.sh lock     lås lobbyen (ingen nye spillere)
#   ./link.sh unlock   åbn lobbyen igen
set -uo pipefail
HOST_URL="${HOST_URL:-http://localhost:3001}"
req() { curl -sS --fail-with-body "$@" || { [ $? = 7 ] && echo "Quizzen svarer ikke på $HOST_URL. Start den med ./start.sh" >&2; exit 1; }; }
case "${1:-}" in
  "") req "$HOST_URL/link" ;;
  new|lock|unlock) req -X POST "$HOST_URL/link/$1" ;;
  *) sed -n '3,6p' "$0" | sed 's/^# //'; exit 1 ;;
esac
