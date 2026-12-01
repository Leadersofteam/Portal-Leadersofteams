# Portal LOT — następna sesja (jeden ekran)

## Stan (zmierzony 01.12 ~10:20 UTC)

- Prod: web `9deac76`, api `a6f6311` (`feat/v17-portal`). W V17 dla wszystkich: strumień, profil, Drabinka, cały Rynek,
  strona główna, logowanie i stany, układ 3440. Wyjście awaryjne `?wyglad=off`. Powrót web: `portal-web:przed-1201-1005`.
- Bramki 01.12: API 257/257, e2e 55. Dysk ~70 %. Narzędzia: `infra/skrypty/bramka-pelna.sh`, `infra/skrypty/wdroz.sh`,
  `audyt/harness/pomiar-prod.mjs` (opis w skillach `portal-bramki`, `portal-wdrozenie`, `portal-lider-dnia` §3b).

## Zadania w kolejności

Każdy ekran: 390, 1512, 2560 i **3440×1440**; sędziowie oglądają też widok zalogowanego i ciemny motyw.

1. Jedno pytanie do Macieja: 18 odstępstw P0 ze statusem „czeka” + wpisy persony „Konrad Jaworowski” w strumieniu
   (zostają czy ukryć). Po akceptacji: usunąć stare widoki tras już w V17 (osobny krok, z testami „off”).
2. Limit API 300/min wspólny dla SSR (`apps/api/src/server.ts`, `lib/server-api.ts`): przekazać adres klienta, test,
   bez osłabienia limitów logowania i rejestracji.
3. Paczka P2 społeczność (`/pytania`, `/watki`, `/wpisy`, `/grupy`, `/tematy`): makieta (sesja Sonnet, 390/1512/3440)
   → `recenzent-wygladu` → akceptacja → kod za OSOBNĄ listą opt-in w `lib/v17-routing.ts` → `bramka-pelna.sh`.
   Potem P3 moje/panel, P4 szukaj i moderacja. Maks. 2 sesje naraz.
4. Sporadyczny React #418 na `/oferty/[id]` (test zapisuje HTML przy wystąpieniu). P2 sędziów z 26.11 (BRIEF w HANDOFF).

## Czeka na właściciela

- Punkt 1. ADR-004 („Ostatnie światło”, głos za odpowiedź). D5 Search Console: zgłosić sitemapę (od 26.11 bez `noindex`).
- Gałęzie poza czubkiem: `claude/agitated-rubin-da3bd4`, `v17-portal-tozsamosc`, `claude/focused-shirley-01366f` — zamknąć?
  Wchłonięte do usunięcia na GitHubie: lista ze `stan-galezi.sh`. Workflow `deploy-staging.yml` sprzeczny z „ręcznie”.

## Czego nie robić

- Nie koduj ekranu bez zaakceptowanej makiety; nowej paczki nie dopisuj do domyślnych list bez „tak”.
- Testów z bazą dev nie puszczaj poza `bramka-pelna.sh` (blokada `budowa`). Skryptów nie trzymaj w scratchpadzie.
- Nie wdrażaj `main` wprost. Reguł punktowych nie ruszać bez rozmowy. `loading.tsx` nigdy nad `[id]`/`[slug]`/`[handle]`.

## Prompt startowy

Jesteś Liderem dnia Portalu LOT (Opus, `/docker/portal-staging`, `feat/v17-portal`). Skille `portal-lider-dnia` (§3b)
i `portal-v17-design`. Punkt 1 briefu: jedno pytanie o odstępstwa P0 i personę testową, potem limit API i makieta P2.
