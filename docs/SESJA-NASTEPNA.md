# Portal LOT — następna sesja P3 (gałąź `claude/modest-engelbart-3e7137`)

## Stan (zmierzony 23.12)

- P3 za `?wyglad=v17p3`: `/panel`, konto, profil, usługi, oferty (sędzia zgodne, odstępstwa przyjęte 03.12 i 08.12)
  - **23.12: `/panel/zlecenia`, `/panel/zapisane`, `/panel/ulubione`** — kod, prettier, typecheck web, eslint, test routingu `-g P3`.
    **Bez zrzutów i bez sędziego** — nikt tych trzech ekranów nie widział w przeglądarce. Niewdrożone.
- Bez zmian w API i bazie. 7 odstępstw części 4 czeka (`docs/PROGRAM-V17-PORTAL.md`, sekcja „Część 4”).
- Produkcja 23.12: strony 200, `healthz` ok, kopie bazy codziennie 03:45, certyfikat do 15.03.2027, `pnpm audit --prod` 0 high.

## Zadania w kolejności

1. Domknij część 4 dowodem: seed `apps/api/prisma/seed-v17-p3-makieta.ts` uzupełnij o zlecenie „Malowanie klatki schodowej”
   (CANCELLED), 3 zakładki Oli (2 wątki grup + 1 wpis) i 2 ulubione usługi; „Remont kotłowni w pensjonacie” przenieś z Hotelu
   do osobnej firmy (dziś psuje listę Jana). Potem `audyt/harness/v17-p3-app-zrzuty.mjs` (widoki już dopisane) i sędzia
   `zgodnosc-makiety` — po 4 pary na ekran. Kliknij „Usuń” na obu listach i obejrzyj zrzut po kliknięciu.
2. Ostatnie ekrany P3, po 2 na sesję: punkty + zaproś, `/powiadomienia` + `/weryfikacja`.
3. Po komplecie: `bash infra/skrypty/bramka-pelna.sh` → `wdroz.sh` za opt-inem (dowód: `/panel` bez flagi bez `chunks/app/v17/panel`,
   z flagą z nim) → scalić do `feat/v17-portal`.

## Czego nie robić

- Portal jest zamrożony decyzją z 21.12 (cel Q1 = LOT App). Sesja 23.12 była na wprost polecenie Macieja — następna też go wymaga.
- Limit kontekstu 70 % (od 19.12); `portal-zamkniecie-sesji` na koniec. Commit tylko po ścieżkach.
- Nie dopisuj P3 do list domyślnie włączonych. Nie zdejmuj starych widoków `/panel`.
- Nie usuwaj funkcji starego ekranu, których makieta nie rysuje — dodaj jako `dodatek` w `Wiersz` i odstępstwo.
- Kwoty w Portalu są w ZŁOTYCH (`nf4`) — nie dziel przez 100.
- Worktree nie ma `node_modules`: najpierw `pnpm install --offline --frozen-lockfile` (przez kolejkę „lekkie”).
- Scalając do `feat/v17-portal` zostaw brief Lidera (`git checkout HEAD -- docs/SESJA-NASTEPNA.md`).

## Czeka na właściciela

- 7 odstępstw części 4 — decyzja dopiero po zrzutach (lista może się zmienić), teraz nic do klikania.

## Prompt startowy

Portal LOT, V17 P3 część 4 — dowód, worktree `claude/modest-engelbart-3e7137`. Wykonaj punkt 1 z `docs/SESJA-NASTEPNA.md`
(seed, zrzuty, sędzia zgodności dla zleceń, zapisanych i ulubionych). Limit kontekstu 70 %, na koniec portal-zamkniecie-sesji.
