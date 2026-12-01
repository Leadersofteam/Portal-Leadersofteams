#!/usr/bin/env bash
# Zrzuty ekranów P2 z lokalnego stacku z danymi makiety. WŁASNE kontenery MySQL/Redis i porty (3110/3111), więc nie rusza
# bazy dev ani bramki innej sesji. Klasa kolejki `zrzuty`. Użycie: bash audyt/harness/v17-p2-app-zrzuty.sh [widok…]
# Wynik: audyt/zrzuty/p2-app/*.png (katalog poza gitem) + raport (rozlanie, cele < 44 px, błędy JS, 404).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
if [ -z "${VPS_KOLEJKA_KLASA:-}" ]; then
  VPS_KOLEJKA_MAX_CZEKANIA="${VPS_KOLEJKA_MAX_CZEKANIA:-10800}" exec /root/scripts/vps-kolejka.sh zrzuty -- bash "$0" "$@"
fi
cd "$ROOT"
MY=portal-p2shot-mysql RD=portal-p2shot-redis
export DATABASE_URL=mysql://root:root@127.0.0.1:3317/portal REDIS_URL=redis://127.0.0.1:6390
export RATE_LIMIT_MAX=100000 PORT=3111 HOST=127.0.0.1 API_INTERNAL_URL=http://127.0.0.1:3111 APP_BASE_URL=http://localhost:3110
for port in 3110 3111 3317 6390; do
  if ss -ltn "sport = :$port" | grep -q LISTEN; then echo "port $port zajęty (sierota?)"; exit 9; fi
done
LOG="$(mktemp -d)"
pids=()
sprzataj() {
  for p in "${pids[@]:-}"; do kill -- "-$p" 2>/dev/null || true; done
  docker rm -fv "$MY" "$RD" >/dev/null 2>&1 || true
}
trap sprzataj EXIT
docker run -d --name "$MY" -p 127.0.0.1:3317:3306 -e MYSQL_ROOT_PASSWORD=root -e MYSQL_DATABASE=portal mysql:8.4 \
  --performance-schema=OFF --innodb-buffer-pool-size=64M >/dev/null
docker run -d --name "$RD" -p 127.0.0.1:6390:6379 redis:7-alpine >/dev/null
for i in $(seq 1 120); do
  docker exec "$MY" mysql -h127.0.0.1 -uroot -proot -e 'select 1' portal >/dev/null 2>&1 && break
  sleep 2; [ "$i" = 120 ] && { echo 'mysql nie wstał'; exit 1; }
done
( cd apps/api && pnpm exec prisma db push --skip-generate && pnpm exec prisma db seed && \
  pnpm exec tsx prisma/seed-v17-p2-makieta.ts ) > "$LOG/seed.log" 2>&1 || { tail -20 "$LOG/seed.log"; exit 1; }
grep '^P2IDS ' "$LOG/seed.log" | cut -c7- > "$LOG/ids.json"
NODE_ENV=production pnpm -C apps/web exec next build > "$LOG/build.log" 2>&1 || { tail -30 "$LOG/build.log"; exit 1; }
setsid env NODE_ENV=development pnpm -C apps/api exec tsx src/main.ts > "$LOG/api.log" 2>&1 & pids+=($!)
setsid env NODE_ENV=production pnpm -C apps/web exec next start -p 3110 -H 127.0.0.1 > "$LOG/web.log" 2>&1 & pids+=($!)
for i in $(seq 1 90); do
  curl -sf http://127.0.0.1:3110/healthz >/dev/null 2>&1 && curl -sf http://127.0.0.1:3111/api/v1/industries >/dev/null 2>&1 && break
  sleep 1; [ "$i" = 90 ] && { tail -20 "$LOG/web.log" "$LOG/api.log"; exit 1; }
done
node audyt/harness/v17-p2-app-zrzuty.mjs "$LOG/ids.json" "$ROOT/audyt/zrzuty/p2-app" "$@"
echo "logi: $LOG"
