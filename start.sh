#!/usr/bin/env bash
# Starter quiz + cloudflared, viser tunnel-adressen og planlægger nedlukning ved EXPIRES_AT.
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"

red()    { printf '\033[1;31m%s\033[0m\n' "$*"; }
green()  { printf '\033[1;32m%s\033[0m\n' "$*"; }
yellow() { printf '\033[1;33m%s\033[0m\n' "$*"; }

if [ ! -f .env ]; then
  cp .env.example .env
  red "Der var ingen .env — jeg har lavet en fra .env.example."
  red "Ret EXPIRES_AT (og evt. PUBLIC_URL) i $DIR/.env og kør ./start.sh igen."
  exit 1
fi
set -a; . ./.env; set +a

if [ -z "${EXPIRES_AT:-}" ]; then
  red "Sæt EXPIRES_AT i $DIR/.env (hvornår festen slutter, fx 2026-12-20T06:00:00+01:00) og kør ./start.sh igen."
  exit 1
fi
if date -d now >/dev/null 2>&1; then # GNU date (Linux); macOS springer tjekket over
  exp="$(date -d "$EXPIRES_AT" +%s 2>/dev/null)" || { red "EXPIRES_AT kan ikke læses: $EXPIRES_AT (brug fx 2026-12-20T06:00:00+01:00)"; exit 1; }
  [ "$exp" -gt "$(date +%s)" ] || { red "EXPIRES_AT ($EXPIRES_AT) er allerede passeret, så appen ville kun vise 'Festen er slut'. Ret den i .env."; exit 1; }
fi

mkdir -p data
export QUIZ_UID QUIZ_GID
QUIZ_UID="$(id -u)"
QUIZ_GID="$(id -g)"
# Kørt med sudo? Så må containeren ikke arve root.
if [ "$QUIZ_UID" = 0 ]; then QUIZ_UID=1000; QUIZ_GID=1000; chown 1000:1000 data; fi

# Navngivet tunnel (eget domæne) hvis TUNNEL_TOKEN er sat, ellers Quick Tunnel.
if [ -n "${TUNNEL_TOKEN:-}" ]; then
  [ -n "${PUBLIC_URL:-}" ] || { red "TUNNEL_TOKEN er sat, men PUBLIC_URL mangler i .env (fx https://quiz.ditdomæne.dk)."; exit 1; }
  export COMPOSE_PROFILES=named
else
  export COMPOSE_PROFILES=quick
fi
docker compose up -d --build --remove-orphans

URL="${PUBLIC_URL:-}"
if [ -z "$URL" ]; then
  echo "Venter på cloudflared-adressen…"
  for _ in $(seq 60); do
    URL="$(docker compose logs cloudflared 2>/dev/null | grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' | grep -v '//api\.' | tail -n1 || true)"
    [ -n "$URL" ] && break
    sleep 1
  done
fi

# Tjek at adressen faktisk svarer udefra (Quick Tunnels kan registrere sig uden at få DNS).
REACHABLE=no
if [ -n "$URL" ]; then
  echo "Tjekker at $URL svarer udefra (op til 2 min)…"
  for _ in $(seq 24); do
    code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$URL/" || true)"
    if [ "$code" = 403 ] || [ "$code" = 200 ]; then REACHABLE=yes; break; fi
    sleep 5
  done
fi

echo
if [ -n "$URL" ] && [ "$REACHABLE" = no ]; then
  red "##################################################################"
  red "  $URL svarer IKKE udefra."
  red "  Cloudflare har haft problemer med at oprette DNS for nye Quick"
  red "  Tunnels. Prøv: docker compose restart cloudflared  (giver ny"
  red "  adresse), eller brug en navngiven tunnel på eget domæne"
  red "  (TUNNEL_TOKEN + PUBLIC_URL i .env, se README)."
  red "##################################################################"
fi
if [ -n "$URL" ]; then
  # Quizzen opdager tunnel-adressen selv (hvert 5. s), så giv den lidt tid.
  LINK=""
  for _ in $(seq 20); do LINK="$(curl -s --fail --max-time 3 http://localhost:3001/link)" && break; sleep 1; done
  green "=================================================================="
  green "  Privat join-link (lobbyen). Del det kun med klassen:"
  green "=================================================================="
  if [ -n "$LINK" ]; then echo "$LINK"; else yellow "  $URL  (kunne ikke hente join-token endnu, prøv ./link.sh)"; fi
  echo "  ./link.sh        vis link + QR igen"
  echo "  ./link.sh new    nyt link (det gamle holder op med at virke)"
  echo "  ./link.sh lock   lås lobbyen   |   ./link.sh unlock   åbn den"
else
  red "Fandt ingen trycloudflare-adresse efter 60 s. Se: docker compose logs cloudflared"
fi
echo
if [ -n "${HOST_HOSTNAME:-}" ]; then
  echo "Storskærm (bag Cloudflare Access): https://$HOST_HOSTNAME"
else
  echo "Storskærm fra din laptop:"
  echo "  ssh -L 3001:localhost:3001 $(id -un)@<vm-adresse>"
  echo "  og åbn http://localhost:3001"
fi
echo

schedule_stop() {
  if [ "$(uname -s)" = Linux ] && command -v systemd-run >/dev/null 2>&1; then
    local when
    when="$(date -d "$EXPIRES_AT" '+%F %T')"
    systemctl --user stop julequiz-stop.timer julequiz-stop.service >/dev/null 2>&1 || true
    systemctl --user reset-failed julequiz-stop.timer julequiz-stop.service >/dev/null 2>&1 || true
    if systemd-run --user --unit=julequiz-stop --on-calendar="$when" /bin/sh -c "cd '$DIR' && COMPOSE_PROFILES=quick,named docker compose down"; then
      green "Nedlukning planlagt: $when (systemd-run --user, unit julequiz-stop)"
      if [ "$(loginctl show-user "$USER" -p Linger --value 2>/dev/null || echo no)" != yes ]; then
        yellow "ADVARSEL: linger er slået fra — timeren dør, når du logger ud. Kør: sudo loginctl enable-linger $USER  og så ./start.sh igen."
      fi
      return
    fi
  fi
  if command -v at >/dev/null 2>&1 && pgrep -x atd >/dev/null 2>&1; then
    local t
    if t="$(date -d "$EXPIRES_AT" '+%Y%m%d%H%M' 2>/dev/null)"; then
      for j in $(atq -q j 2>/dev/null | awk '{print $1}'); do atrm "$j" || true; done
      echo "cd '$DIR' && COMPOSE_PROFILES=quick,named docker compose down" | at -q j -t "$t" && { green "Nedlukning planlagt med at: $EXPIRES_AT"; return; }
    fi
  fi
  red "##################################################################"
  red "#  FEJL: Kunne ikke planlægge automatisk 'docker compose down'.   #"
  red "#  Hverken systemd-run eller at (med kørende atd) er tilgængelig.#"
  red "#  Appen viser stadig 'Festen er slut' efter EXPIRES_AT,          #"
  red "#  men husk selv at køre ./stop.sh bagefter.                      #"
  red "##################################################################"
}
schedule_stop
