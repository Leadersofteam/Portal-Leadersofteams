#!/usr/bin/env bash
# Zrzuty makiety P4 „Szukaj, katalog i moderacja”. Użycie: /root/scripts/vps-kolejka.sh zrzuty -- bash audyt/harness/v17-p4-zrzuty.sh [ekran…]
# Domyślny widok: 390 + 1512 (oba motywy) + 3440 i 2560 w jasnym; stany: 390 + 1512 (oba motywy).
set -euo pipefail
cd "$(dirname "$0")/../.."
M=docs/redesign-propozycje/v17/pro
declare -A STANY=(
  [szukaj]="zalogowany liderzy zlecenia wpisy pytania krotka brak ladowanie blad"
  [liderzy]="zalogowany filtr rzadki brak ladowanie blad"
  [moderacja]="pusta zapisuje blad-akcji ladowanie blad brak-uprawnien gosc"
  [analityka]="pusta ladowanie blad brak-uprawnien gosc"
  [uzytkownicy]="potwierdz zapisuje blad-zmiany brak ladowanie blad brak-uprawnien gosc"
)
for e in "${@:-szukaj liderzy moderacja analityka uzytkownicy}"; do
  for n in $e; do
    node audyt/harness/v17-makiety-zrzuty.mjs "$M/$n.html" "p4-$n" --duzy --kontrolny
    # shellcheck disable=SC2086
    [ -z "${STANY[$n]}" ] || node audyt/harness/v17-makiety-zrzuty.mjs "$M/$n.html" "p4-$n" ${STANY[$n]}
  done
done
