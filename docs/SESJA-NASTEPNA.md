# Portal LOT — następna sesja (brief po MAKIETA-P3, 01.12 wieczór)

## Stan (zmierzony)
Makieta P3 „moje” gotowa: `docs/redesign-propozycje/v17/pro/` (`moje.{js,css}`, `panel*.html`, `powiadomienia.html`, `weryfikacja.html`; `firma-nowa.html` z P1 bez zmian).
Zrzuty `audyt/zrzuty/v17-p3-*` (390/1512 oba motywy, 2560 i 3440 jasny; stany jasny 390). Harness: scrollWidth=390, 0 celów <44 px. `recenzent-wygladu`: runda 2 bez P1.
Gałąź `claude/v17-p3-makieta-532dce`, commit 3f5db2c, wypchnięta. Apps/ nietknięte; nic nie wdrożone.

## Zadania w kolejności
1. Lider: pokazać Maciejowi 2–4 pary (1512 jasny + 390): `v17-p3-panel`, `v17-p3-panel-firma`, `v17-p3-panel-konto-usun`, `v17-p3-powiadomienia`; jedno pytanie „Akceptuję P3?” razem z 7 odstępstwami z README (sekcja „P3 moje”).
2. Po akceptacji: wiersz w `docs/PROGRAM-V17-PORTAL.md` (cytat + data), potem kod za osobnym opt-inem; `zgodnosc-makiety` w 4 parach.
3. P4 (makieta szukaj i moderacja) — osobna sesja; „brak uprawnień” dla `/panel/moderacja|analityka|uzytkownicy` rozstrzyga ona.

## Czego nie robić
- Nie kodować P3 przed „Akceptuję”. Limit kontekstu 30 %. Skill zamknięcia na koniec każdej sesji.
- Zrzuty tylko przez `/root/scripts/vps-kolejka.sh zrzuty --` (kolejka 1 slot: czekanie ~15 min jest normalne).

## Czeka na właściciela
- „Akceptuję P3” + odstępstwa 1–7 (README). Odstępstwo 5: potwierdzenie usunięcia konta wpisaniem e-maila — sprawdzić, czy API tego wymaga.
- Niezweryfikowane: lista „działań” dziś nie istnieje jako jedno zapytanie (wiersze z powiadomień/szkiców/ofert); progi Drabinki z `ladder/rules.ts` niezestawione z fikturą.

## Prompt startowy
Repo /docker/portal-staging, gałąź feat/v17-portal po scaleniu `claude/v17-p3-makieta-532dce`. Cel: akceptacja makiety P3 i wiersz w PROGRAM-V17-PORTAL; punkt 1 briefu.
