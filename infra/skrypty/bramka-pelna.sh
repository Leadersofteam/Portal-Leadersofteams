#!/usr/bin/env bash
# Pełna bramka Portalu jednym poleceniem (01.12.2026). Cały cykl na WSPÓLNEJ bazie dev idzie pod jedną blokadą
# `budowa` kolejki VPS — 27.11 sesje równoległe przerywały sobie testy, gdy jedna puszczała vitest/e2e pod
# „lekkie”/„zrzuty”, a druga robiła `down -v`. Skrypt leży w repo, nie w scratchpadzie (01.12 scratchpad zniknął
# w trakcie sesji i przebieg „przeszedł” bez uruchomienia czegokolwiek).
#   bash infra/skrypty/bramka-pelna.sh            pełny cykl pod kolejką
#   bash infra/skrypty/bramka-pelna.sh --sucho    wypisz kroki, nic nie uruchamiaj
#   bash infra/skrypty/bramka-pelna.sh -- e2e/x.spec.ts   e2e zawężone do plików
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
KROKI='format+lint+typy → baza dev → migracje → vitest API (z bazą) → build → infra/e2e.sh → seed → docker stop bazy'
if [ "${1:-}" = --sucho ]; then echo "bramka-pelna: $KROKI (pod vps-kolejka.sh budowa, czekanie do 3 h)"; exit 0; fi
[ "${1:-}" = -- ] && shift
if [ -z "${VPS_KOLEJKA_KLASA:-}" ]; then
  VPS_KOLEJKA_MAX_CZEKANIA="${VPS_KOLEJKA_MAX_CZEKANIA:-10800}" exec /root/scripts/vps-kolejka.sh budowa -- bash "$0" -- "$@"
fi
cd "$ROOT"
DB='mysql://portal:portal@127.0.0.1:3306/portal'
LOG="$(mktemp -d)/bramka"
api='—'; e2e='—'; rc=0
krok() { echo "== $1"; }
krok 'format, lint, typy'; pnpm format >/dev/null && pnpm lint && pnpm typecheck || { echo 'WYNIK: lint/typy CZERWONE'; exit 1; }
krok 'baza dev + vitest API'
docker compose -f infra/docker-compose.dev.yml -p portal-dev up -d --wait >/dev/null
( cd apps/api && DATABASE_URL=$DB pnpm exec prisma migrate deploy >/dev/null && \
  DATABASE_URL=$DB REDIS_URL='redis://127.0.0.1:6379' pnpm exec vitest run ) > "$LOG.api" 2>&1 || rc=1
api=$(grep -oE 'Tests +[0-9]+ (passed|failed)[^)]*' "$LOG.api" | tail -1)
krok 'build'; pnpm build > "$LOG.build" 2>&1 || { tail -20 "$LOG.build"; echo 'WYNIK: build CZERWONY'; exit 1; }
if ss -ltn | grep -qE ':(3000|3001)\b'; then echo 'WYNIK: port 3000/3001 zajęty (sierota) — e2e nie ruszyło'; exit 9; fi
krok 'e2e'; bash infra/e2e.sh "$@" > "$LOG.e2e" 2>&1 || rc=1
grep -E '✘|^  +[0-9]+ (passed|failed|flaky)' "$LOG.e2e" | sort -u
e2e=$(grep -E '^  +[0-9]+ (passed|failed)' "$LOG.e2e" | tr -s ' ' | tr '\n' ' ')
krok 'odtworzenie bazy dev'
docker compose -f infra/docker-compose.dev.yml -p portal-dev up -d --wait >/dev/null
( cd apps/api && DATABASE_URL=$DB pnpm exec prisma migrate deploy && DATABASE_URL=$DB pnpm exec prisma db seed ) >/dev/null 2>&1
docker stop portal-dev-mysql-1 >/dev/null
echo "WYNIK: API ${api:-?} · e2e ${e2e:-?} · logi $LOG.*"
exit $rc
