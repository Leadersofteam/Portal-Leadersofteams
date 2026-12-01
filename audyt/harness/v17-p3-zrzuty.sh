#!/usr/bin/env bash
# Zrzuty makiety P3 „Moje”. Użycie: /root/scripts/vps-kolejka.sh zrzuty -- bash audyt/harness/v17-p3-zrzuty.sh [ekran…]
# Domyślny widok: 390 + 1512 (oba motywy) + 3440 i 2560 w jasnym; stany: 390 + 1512 (oba motywy).
set -euo pipefail
cd "$(dirname "$0")/../.."
M=docs/redesign-propozycje/v17/pro
declare -A STANY=(
  [panel]="firma nowy moderator admin niezweryfikowany pusty ladowanie blad"
  [panel-uslugi]="pusty brak-profilu ladowanie blad"
  [panel-oferty]="pusty wycofanie ladowanie blad"
  [panel-zlecenia]="firma pusty brak-firmy ladowanie blad"
  [panel-zapisane]="pusty ladowanie blad"
  [panel-ulubione]="pusty"
  [panel-punkty]="pusty ladowanie blad"
  [panel-konto]="firma usun usuwanie-blad dane-gotowe ladowanie blad"
  [panel-profil]="nowy bledy ladowanie blad"
  [panel-zapros]="wyslano bledy ladowanie blad"
  [powiadomienia]="pusty przeczytane ladowanie blad"
  [weryfikacja]="sprawdzam zly-token zly-token-gosc brak-tokenu blad"
  [firma-nowa]="bledy gosc"
)
for e in "${@:-panel panel-uslugi panel-oferty panel-zlecenia panel-zapisane panel-ulubione panel-punkty panel-konto panel-profil panel-zapros powiadomienia weryfikacja firma-nowa}"; do
  for n in $e; do
    node audyt/harness/v17-makiety-zrzuty.mjs "$M/$n.html" "p3-$n" --duzy --kontrolny
    # shellcheck disable=SC2086
    [ -z "${STANY[$n]}" ] || node audyt/harness/v17-makiety-zrzuty.mjs "$M/$n.html" "p3-$n" ${STANY[$n]}
  done
done
