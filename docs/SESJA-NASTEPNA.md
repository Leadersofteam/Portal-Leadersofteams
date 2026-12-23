# Portal LOT — następna sesja (jeden ekran)

## Stan (zmierzony 23.12)

- **Portal zamrożony od 21.12** (cel Q1 = LOT App). 23.12 jedna sesja na wprost polecenie Macieja („Kontynuuj rozwój Portalu LOT”);
  wpis „zamrożony” w `/root/docs/LIDERZY.md` bez zmian — każda kolejna sesja rozwojowa wymaga jego polecenia.
- Produkcja: strony 200, `healthz` ok, 0 błędów API w 72 h, kopie bazy codziennie 03:45 (`/root/backups/portal/`), certyfikat do 15.03.2027.
  `pnpm audit --prod`: 0 high, 2 moderate pod `bullmq` (semver, cron-parser) — zostawione świadomie: API nie używa wzorców crona,
  poprawka cron-parser to skok 4→5. Zamknąć przy najbliższym podniesieniu `bullmq`.
- P3 na `claude/modest-engelbart-3e7137` (`e391190`, wypchnięta): 8 z 12 ekranów. Ostatnie 3 (zlecenia, zapisane, ulubione) mają kod
  i zielone bramki statyczne, **bez zrzutów i sędziego**. Niewdrożone.

## Plan 23.12 — Zadania w kolejności

Zasada planu: nic nowego dla użytkownika, dopóki nie ma ludzi (strategia 25.11). Kończymy to, co zaczęte, i trzymamy prod w zdrowiu.

1. P3 część 4 — dowód, w worktree `claude/modest-engelbart-3e7137` wg briefu TEJ gałęzi
   (`git show claude/modest-engelbart-3e7137:docs/SESJA-NASTEPNA.md`): seed, zrzuty, sędzia zgodności dla 3 ekranów.
2. P3 reszta, po 2 ekrany na sesję: punkty + zaproś, `/powiadomienia` + `/weryfikacja`. Potem bramka → `wdroz.sh` za opt-inem → scalić do `feat/v17-portal`.
3. Kod P4 (makieta przyjęta 02.12) za własnym opt-inem `v17p4` — dopiero po P3.
4. Higiena co 2 tygodnie (dozwolona także w zamrożeniu): `pnpm audit --prod`, kopie, `healthz`, certyfikat.
5. Zaległe drobne z audytu P2: „Opuść grupę” jako przycisk tekstowy; „Dołącz” pod pytaniem wątku; sieć tła pod nawigacją przy 2560; React #418 na `/oferty/[id]`.

## Czego nie robić

- Nie zaczynaj zadań 1–3 i 5 bez polecenia Macieja w oknie sesji (zamrożenie). Nie uruchamiaj sesji-dzieci.
- Nie zdejmuj `cap_drop`/tmpfs/limitu PID z compose ani kontenera `blokada-next-image`. `next` przypięty — podnoś świadomie po `pnpm audit --prod`.
- **Limit kontekstu 70 %** (od 19.12). **Skill `portal-zamkniecie-sesji` na koniec KAŻDEJ sesji.**
- Nie koduj ekranu bez zaakceptowanej makiety; nowa paczka = osobny opt-in. Trasę do `V17_P3_ROUTES` dopisuj razem ze stroną.
- e2e nie puszczaj przy PSI cpu > 60 %. Bramki po jednej, przez kolejkę „lekkie”. Worktree: najpierw `pnpm install --offline --frozen-lockfile`.
- Wdrażając z worktree podlinkuj `infra/.env`, `.env.prod`, `prod.override.yml`.
- Scalając gałąź-dziecko zostaw ten brief (`git checkout HEAD -- docs/SESJA-NASTEPNA.md`).

## Czeka na właściciela

- **Czy Portal jest odmrożony?** Polecenie 23.12 potraktowane jako jedna sesja. Jeśli ma iść dalej — powiedz, a Lider VPS zmieni wpis w LIDERZY.md.
- Pierwsze trzy warunki strategii są po Twojej stronie i żaden kod ich nie zastąpi: wiadomości do Pierwszego Kręgu (20 szkiców czeka),
  D5 Search Console (10 minut: wpis DNS + `sitemap.xml`, mapa ma 70 adresów), D3 zdjęcie danych demo.
- 7 odstępstw P3 części 4 — do pokazania po zrzutach, teraz nic do klikania.
- Tytuł wątku `cmt4y7ldl001hpr013hksaq1n` urwany na 120 znakach (poprawka danych = zgoda). Gałęzie do zamknięcia: `claude/agitated-rubin-da3bd4`,
  `v17-portal-tozsamosc`, `claude/focused-shirley-01366f`, `claude/v17-p3-kod-849bb3` (wchłonięta).

## Prompt startowy

Portal LOT, `/docker/portal-staging`. Maciej poleca kontynuować P3: wykonaj punkt 1 z `docs/SESJA-NASTEPNA.md` w worktree
`claude/modest-engelbart-3e7137` (dowód części 4: seed, zrzuty, sędzia zgodności). Limit kontekstu 70 %, na koniec portal-zamkniecie-sesji.
