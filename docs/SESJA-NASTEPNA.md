# Portal LOT — następna sesja (jeden ekran)

## Stan (zmierzony 01.12 ~12:20 UTC)

- Prod: web i api z `ef512a3` (`feat/v17-portal`): limit API per adres klienta także dla SSR. V17 dla wszystkich: strumień,
  profil, Drabinka, Rynek, strona główna, logowanie i stany, układ 3440. `?wyglad=off` = stary wygląd.
  Powrót: `portal-web:przed-1201-1210`, `portal-api:przed-1201-1210`.
- Bramki 01.12: API 260/260, e2e 55. `stan-galezi.sh`: brak z main 0, wypchnięta.
- Zaakceptowane 01.12: odstępstwa P0 (poza wierszem 109 → forma w P2), makieta P2 społeczność („Akceptuję P2”, 15 różnic w
  `docs/redesign-propozycje/v17/pro/README.md` § P2). Persona Konrad Jaworowski — wpisy zostają.

- 01.12 ~18:00 UTC: web z `5224ead` (usunięte stare widoki; powrót `portal-web:przed-1201-1749`), e2e 64/64. To nadpisuje
  niżej „`?wyglad=off` = stary wygląd” dla tras P0, P1, P5/P6.

## Zadania w kolejności

Każdy ekran: 390, 1512, 2560 i **3440×1440**; sędziowie oglądają też widok zalogowanego i ciemny motyw.

1. Kod P2 społeczność (`/pytania`, `/watki/[id]`, `/wpisy/[id]`, `/grupy`, `/grupy/[id]`, `/grupy/nowa`, `/tematy/[slug]` + dwa wiersze
   strumienia `ANSWER_ACCEPTED`/`POST_PUBLISHED`) wg makiety `spolecznosc.{css,js}` — sesja Sonnet, za OSOBNYM opt-inem w
   `lib/v17-routing.ts`/`decydujWyglad` → `zgodnosc-makiety` 4 pary → `bramka-pelna.sh` → `wdroz.sh`. ADR-004: rozszerz
   `social/antimlm.integration.test.ts`, jeśli dochodzi akcja społeczna. „Dla wszystkich” dopiero po „tak” Macieja.
2. ZROBIONE 01.12 (`5224ead`, na prodzie): stare widoki P0, P1, P5/P6 usunięte, `?wyglad=off` działa tylko na P2–P4 i offline.
   Zostało do decyzji: chipy popularnych tagów w V17 `/uslugi` (makieta), martwe style w CSS, `/feed#composer`.
3. Potem P3 moje/panel, P4 szukaj i moderacja (makieta → akceptacja → kod).
4. Sporadyczny React #418 na `/oferty/[id]` (test zapisuje HTML przy wystąpieniu). P2 sędziów z 26.11 (BRIEF w HANDOFF).

## Czeka na właściciela

- Reguła punktów: zmiana uznanej odpowiedzi NIE cofa +50 za poprzednią (`community/service.ts:159`). Cofać? (prod: 0 przypadków)
- ADR-004 („Ostatnie światło”, głos za odpowiedź). D5 Search Console: zgłosić sitemapę.
- Gałęzie poza czubkiem: `claude/agitated-rubin-da3bd4`, `v17-portal-tozsamosc`, `claude/focused-shirley-01366f` — zamknąć?
  Wchłonięte do usunięcia na GitHubie: lista ze `stan-galezi.sh`. Workflow `deploy-staging.yml` sprzeczny z „ręcznie”.

## Czego nie robić

- Nie koduj ekranu bez zaakceptowanej makiety; nowej paczki nie dopisuj do domyślnych list bez „tak”.
- Nowy `fetch` z serwera Next do API bez `naglowkiApi()` (adres klienta) — wraca wspólny limit (MINY 01.12).
- Testów z bazą dev nie puszczaj poza `bramka-pelna.sh`. Skryptów nie trzymaj w scratchpadzie.
- Nie wdrażaj `main` wprost. Reguł punktowych nie ruszać bez rozmowy. `loading.tsx` nigdy nad `[id]`/`[slug]`/`[handle]`.
- Przy pilnym wdrożeniu LOT App zwalniaj kolejkę `budowa` (01.12 prośba Macieja).

## Prompt startowy

Jesteś Liderem dnia Portalu LOT (Opus, `/docker/portal-staging`, `feat/v17-portal`). Skille `portal-lider-dnia` (§3b)
i `portal-v17-design`. Punkt 1 briefu: kod P2 społeczność za osobnym opt-inem (sesja Sonnet), potem usunięcie starych widoków.
