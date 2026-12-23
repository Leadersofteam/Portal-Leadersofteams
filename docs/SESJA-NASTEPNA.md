# Portal LOT — następna sesja (jeden ekran)

## Stan (zmierzony 23.12)

- **Maciej 23.12: „Tak, kontynuuj P3” — Portal odmrożony dla P3** (DECYZJE.md). Wpis „zamrożony” w `/root/docs/LIDERZY.md` zmienia Lider VPS;
  P4 i nowe funkcje nadal czekają (cel Q1 = LOT App ma pierwszeństwo do slotu budowy).
- Produkcja: strony 200, `healthz` ok, 0 błędów API w 72 h, kopie bazy codziennie 03:45 (`/root/backups/portal/`), certyfikat do 15.03.2027.
  `pnpm audit --prod`: 0 high, 2 moderate pod `bullmq` (semver, cron-parser) — zostawione świadomie: API nie używa wzorców crona,
  poprawka cron-parser to skok 4→5. Zamknąć przy najbliższym podniesieniu `bullmq`.
- P3 na `claude/modest-engelbart-3e7137` (`8fce363`, wypchnięta): 8 z 12 ekranów. Zlecenia, zapisane i ulubione (23.12) — sędzia: 12 par
  i 4 stany zgodne poza 9 odstępstwami (przyjęte 23.12), „Usuń” sprawdzone zrzutem po kliknięciu. Niewdrożone.

## Plan 23.12 — Zadania w kolejności

Zasada planu: nic nowego dla użytkownika, dopóki nie ma ludzi (strategia 25.11). Kończymy to, co zaczęte, i trzymamy prod w zdrowiu.

1. P3 część 6 w worktree `claude/modest-engelbart-3e7137` wg briefu TEJ gałęzi
   (`git show claude/modest-engelbart-3e7137:docs/SESJA-NASTEPNA.md`): `/powiadomienia` + `/weryfikacja`. Część 5 (punkty, zaproś) zrobiona 23.12.
   Potem bramka → `wdroz.sh` za opt-inem → scalić do `feat/v17-portal`.
2. Zastany błąd na PRODZIE: „Pokaż więcej” na `/feed` gubi kliknięcia (23.12: 2 z 12). Ten sam wzorzec w społeczności i na profilu. Opis: MINY gałęzi P3.
3. Kod P4 (makieta przyjęta 02.12) za własnym opt-inem `v17p4` — dopiero po P3.
4. Higiena co 2 tygodnie (dozwolona także w zamrożeniu): `pnpm audit --prod`, kopie, `healthz`, certyfikat.
5. Zaległe drobne z audytu P2: „Opuść grupę” jako przycisk tekstowy; „Dołącz” pod pytaniem wątku; sieć tła pod nawigacją przy 2560; React #418 na `/oferty/[id]`.

## Czego nie robić

- Odmrożenie dotyczy P3 (zadania 1–2). Zadań 3 i 5 nie zaczynaj bez polecenia Macieja. Nie uruchamiaj sesji-dzieci.
- Nie zdejmuj `cap_drop`/tmpfs/limitu PID z compose ani kontenera `blokada-next-image`. `next` przypięty — podnoś świadomie po `pnpm audit --prod`.
- **Limit kontekstu 70 %** (od 19.12). **Skill `portal-zamkniecie-sesji` na koniec KAŻDEJ sesji.**
- Nie koduj ekranu bez zaakceptowanej makiety; nowa paczka = osobny opt-in. Trasę do `V17_P3_ROUTES` dopisuj razem ze stroną.
- e2e nie puszczaj przy PSI cpu > 60 %. Bramki po jednej, przez kolejkę „lekkie”. Świeży worktree: `pnpm install --offline --frozen-lockfile` + `pnpm -C apps/api exec prisma generate`.
- Wdrażając z worktree podlinkuj `infra/.env`, `.env.prod`, `prod.override.yml`.
- Scalając gałąź-dziecko zostaw ten brief (`git checkout HEAD -- docs/SESJA-NASTEPNA.md`).

## Czeka na właściciela

- (P3) 6 odstępstw części 5 (punkty, zaproś): tabela „Część 5” w `docs/PROGRAM-V17-PORTAL.md` na gałęzi P3.
- (P3) Odstępstwa części 1–4 przyjęte: 03.12, 08.12 i 23.12 „Akceptuję odstępstwa” — nie pytać ponownie.
- Czy pytania mają dać się zapisywać na półkę „Zapisane” (makieta tak rysowała)? Dziś zakładka obejmuje tylko wpisy; to nowa funkcja.
- Pierwsze trzy warunki strategii są po Twojej stronie i żaden kod ich nie zastąpi: wiadomości do Pierwszego Kręgu (20 szkiców czeka),
  D5 Search Console (10 minut: wpis DNS + `sitemap.xml`, mapa ma 70 adresów), D3 zdjęcie danych demo.
- Tytuł wątku `cmt4y7ldl001hpr013hksaq1n` urwany na 120 znakach (poprawka danych = zgoda). Gałęzie do zamknięcia: `claude/agitated-rubin-da3bd4`,
  `v17-portal-tozsamosc`, `claude/focused-shirley-01366f`, `claude/v17-p3-kod-849bb3` (wchłonięta).

## Prompt startowy

Portal LOT, `/docker/portal-staging`. P3 część 5: wykonaj punkt 1 z `docs/SESJA-NASTEPNA.md` w worktree
`claude/modest-engelbart-3e7137` (/panel/punkty + /panel/zapros, zgodność 4 pary na ekran). Limit kontekstu 70 %, na koniec portal-zamkniecie-sesji.
