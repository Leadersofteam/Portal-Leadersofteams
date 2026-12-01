# Portal LOT — następna sesja (jeden ekran) — zakres P2 (Lider scala z resztą)

## Stan (zmierzony 01.12 ~21:50 UTC)

- Prod web z `5caa4fa` (gałąź `claude/serene-kowalevski-b4497b` = `feat/v17-portal` 7cceab1 + P2 domyślnie ON + audyt). Powrót `portal-web:przed-1201-2145`.
- `?wyglad=off` wraca do starych widoków tylko na P2–P4 i offline. Konta testowe audytu: 0 (SELECT).
- Bramka: API 260/260, e2e 49/50 + powtórka zielona (pierwszy przebieg zepsuł obciążony VPS — MINY 01.12).

## Zadania w kolejności

1. Lider: scal `claude/serene-kowalevski-b4497b` do `feat/v17-portal` (konflikt możliwy w docs: HANDOFF, SESJA-NASTEPNA).
2. Odstępstwa P2 (9 + 3 nowe w `PROGRAM-V17-PORTAL.md`) — pokaż Maciejowi do „Akceptuję”; potem usunięcie starych widoków P2 (`app/{watki,wpisy,grupy,…}`) — NIE ruszać tras `opengraph-image`.
3. Decyzje do podjęcia: „Opuść grupę” jako przycisk tekstowy; skrót „Dołącz” pod pytaniem wątku; pas „Inne tematy” tylko przy >1 temacie; wygaszenie sieci pod nawigacją 2560.
4. P3 moje/panel, P4 szukaj i moderacja (makieta → akceptacja → kod).

## Czego nie robić

- Nie usuwaj starych widoków P2 przed „Akceptuję” odstępstw; nie wdrażaj bez `wdroz.sh`; e2e nie puszczaj przy PSI cpu > 60 %.
- Wdrażając z worktree podlinkuj `infra/.env`, `.env.prod`, `prod.override.yml` (MINY 01.12). Nowy `fetch` SSR tylko przez `serverApi`.

## Czeka na właściciela

- Odstępstwa P2; poprawka tytułu wątku (dane); reguły punktów (zmiana uznanej odpowiedzi, głos +10).

## Prompt startowy

Świeża sesja Portalu LOT od czubka `feat/v17-portal` po scaleniu `claude/serene-kowalevski-b4497b`. Zacznij od punktu 2: przygotuj dla Macieja listę odstępstw P2
ze zrzutami i, po jego „Akceptuję”, usuń stare widoki P2. Limit kontekstu 30 %, na koniec skill zamknięcia.
