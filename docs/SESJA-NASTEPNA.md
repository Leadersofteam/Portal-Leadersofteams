# Portal LOT — następna sesja (jeden ekran)

## Stan (zmierzony 24.12, ok. 19:35 UTC)

- **Program „Lider spotyka Firmę” jest na produkcji od 24.12 19:27 UTC** (`844b5ab`, gałąź `feat/lider-spotyka-firme`): zlecenie powiadamia Liderów
  z branży i zaprasza do pięciu, tryb/miejscowość/termin/zdjęcia, znaczek Lidera, poradniki `/wiedza` z moderacją, branża „Budownictwo i instalacje”,
  nowy panel dla wszystkich (stary: `?wyglad=off`). Pięć person testowych ukrytych razem z ocenami, odwracalnie.
- Cała ścieżka przeszła na żywo (18 z 18), logi bez błędów. Powrót: `portal-{web,api}:przed-1224-1917`; schemat zostaje, ale najpierw sprawdź
  `SELECT kind, COUNT(*) FROM uploaded_files GROUP BY kind` — stary klient Prisma wywróci się na ORDER i ACADEMY.
- Prawdziwe konta: 2 (oba Macieja). Otwarte zlecenia: 1 („Marketing”). Poradników: 0. **Statystyka ruchu wiarygodna dopiero od wdrożenia.**

## Zadania w kolejności

1. **Limit API 300/min na adres klienta.** Strona V17 to 9–17 zapytań, więc ok. 20 stron na minutę z jednego łącza; dalej zalogowany widzi „Gościa”
   albo 500 (zmierzone 24.12: 27 odmów w 7 s). Kilka osób z jednej firmy go wyczerpie. Podniesienie limitu na produkcji (`RATE_LIMIT_MAX` w env api)
   tylko po wyraźnej zgodzie Macieja. Bez zgody: mniej zapytań na stronę (`/feed` 17, `/panel` 16) i odmowa odróżniona od „nie zalogowany”
   w `loadJa()` / `serverApi` (dziś oba dają null).
2. Statystyka po tygodniu: ile prawdziwych wejść, skąd, czy ktoś wchodzi ze znaczka (`utm_source=znaczek`). Miara programu po 30 dniach (23.01):
   prawdziwe konta (dziś 2), zlecenia z ofertą, wejścia z Google po odcięciu robotów.
3. Usunięcie konta firmy zostawia jej otwarte zlecenie na liście (Lider może złożyć ofertę do nikogo). Zastane, nienaprawione.
4. Higiena co 2 tygodnie: `pnpm audit --prod`, kopie, `healthz`, certyfikat (do 15.03.2027). Dysk 82 %.
5. Drobne: „Opuść grupę” jako przycisk tekstowy; „Dołącz” pod pytaniem wątku; sieć tła pod nawigacją przy 2560;
   źródło React #418 (skutek naprawiony, opis w MINY). Kod P4 i kasowanie starych widoków P3 dopiero na polecenie Macieja.

## Czego nie robić

- Nie publikuj szkiców z `docs/szkice/` (poradniki, zlecenia HydroSpark) bez zgody Macieja. Do Pierwszego Kręgu nic nie wysyłamy (24.12).
- **Nie używaj person z `wyprawa/KONTA.md`** — wpis z nich odtworzy publiczny profil. Do testów: `node audyt/harness/petla-prod.mjs` (sprząta po sobie).
- Nie zdejmuj `cap_drop`/tmpfs/limitu PID z compose ani kontenera `blokada-next-image`. `next` przypięty — podnoś świadomie po `pnpm audit --prod`.
- **Limit kontekstu 70 %** (od 19.12). **Skill `portal-zamkniecie-sesji` na koniec KAŻDEJ sesji.** Nie uruchamiaj sesji-dzieci.
- e2e nie puszczaj równolegle ze skryptem zrzutów ani osobno tuż przed bramką (`infra/e2e.sh` kasuje bazę dev).
- Wdrażając z worktree podlinkuj `infra/.env`, `.env.prod`, `prod.override.yml`. Staging stoi od 3 tygodni ze starymi danymi; próbę rób na kopii bazy prod.

## Czeka na właściciela

- **Limit API** (zadanie 1): czy podnieść na produkcji z 300 do 1200 zapytań na minutę na adres. Limity logowania i rejestracji zostają osobne.
- Twój wpis z 4.09 (konto Macix) cytował Konrada i pokazuje dziś „Cytowany wpis nie jest już dostępny” na górze `/feed`. Usuń go, jeśli przeszkadza.
- Zlecenie „Marketing” (HydroSpark, od sierpnia): anulować i opisać od nowa, opublikowanego nie da się edytować. Do tego 3–5 prawdziwych zleceń
  (szablony: `docs/szkice/zlecenia-hydrospark/README.md`).
- Sprawdzenie trzech szkiców poradników (`docs/szkice/poradniki/`) — treść branżowa, publikacja pod jego nazwiskiem.
- Wiersz `portal-staging` w `/root/docs/LIDERZY.md` nadal mówi „zamrożony” (zmienia go Lider VPS albo Maciej).
- Search Console: wpis DNS jest; czy zgłoszona `sitemap.xml`?
- Czy pytania mają dać się zapisywać na półkę „Zapisane”? Dziś zakładka obejmuje tylko wpisy.
- Gałęzie do zamknięcia na GitHubie: `claude/agitated-rubin-da3bd4`, `v17-portal-tozsamosc`, `claude/focused-shirley-01366f`,
  `claude/v17-p3-kod-849bb3`, `claude/modest-engelbart-3e7137`.
