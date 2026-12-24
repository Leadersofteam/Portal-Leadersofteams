# Portal LOT — następna sesja (jeden ekran)

## Stan (zmierzony 24.12)

- **Maciej 24.12 odmroził Portal dla programu „Lider spotyka Firmę”** (DECYZJE.md, 24.12 12:30 UTC). Wszystko leży na `feat/lider-spotyka-firme`,
  zbudowane i sprawdzone lokalnie. **NIEWDROŻONE: czeka na trzy decyzje Macieja** (niżej).
- Na gałęzi: zlecenie powiadamia Liderów z branży i pozwala zaprosić pięciu; tryb, miejscowość, termin i zdjęcia zlecenia; znaczek Lidera
  na stronę i do maila; poradniki `/wiedza` z moderacją; P3 komplet (12 z 12 ekranów) nadal za `?wyglad=v17p3`; naprawione „Pokaż więcej”.
- Produkcja: 24.12 ok. 14:05 UTC wdrożona tylko łatka bezpieczeństwa web (`4c6a39a`, `fix/jsonld-skrypt`); api i worker z 08.12 (`8582224`).
  Prawdziwe konta: 2 (oba Macieja), 5 person testowych, 0 kont demo, 1 otwarte zlecenie.

## Zadania w kolejności

1. Po zgodzie Macieja — wdrożenie skillem `portal-wdrozenie`, **api, worker i web razem** (nowy web woła trasy, których stare API nie ma):
   kopia bazy → staging → `run --rm migrate` → `infra/sql/20261224-branza-budownictwo.sql` → prod → pętla na żywo kontami testowymi
   (gość opisuje zlecenie → konto → zaproszenie → oferta) → sprzątanie → logi bez `EACCES`.
   Powrót: poprzednie obrazy działają na nowym schemacie, ale stary klient Prisma wywróci się na plikach `kind` ORDER i ACADEMY,
   jeśli ktoś je już wgrał — przed powrotem sprawdź `SELECT kind, COUNT(*) FROM uploaded_files GROUP BY kind`.
2. Jeśli Maciej zgodzi się na P3 dla wszystkich: `V17_P3_ROUTES` bez opt-inu, stary panel zostaje w kodzie do jego osobnej zgody.
3. Jeśli zgodzi się na ukrycie person: wyłącz widoczność 5 profili z `wyprawa/KONTA.md` i ich 3 ocen. Nie kasuj kont.
4. Higiena co 2 tygodnie: `pnpm audit --prod`, kopie, `healthz`, certyfikat (do 15.03.2027).
5. Drobne: „Opuść grupę” jako przycisk tekstowy; „Dołącz” pod pytaniem wątku; sieć tła pod nawigacją przy 2560;
   źródło React #418 (skutek naprawiony, opis w MINY). Kod P4 dopiero na polecenie Macieja.

## Czego nie robić

- Nie publikuj szkiców z `docs/szkice/` (poradniki, zlecenia HydroSpark) bez zgody Macieja. Do Pierwszego Kręgu nic nie wysyłamy (24.12).
- Nie zdejmuj `cap_drop`/tmpfs/limitu PID z compose ani kontenera `blokada-next-image`. `next` przypięty — podnoś świadomie po `pnpm audit --prod`.
- **Limit kontekstu 70 %** (od 19.12). **Skill `portal-zamkniecie-sesji` na koniec KAŻDEJ sesji.** Nie uruchamiaj sesji-dzieci.
- e2e nie puszczaj przy PSI cpu > 60 % ani równolegle ze skryptem zrzutów: oba logują się na te same konta i wpadają w limit logowań (429).
- Wdrażając z worktree podlinkuj `infra/.env`, `.env.prod`, `prod.override.yml`.

## Czeka na właściciela

- **Trzy decyzje przed wdrożeniem:** (1) migracja bazy i nowa branża „Budownictwo i instalacje”, (2) nowy panel dla wszystkich,
  (3) ukrycie 5 person testowych i ich ocen (rekomendacja: tak; zmienia decyzję z 22.08).
- Wiersz `portal-staging` w `/root/docs/LIDERZY.md` nadal mówi „zamrożony” (zmienia go Lider VPS albo Maciej). Do tego czasu hook startu
  i Pulpit pokazują Portal jako zamrożony mimo decyzji z 24.12.
- 3–5 prawdziwych zleceń HydroSpark (szablony: `docs/szkice/zlecenia-hydrospark/README.md`) i otwarte od sierpnia zlecenie „Marketing”:
  anulować i opisać od nowa (opublikowanego zlecenia nie da się edytować, bo ktoś mógł złożyć ofertę do tamtej treści).
- Sprawdzenie trzech szkiców poradników (`docs/szkice/poradniki/`) — treść branżowa, publikacja pod jego nazwiskiem.
- Search Console: wpis DNS jest; czy zgłoszona `sitemap.xml`?
- Czy pytania mają dać się zapisywać na półkę „Zapisane”? Dziś zakładka obejmuje tylko wpisy.
- Tytuł wątku `cmt4y7ldl001hpr013hksaq1n` urwany na 120 znakach (poprawka danych = zgoda). Gałęzie do zamknięcia: `claude/agitated-rubin-da3bd4`,
  `v17-portal-tozsamosc`, `claude/focused-shirley-01366f`, `claude/v17-p3-kod-849bb3`, `claude/modest-engelbart-3e7137` (wchłonięta 24.12).
