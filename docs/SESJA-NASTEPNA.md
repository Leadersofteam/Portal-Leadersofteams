# Portal LOT — następna sesja P3 (gałąź `claude/modest-engelbart-3e7137`)

## Stan (zmierzony 23.12 wieczór)

- P3 za `?wyglad=v17p3`: 10 z 12 ekranów. Doszły **punkty i zaproś** — sędzia 8 par, zgodne poza 6 odstępstwami (czekają). Niewdrożone.
- Bez zmian w API i bazie. Odstępstwa części 1–4 przyjęte — nie pytać ponownie.
- Lint, typecheck i 14 testów czystej logiki tras zielone; pełna bramka (testy, e2e) dla części 4–5 jeszcze NIE puszczona.

## Zadania w kolejności

1. Ostatnie 2 ekrany P3: `/powiadomienia` + `/weryfikacja` (`moje.js` → `powiadomienia`, `weryfikacja`). Wzorzec: `app/v17/panel/punkty/page.tsx`.
   Trasy do `V17_P3_ROUTES` + `e2e/v17-routing.spec.ts` + widoki i `PARY` w `audyt/harness/v17-p3-app-zrzuty.mjs` razem ze stroną.
2. „Pokaż więcej” na `/feed`, w społeczności i na profilu gubi kliknięcia na PRODZIE (2 z 12) — MINY „Miękka nawigacja”. Znajdź przyczynę,
   zanim zmienisz wzorzec; dowód = seria co najmniej 30 kliknięć przed i po.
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

- 6 odstępstw części 5 (punkty, zaproś) — tabela w `docs/PROGRAM-V17-PORTAL.md`, „Część 5”.
- Czy pytania mają dać się zapisywać na półkę (makieta tak rysowała)? To nowa funkcja, nie poprawka wyglądu.

## Prompt startowy

Portal LOT, V17 P3 część 6, worktree `claude/modest-engelbart-3e7137`. Wykonaj punkt 1 z `docs/SESJA-NASTEPNA.md`
(/powiadomienia + /weryfikacja, zgodność 4 pary na ekran). Limit kontekstu 70 %, na koniec portal-zamkniecie-sesji.
