# Portal LOT — następna sesja P3 (gałąź `claude/modest-engelbart-3e7137`)

## Stan (zmierzony 08.12)

- Czubek `1cb7bb3`, wypchnięty, brak z main 0. Łatki 08.12 wciągnięte (`d6c76c7`), `pnpm audit --prod` = 0.
- P3 za `?wyglad=v17p3`: `/panel`, `/panel/konto`, `/panel/profil` (odstępstwa przyjęte 03.12) + **`/panel/uslugi`, `/panel/oferty`** (08.12):
  sędzia `zgodnosc-makiety` 8 par zgodnych; typecheck web/api, lint zmienionych, test routingu `-g P3` zielone. Niewdrożone.
- API poszerzone bez migracji: `/me/offers` + `proposedDays`, `order.company.name`; `/me/inquiries` + `companyName`.

## Zadania w kolejności

1. Kolejne 2 ekrany P3: `/panel/zlecenia` (firma) + `/panel/zapisane`/`/panel/ulubione` (`moje.js` → `panelZlecenia`, `panelZapisane`).
   Wzorzec: `app/v17/panel/uslugi/page.tsx` + `components/v17/moje-uslugi.tsx`. Widoki do `audyt/harness/v17-p3-app-zrzuty.mjs` (i `PARY`),
   trasy do `V17_P3_ROUTES` + `e2e/v17-routing.spec.ts` razem ze stroną. Dane seedu: `apps/api/prisma/seed-v17-p3-makieta.ts`.
2. Dalej po 2 na sesję: punkty + zaproś, `/powiadomienia` + `/weryfikacja`.
3. Po komplecie: `bash infra/skrypty/bramka-pelna.sh` → `wdroz.sh` za opt-inem; dowód: `/panel` bez flagi bez `chunks/app/v17/panel`,
   z flagą z nim; scalić do `feat/v17-portal`.

## Czego nie robić

- Limit kontekstu 30 % (Maciej 01.12); `portal-zamkniecie-sesji` na koniec. Commit tylko po ścieżkach.
- Nie dopisuj P3 do list domyślnie włączonych. Nie zdejmuj starych widoków `/panel`.
- Nie usuwaj funkcji starego ekranu, których makieta nie rysuje (status usługi, wycofanie oferty) — dodaj jako `dodatek` w `Wiersz` i odstępstwo.
- Kwoty w Portalu są w ZŁOTYCH (`nf4` grupuje także 4 cyfry; `nf` nie) — nie dziel przez 100.
- Test routingu bez serwera: tylko `-g P3`. Scalając do `feat/v17-portal` zostaw brief Lidera (`git checkout HEAD -- docs/SESJA-NASTEPNA.md`).

## Czeka na właściciela

- Nic z P3: odstępstwa części 1–3 przyjęte (03.12 i 08.12 „Akceptuję odstępstwa”) — nie pytać ponownie. „Archiwizuj” usługi zostaje poza V17.

## Prompt startowy

Portal LOT, V17 P3 część 4, worktree `claude/modest-engelbart-3e7137`. Wykonaj punkt 1 z `docs/SESJA-NASTEPNA.md`
(/panel/zlecenia + /panel/zapisane, zgodność 4 pary na ekran). Limit kontekstu 30 %, na koniec portal-zamkniecie-sesji.
