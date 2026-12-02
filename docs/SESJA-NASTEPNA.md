# Portal LOT — następna sesja (jeden ekran)

## Stan (zmierzony 02.12 noc)

- Gałąź `claude/v17-p3-kod-849bb3` (od 7ca5cb5): flaga `v17p3` + `/panel` „Dziś”. typecheck web 0, lint zmienionych 0, test routingu „P3” zielony.
- NIE zrobione: zrzuty, `zgodnosc-makiety`, pełna bramka, wdrożenie. Prod bez zmian. Sesja stanęła na 47 % kontekstu.

## Zadania w kolejności

1. Zrzuty `/panel` zalogowany (`?wyglad=v17p3`; Lider, firma, nowy, moderator, admin, pusty) 390/1512/2560/3440, jasny i ciemny → `zgodnosc-makiety` 4 pary.
2. Ekrany `/panel/konto` i `/panel/profil`, potem uslugi, oferty, zlecenia, zapisane, ulubione, punkty, zapros, `/powiadomienia`, `/weryfikacja`
   (`moje.js`; klocki w `components/v17/moje.tsx`, style już w `styles/v17-moje.css`). Każdą trasę dopisz do `V17_P3_ROUTES` i testu dopiero ze stroną.
3. `bramka-pelna.sh` → `wdroz.sh` za opt-inem; dowód: `/panel` bez flagi bez `chunks/app/v17/panel`, z flagą z nim; stary `/panel` działa.

## Czego nie robić

- Limit kontekstu 30 %. Nie dopisuj P3 do list domyślnie włączonych. Odstępstwo 5 (usunięcie e-mailem) tylko, gdy API to wspiera.
- Nie zdejmuj starych widoków `/panel`. Commit tylko po ścieżkach.

## Czeka na właściciela

- Odstępstwa `/panel` w `docs/PROGRAM-V17-PORTAL.md` (sekcja „Kod P3”). Pozostałe punkty — brief Lidera na `feat/v17-portal`.

## Prompt startowy

Sesja v17-p3-kod-2 (repo /docker/portal-staging, własny worktree z gałęzi claude/v17-p3-kod-849bb3): wykonaj punkt 1 z `docs/SESJA-NASTEPNA.md`, potem 2 i 3. Limit kontekstu 30 %.
