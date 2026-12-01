# Portal LOT — następna sesja (jeden ekran) — zakres P2 społeczność (Lider scala z resztą)

## Stan (zmierzony 01.12 ~17:40 UTC)

- Prod P2: za opt-inem `?wyglad=v17p2` od `bb39435` (powrót wtedy `portal-web:przed-1201-1702`; sesja B wdraża po mnie — tag sprawdź
  `docker images`). Konta testowe `test-pomiar-*`/`test-audyt-*` aktywne: 0.
- Gałąź `claude/v17-p2-kod-f589c5` = `feat/v17-portal` `5224ead` + commity niewdrożone i nie w `feat`: `7d8e59b` (P2 domyślnie ON,
  SEO, skrypty audytu) + zamknięcie sesji. Typy, lint i testy czystej funkcji routingu zielone; PEŁNA bramka po `7d8e59b` nie biegła.
- Maciej 01.12 (przez Lidera): „Włącz nowe widoki dla całego portalu i dopracuj audytem”. 9 wierszy odstępstw P2 nadal „czeka”.

## Zadania w kolejności

1. Audyt P2 na prodzie z `?wyglad=v17p2` (390/1512/2560/3440, jasny i ciemny, gość i zalogowany):
   `/root/scripts/vps-kolejka.sh zrzuty -- node audyt/harness/audyt-p2-prod.mjs <katalog> <wątek> <wpis> <grupa> <temat>`
   (ID: `cmtic3b8i000gls010jd4dv6e cmtnemrsq000cnj015tjhw7ha cmspv9467000t6pct0f2krxl5 dziennikwyprawy`; NIGDY nie przerywaj po
   rejestracji — konto usuwa się na końcu) → skill `audyt-ux-wspolny` + agent `recenzent-wygladu`; popraw P1/P2.
2. SEO po poprawkach: `python3 audyt/harness/seo-porownanie.py https://leadersofteams.pl <flaga nowego> <flaga starego|-> trasy…`.
3. Po sygnale Lidera (wdrożenie B sprawdzone): `bramka-pelna.sh` → `wdroz.sh web` → curl: `/pytania` bez flagi ma chunk `v17/pytania`,
   `?wyglad=off` nie ma, `/feed` bez flagi ma „Uznana odpowiedź”. Wiersz decyzji z cytatem w `PROGRAM-V17-PORTAL.md`.
4. P2 recenzenta niezrobione: błąd zakładki/docenienia połykany (`lib/use-reakcje.ts`), powrót fokusu po zamknięciu potwierdzeń,
   komunikat po 200 pozycjach. Sporadyczny React #418 (także P2; zostawia ciemny motyw w jasnym) — przyczyna nieznana.

## Czeka na właściciela

- 9 odstępstw P2 w tabeli programu (+ dopisz wiersze: dopowiedzenia H1 tylko dla czytników po `7d8e59b`).
- Reguły punktów z README makiety: zmiana uznanej odpowiedzi, głos +10.

## Czego nie robić

- Nie usuwaj starych widoków P2 ani tras `app/{watki,wpisy,grupy}/[id]/opengraph-image.tsx` (V17 odwołuje się do nich po adresie).
- Nie wdrażaj bez sygnału Lidera; bramki po jednej (kolejka nie wyklucza ich na bazie dev — MINY 01.12 P2).
- `loading.tsx` nigdy nad `[id]`/`[slug]`; nowy `fetch` SSR tylko przez `serverApi`. Reguł punktowych nie ruszać.

## Prompt startowy

Jesteś świeżą sesją „P2 audyt i włączenie” w Portalu LOT (worktree z `claude/v17-p2-kod-f589c5`). Zacznij od punktu 1 briefu
`docs/SESJA-NASTEPNA.md`; limit kontekstu 30 %, na koniec zawsze skill `portal-zamkniecie-sesji`.
