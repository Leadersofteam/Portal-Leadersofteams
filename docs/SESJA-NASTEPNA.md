# Portal LOT — następna sesja P3 (gałąź `claude/modest-engelbart-3e7137`)

## Stan (zmierzony 23.12)

- P3 za `?wyglad=v17p3`: 8 z 12 ekranów. `/panel`, konto, profil, usługi, oferty (odstępstwa przyjęte 03.12 i 08.12) oraz
  **zlecenia, zapisane, ulubione (23.12)** — sędzia 12 par + 4 stany zgodne poza 9 odstępstwami, „Usuń” sprawdzone zrzutem. Niewdrożone.
- Bez zmian w API i bazie. Odstępstwa części 4 czekają (`docs/PROGRAM-V17-PORTAL.md`, sekcja „Część 4”).
- Maciej 23.12: „Tak, kontynuuj P3” — Portal odmrożony dla P3.

## Zadania w kolejności

1. Kolejne 2 ekrany P3: `/panel/punkty` + `/panel/zapros` (`moje.js` → `panelPunkty`, `panelZapros`). Wzorzec: `app/v17/panel/zlecenia/page.tsx`.
   Trasy do `V17_P3_ROUTES` + `e2e/v17-routing.spec.ts` + widoki i `PARY` w `audyt/harness/v17-p3-app-zrzuty.mjs` razem ze stroną.
   Zaproś: 0 pkt i bez zapisu w bazie (ADR-004) — skill `portal-anty-mlm`.
2. Potem `/powiadomienia` + `/weryfikacja`.
3. Po komplecie: `bash infra/skrypty/bramka-pelna.sh` → `wdroz.sh` za opt-inem (dowód: `/panel` bez flagi bez `chunks/app/v17/panel`,
   z flagą z nim) → scalić do `feat/v17-portal`.
4. Drobne: stany ładowania/błędu nowych ekranów bez zrzutów; na 390 pasek zakładek panelu przewija się o ok. 7 px inaczej niż makieta.

## Czego nie robić

- Odmrożenie dotyczy P3. P4 i nowe funkcje nadal czekają (cel Q1 = LOT App ma pierwszeństwo do slotu budowy).
- Limit kontekstu 70 % (od 19.12); `portal-zamkniecie-sesji` na koniec. Commit tylko po ścieżkach.
- Nie dopisuj P3 do list domyślnie włączonych. Nie zdejmuj starych widoków `/panel`.
- Nie usuwaj funkcji starego ekranu, których makieta nie rysuje — dodaj jako `dodatek` w `Wiersz` i odstępstwo.
- Kwoty w Portalu są w ZŁOTYCH (`nf4`) — nie dziel przez 100.
- Świeży worktree: `pnpm install --offline --frozen-lockfile`, potem `pnpm -C apps/api exec prisma generate` (inaczej seed harnessu pada).
- Scalając do `feat/v17-portal` zostaw brief Lidera (`git checkout HEAD -- docs/SESJA-NASTEPNA.md`).

## Czeka na właściciela

- 9 odstępstw P3 części 4 (tabela w `docs/PROGRAM-V17-PORTAL.md`) — „Akceptuję odstępstwa” albo uwagi. Zrzuty: `audyt/zrzuty/p3-app/`.
- Czy pytania mają dać się zapisywać na półkę (makieta tak rysowała)? To nowa funkcja, nie poprawka wyglądu.

## Prompt startowy

Portal LOT, V17 P3 część 5, worktree `claude/modest-engelbart-3e7137`. Wykonaj punkt 1 z `docs/SESJA-NASTEPNA.md`
(/panel/punkty + /panel/zapros, zgodność 4 pary na ekran). Limit kontekstu 70 %, na koniec portal-zamkniecie-sesji.
