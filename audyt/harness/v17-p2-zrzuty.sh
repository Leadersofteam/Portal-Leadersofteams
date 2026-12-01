#!/usr/bin/env bash
# Zrzuty makiety P2 „Społeczność”. Użycie: /root/scripts/vps-kolejka.sh zrzuty -- bash audyt/harness/v17-p2-zrzuty.sh [ekran…]
# Domyślny widok: 390 + 1512 (oba motywy) + 3440 i 2560 w jasnym; stany: 390 + 1512 (oba motywy).
set -euo pipefail
cd "$(dirname "$0")/../.."
M=docs/redesign-propozycje/v17/pro
declare -A STANY=(
  [pytania]="zalogowany czekaja rozwiazane rozwiazane-pusty pusty ladowanie blad"
  [watek]="zalogowany doceniono wlasna-odpowiedz autor autor-uznal blad-uznania nie-czlonek zamkniete blad-odpowiedzi pusty blad"
  [wpis]="zalogowany wlasny wlasny-edycja wlasny-usun blad-komentarza grupowy grupowy-wlasny grupowy-nieczlonek moderator pusty blad"
  [grupy]="zalogowany pusty ladowanie blad"
  [grupa]="zalogowany pisze blad-publikacji moderator moderator-wypros oczekuje wyproszony blad-dolaczenia pytania pytania-czlonek pytania-nieczlonek pytania-pusty zadaj pusty pusty-czlonek blad"
  [grupa-nowa]="bledy blad za-nisko gosc"
  [temat]="zalogowany pusty blad"
  [strumien-p2]=""
)
for e in "${@:-pytania watek wpis grupy grupa grupa-nowa temat strumien-p2}"; do
  for n in $e; do
    node audyt/harness/v17-makiety-zrzuty.mjs "$M/$n.html" "p2-$n" --duzy --kontrolny
    # shellcheck disable=SC2086
    [ -z "${STANY[$n]}" ] || node audyt/harness/v17-makiety-zrzuty.mjs "$M/$n.html" "p2-$n" ${STANY[$n]}
  done
done
