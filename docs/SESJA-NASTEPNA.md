# Portal LOT — następna sesja (jeden ekran)

## Stan (zmierzony 03.12 ~00:05 UTC)

- Gałąź `claude/modest-engelbart-3e7137` (zawiera `claude/v17-p3-kod-849bb3`), wypchnięta, 0 długu wobec main, NIE scalona do `feat/v17-portal` (tam 1 commit, którego ta gałąź nie ma).
- P3 za `?wyglad=v17p3`: `/panel`, `/panel/konto`, `/panel/profil` — `zgodnosc-makiety` ZGODNY (po 4 pary). typecheck web, lint zmienionych, test routingu „P3” zielone.
- NIE zrobione: `bramka-pelna.sh`, wdrożenie. Prod bez zmian (healthz ok, worker żyje, `/` 200).

## Zadania w kolejności

1. Kolejne 2 ekrany P3: `/panel/uslugi` + `/panel/oferty` (`moje.js` → `panelUslugi`, `panelOferty`; ramę daje `EkranPanelu` — sprawdź, czy `strona()` ma `bok`).
   Widoki dopisz do `audyt/harness/v17-p3-app-zrzuty.mjs`, trasy do `V17_P3_ROUTES` + testu razem ze stroną.
2. Dalej po 2 na sesję: zlecenia + zapisane/ulubione, punkty + zaproś, `/powiadomienia` + `/weryfikacja`.
3. Po komplecie: `bash infra/skrypty/bramka-pelna.sh` → `wdroz.sh` za opt-inem; dowód: `/panel` bez flagi bez `chunks/app/v17/panel`, z flagą z nim; scalić do `feat/v17-portal`.

## Czego nie robić

- Limit kontekstu 30 % (Maciej 01.12); `portal-zamkniecie-sesji` na koniec. Ta sesja nie zmieściła w nim bramki.
- Nie dopisuj P3 do list domyślnie włączonych. Nie zdejmuj starych widoków `/panel`. Commit tylko po ścieżkach.
- `EkranPanelu` jest dziś szeroki (bez prawej kolumny); ekran z `bok` w makiecie dostaje `boczna` z `BokPanelu` jako opcję, nie dla wszystkich.
- Test routingu bez serwera: tylko `-g P3` (pozostałe testy pliku chcą stacku na :3000).
- Scalając do `feat/v17-portal` zostaw brief Lidera (`git checkout HEAD -- docs/SESJA-NASTEPNA.md`).

## Czeka na właściciela

- Odstępstwa kodu P3 — tabela „Kod P3” w `docs/PROGRAM-V17-PORTAL.md` (m.in. „USUWAM” zamiast e-maila, brak licznika przy „Powiadomienia”, ciemny przycisk `--primary-600`).

## Prompt startowy

Portal LOT, V17 P3 część 3, worktree od `claude/modest-engelbart-3e7137`. Wykonaj punkt 1 z `docs/SESJA-NASTEPNA.md` (/panel/uslugi + /panel/oferty, zgodność 4 pary). Limit kontekstu 30 %, na koniec portal-zamkniecie-sesji.
