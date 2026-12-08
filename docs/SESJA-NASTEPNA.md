# Portal LOT — następna sesja (jeden ekran)

## Stan (zmierzony 02.12 ~22:40 UTC; 08.12 ~16:58 łatki)

- 08.12: `pnpm audit --prod` = **0 luk** (całe repo). Prod web = `8582224` (overrides postcss 8.5.34, ws 8.23.1; next 15.5.29), api/worker = `791f792`.
  Powrót: `portal-web:przed-1208-1654`, `portal-api:przed-1208-1502`.
- `feat/v17-portal` = czubek po zamknięciu 08.12, wypchnięta, 0 długu wobec main. Prod bez zmian: layout `52414e2742a2b5b1`, healthz ok.
- Makieta P4 scalona (`e4ce5e3`): recenzent 0 P1, 12 odstępstw w README makiet (sekcja P4) — 02.12 Maciej: „Akceptuję P4”.
- Kod P3: flaga `?wyglad=v17p3` + `/panel` „Dziś” na `claude/v17-p3-kod-849bb3` (`1eca070`), NIE scalone, NIE wdrożone, bez zrzutów i sędziego.
  Sesja stanęła na 47 % kontekstu przy jednym ekranie → po 2 ekrany na sesję. Brief tej gałęzi: jej `docs/SESJA-NASTEPNA.md`.

## Zadania w kolejności

0. P3 żyje na `claude/modest-engelbart-3e7137` (nie na `claude/v17-p3-kod-849bb3`, ta jest wchłonięta): łatki 08.12 już wciągnięte (`d6c76c7`), audit --prod = 0.
1. Sesja „P3 część 4” w worktree `claude/modest-engelbart-3e7137`: `/panel/zlecenia` + `/panel/zapisane` wg briefu TEJ gałęzi
   (`git show claude/modest-engelbart-3e7137:docs/SESJA-NASTEPNA.md`). Zrobione 08.12: `/panel`, konto, profil, usługi, oferty — sędzia zgodne.
2. Kolejne sesje P3 po 2 ekrany: usługi+oferty, zlecenia+zapisane/ulubione, punkty+zaproś, `/powiadomienia`+`/weryfikacja`. Potem bramka → `wdroz.sh` za opt-inem
   (dowód: `/panel` bez flagi bez `chunks/app/v17/panel`, z flagą z nim) → scalić do `feat/v17-portal`.
3. Kod P4 (makieta przyjęta 02.12) za własnym opt-inem (`v17p4`), zakres jak P3 — po P3 albo równolegle jako druga sesja.
4. Decyzje z audytu P2: „Opuść grupę” jako przycisk tekstowy; „Dołącz” pod pytaniem wątku; „Inne tematy” tylko przy >1 temacie; sieć tła pod nawigacją przy 2560 (`tlo-siec.tsx`). Sporadyczny React #418 na `/oferty/[id]`.
5. Pełne e2e P2 po usunięciu starych widoków, gdy PSI cpu avg60 < 60 %.

## Czego nie robić

- Nie zdejmuj `cap_drop`/tmpfs/limitu PID z compose ani kontenera `blokada-next-image` (incydent 08.12). `next` przypięty — podnoś świadomie po `pnpm audit --prod`.
- **Limit kontekstu 30 %** (Maciej 01.12) — wpisuj w każdy prompt sesji. **Skill `portal-zamkniecie-sesji` na koniec KAŻDEJ sesji.**
- Nie koduj ekranu bez zaakceptowanej makiety; nowa paczka = osobny opt-in, nie dopisek do domyślnych list. Trasę do `V17_P3_ROUTES` dopisuj razem ze stroną (inaczej 404).
- `start_session` z tury wywołanej zdarzeniem jest odrzucany — wtedy karta, a karta gubi `source_branch`: gałąź bazową wpisz w prompt.
- e2e nie puszczaj przy PSI cpu > 60 %. Bramki po jednej; lint/typecheck/testy przez kolejkę „lekkie”.
- Wdrażając z worktree podlinkuj `infra/.env`, `.env.prod`, `prod.override.yml`. `next/font` potrafi paść — nie ponawiaj w pętli.
- Sesja-dziecko nadpisuje `docs/SESJA-NASTEPNA.md` na swojej gałęzi — przy scalaniu zostaw brief Lidera (`git checkout HEAD -- docs/SESJA-NASTEPNA.md`).
- Id wpisu do zrzutów bierz z `/feed`, nie z `social_posts` (MINY 02.12).

## Czeka na właściciela

- Odstępstwa P3 „Część 3” (usługi, oferty — 7 wierszy w `docs/PROGRAM-V17-PORTAL.md` na gałęzi P3); 12 wcześniejszych przyjęte 03.12.
- Tytuł wątku `cmt4y7ldl001hpr013hksaq1n` urwany na 120 znakach (poprawka danych = zgoda). Reguły punktów: zmiana uznanej odpowiedzi nie cofa +50; głos +10. D5 Search Console.
- Gałęzie poza czubkiem: `claude/agitated-rubin-da3bd4`, `v17-portal-tozsamosc`, `claude/focused-shirley-01366f` — zamknąć?

## Prompt startowy

Jesteś Liderem dnia Portalu LOT (Opus, /docker/portal-staging, feat/v17-portal). Skille portal-lider-dnia i portal-v17-design.
Pomiar, potem punkt 1 briefu (P3 część 2 od gałęzi `claude/v17-p3-kod-849bb3`) ; kod P4 za opt-inem v17p4. Limit kontekstu 30 %, na koniec portal-zamkniecie-sesji.
