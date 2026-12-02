# Portal LOT — następna sesja (jeden ekran)

## Stan (zmierzony 02.12 ~00:05 UTC, sesja P2-STARE-WIDOKI)

- **Stare widoki P2 usunięte** (`fcc7f5d`, prod web z `614111f`, bundel layout `17b9ea43…` → `52414e2742a2b5b1`). Powrót: `portal-web:przed-1201-2352`. `?wyglad=off` nie przywraca już żadnej trasy V17 (zostaje tylko /offline). Dowód: curl /pytania, /watki/<id>, /wpisy/<id>, /grupy, /grupy/<id>, /grupy/<id>/pytania, /tematy/ai (też z ukośnikiem i `?wyglad=off`) = 200 + chunki `app/v17/…`; nieistniejące [id] = 404; opengraph-image 200.

- Prod web z `5caa4fa`: **P0, P1, P5/P6 i P2 w V17 dla wszystkich**. Stare widoki P0/P1/P5/P6 usunięte (`5224ead`), `?wyglad=off`
  działa już tylko na P2–P4 i offline. Powrót: `portal-web:przed-1201-2145`. Healthz ok, wszystkie kontenery healthy, konta testowe 0.
- `feat/v17-portal` = `234eb6f`, wypchnięta, +192 vs main, brak z main: 0. Sesje dnia scalone i zamknięte.
- Zostały paczki **P3** (moje/panel) i **P4** (szukaj, moderacja) — bez makiet.

## Zadania w kolejności

2. Makieta P3 moje/panel (sesja Sonnet) → `recenzent-wygladu` → zrzuty do Macieja → akceptacja → kod za osobnym opt-inem.
3. Makieta P4 szukaj i moderacja — ta sama procedura (może iść równolegle z P3, jedna buduje).
4. Decyzje z audytu P2: „Opuść grupę” jako przycisk tekstowy; „Dołącz” pod pytaniem wątku; „Inne tematy” tylko przy >1 temacie;
   sieć tła pod nawigacją przy 2560 (`tlo-siec.tsx`). Sporadyczny React #418 na `/oferty/[id]`.

## Czego nie robić

- **Limit kontekstu 30 %** (Maciej 01.12): po przekroczeniu commit, push, brief ≤ 10 linii, świeża sesja. Wpisuj w każdy prompt sesji.
- **Skill `portal-zamkniecie-sesji` na koniec KAŻDEJ sesji, bez wyjątku** (Maciej 01.12) — także sesje-dzieci; Lider scala briefy.
- Nie koduj ekranu bez zaakceptowanej makiety; nowa paczka = osobny opt-in, nie dopisek do domyślnych list.
- e2e nie puszczaj przy PSI cpu > 60 % (01.12: 23 fałszywe czerwone). Bramki po jednej — kolejka „budowa” bez docker build to „lekkie”.
- Wdrażając z worktree podlinkuj `infra/.env`, `.env.prod`, `prod.override.yml` (MINY 01.12). `next/font` potrafi paść przy budowie — nie ponawiaj w pętli.
- Nowy `fetch` SSR tylko przez `serverApi`/`naglowkiApi()`. `loading.tsx` nigdy nad `[id]`/`[slug]`/`[handle]`. Nie wdrażaj `main` wprost.

## Czeka na właściciela

- (P2 zaakceptowane 01.12) tytuł wątku `cmt4y7ldl001hpr013hksaq1n` urwany na 120 znakach (poprawka danych = zgoda).
- Reguły punktów: zmiana uznanej odpowiedzi nie cofa +50 (`community/service.ts:159`); głos +10 za odpowiedź. D5 Search Console.
- Gałęzie poza czubkiem: `claude/agitated-rubin-da3bd4`, `v17-portal-tozsamosc`, `claude/focused-shirley-01366f` — zamknąć?
  Wchłonięte do usunięcia na GitHubie: lista ze `stan-galezi.sh`.

## Prompt startowy

Jesteś Liderem dnia Portalu LOT (Opus, /docker/portal-staging, feat/v17-portal). Skille portal-lider-dnia i portal-v17-design.
Zacznij od pomiaru i punktu 1: odstępstwa P2 do akceptacji Macieja, potem makiety P3/P4 w sesjach Sonnet. Limit kontekstu 30 %, na koniec portal-zamkniecie-sesji.
