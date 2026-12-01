#!/usr/bin/env bash
# Wdrożenie produkcji Portalu (01.12.2026): tag powrotny PRZED budową, budowa pod kolejką, start, kontrola.
#   bash infra/skrypty/wdroz.sh web        tylko web
#   bash infra/skrypty/wdroz.sh web api    web i api (+ worker), bez migracji
# Migracje: skill portal-migracja + portal-wdrozenie (backup, `run --rm migrate`) — ten skrypt ich NIE robi.
# UWAGA: `po-budowie` zostawia JEDEN obraz powrotny na aplikację — po dwóch wdrożeniach jednego dnia starszy tag znika
# (28.11 handoff obiecywał `przed-v17p6-2811`, którego już nie było). Zapisz w HANDOFF tag, który ten skrypt wypisze.
set -euo pipefail
[ $# -ge 1 ] || { echo 'użycie: wdroz.sh web [api]'; exit 2; }
cd "$(dirname "$0")/.."
TAG="przed-$(date -u +%m%d-%H%M)"
for u in "$@"; do docker tag "portal-$u:local" "portal-$u:$TAG"; done
echo "powrót: portal-{$(IFS=,; echo "$*")}:$TAG"
[ -n "$(git -C .. status --porcelain -- apps packages)" ] && { echo 'BŁĄD: niezacommitowany kod w apps/packages'; exit 3; }
C="docker compose -p portal-prod --env-file .env.prod -f docker-compose.yml -f prod.override.yml"
# Ponowienie: `next build` pobiera czcionki z Google — 27.11 jednorazowy błąd next/font zniknął przy drugiej próbie.
for proba in 1 2; do
  VPS_KOLEJKA_WAZNE=1 VPS_KOLEJKA_MAX_CZEKANIA=10800 /root/scripts/vps-kolejka.sh budowa -- $C build "$@" && break
  [ $proba = 2 ] && { echo 'BŁĄD: budowa nie przeszła 2×'; exit 4; }
done
uslugi="$*"; [[ " $* " == *" api "* ]] && uslugi="$uslugi worker"
$C up -d --wait $uslugi
curl -fsS https://api.leadersofteams.pl/healthz; echo
echo "git: $(git -C .. log --oneline -1)"
sleep 20
echo "web błędy: $($C logs web --since 2m 2>&1 | grep -ciE '⨯|EACCES|error')  api level50: $($C logs api --since 2m 2>&1 | grep -c '"level":50')"
