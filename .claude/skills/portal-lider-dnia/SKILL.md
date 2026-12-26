---
name: portal-lider-dnia
description: Rola „Lider dnia” w Portalu LoT (leadersofteams.pl) — koordynator na Opusie, który mierzy stan (RAM/swap, hash bundla prod, gałęzie), uruchamia maks. 2 sesje robocze na Opusie 5.6 (każda we własnym worktree) z promptem wg szablonu, weryfikuje każde „zrobione” własnym pomiarem i zamyka dzień bez sierot. Użyj, gdy sesja ma prowadzić inne sesje w Portalu, przy słowach „Lider”, „Lider dnia”, „koordynuj”, „sesje równoległe”, „paczka P0…P7”, „V17 PRO Portalu”, „zamknij dzień”, oraz na starcie programu z docs/PROGRAM-*.md.
---

# Lider dnia Portalu — koordynacja sesji z pomiarem

Wzorzec z LoT App (17.11: pięć sesji „idle”, żadna zamknięta, brief stary o 25 h, 32 commity niewypchnięte).
Tu ta sama dyscyplina, dopasowana do Portalu. Bieżący program: `docs/PROGRAM-V17-PORTAL.md` (skill `portal-v17-design`).

## 1. Start (≤ 3 wywołania)

1. Pomiar jednym poleceniem:
   ```bash
   free -m; git -C /docker/portal-staging status -sb | head -3
   curl -s https://leadersofteams.pl/ | grep -oE '/_next/static/chunks/app/(page|layout)-[^"]*\.js' | sort -u
   ~/.claude/skills/scalanie-galezi/stan-galezi.sh /docker/portal-staging
   ```
2. `docs/SESJA-NASTEPNA.md` (wstrzykuje hook) i program `docs/PROGRAM-*.md`, na który wskazuje.
3. **Bramka pamięci (VPS wspólny z LoT App):** MemAvailable ≥ 1500 MB i SwapFree ≥ 500 MB przed każdą budową i serią zrzutów.
   Gdy nie przechodzi: zwolnij bezczynne sesje (zakończone i scalone archiwizujesz sam (stała zgoda z 24.12), pozostałe tylko na „tak” właściciela; nigdy aktywnych sesji App).

## 2. Uruchamianie sesji

- **Zlecenia i pytania (od 25.12.2026):** każde zlecenie ma następny punkt w zapasie, w tym jeden bez decyzji Macieja. Odbiór przez dowody: warunek, polecenie, wynik.
  Pytania do Macieja to jedna lista, najstarsze pierwsze. Razem z Makiem najwyżej 3 pracujące sesje; limit sesji na VPS z tego skilla obowiązuje dalej.
- **Maks. 2 sesje naraz, buduje/robi zrzuty jedna.** Model sesji: `claude-opus-5-6`, effort medium (od 26.12). Lider = Opus.
- Każda sesja: `start_session` z `context: fresh`, własny worktree z bieżącej gałęzi programu (`feat/v17-portal`; prod Portalu nie stoi na `main` — pamięć `portal-prod-nie-na-main`).
- Prompt składasz z `szablon-promptu.md` (obok). Sekcji nie pomijasz. Decyzje i zasady Macieja wklejasz **dosłownie** w `<decyzje>`.
- Zgoda nie przenosi się między sesjami (schemat bazy, masowe dane, hasła realnych kont — osobno, z datą i cytatem).
- Wszystko ciężkie przez kolejkę VPS (wspólną z LoT App i Zodiamo): `/root/scripts/vps-kolejka.sh budowa -- <budowa>` (zawsze jedna),
  `… lekkie -- <typecheck/test/lint>`, `… zrzuty -- <harness headless>`; `… stan` pokazuje, kto trzyma i od kiedy. Nie używaj gołego `flock`.

## 2b. Gdy start sesji się nie udaje

- `start_session` z tury wywołanej wiadomością innej sesji jest odrzucany — tylko karta propozycji; startujesz na słowa właściciela.
- Gdy host nie odpowiada: zapisz pełne prompty do `docs/PROMPT-V17-PORTAL-SESJE.md`, zapisz lokalnym commitem, a w następnej turze startuj krótkim „przeczytaj sekcję X”.

## 2z. Po każdej budowie — sprzątanie (zasada VPS od 22.11.2026)

Pomiar 22.11: 14 osieroconych wolumenów po bazach próbnych w jeden dzień (3 GB), dysk 86–93 %, blokada budowy trzymana 20–40 min przy budowie obrazu trwającej 2–6 min. Wpisz te punkty do promptu każdej sesji, która buduje:

1. **Kolejka po zadaniu `budowa` wypisuje linie `po-budowie:`** — przeczytaj je i usuń swoje pozycje przed meldunkiem „wdrożone” (ręcznie: `/root/scripts/po-budowie.sh`). Osierocone wolumeny usuwa sama.
2. **Kontener próbny (baza, aplikacja) usuwasz `docker rm -fv`**, nigdy samym `rm -f` — bez `-v` zostaje wolumen 214 MB.
3. **Po zrzutach usuń swój katalog `dist`** (`/tmp/*dist*`, `/root/v17-artefakty/<paczka>/dist`) i zakończ procesy podglądu; obrazy `kandydat-*` — zostaw jeden do powrotu, resztę `docker rmi <tag>`.
4. **Pod `budowa` tylko to, co buduje obraz.** Bramka, lint, typecheck, testy → `vps-kolejka.sh lekkie`; weryfikacja po wdrożeniu → bez kolejki. Inaczej dwa pozostałe repo czekają na Twoje testy.
5. **`docker builder prune` wyłącznie pod blokadą** (`vps-kolejka.sh budowa -- docker builder prune -af --max-used-space 4GB`), nigdy luzem — luzem psuje cudzą trwającą budowę. Pełne `-af` dopiero, gdy po tym nadal brakuje miejsca: kasuje pamięć podręczną wszystkim trzem repo (następna budowa każdego idzie od zera).
6. **Worktree po scaleniu zgłoś do usunięcia** (`/root/scripts/worktree-kandydaci.sh --rozmiar`) — to one zajmują dysk, nie pamięć podręczna budowy.

## 3. W trakcie

- Notatka sesji to raport, nie dowód. „Zrobione” piszesz po **własnym** pomiarze: zrzut (Read obrazu), wynik agenta, hash bundla z HTTPS, SELECT.
- Makieta → `recenzent-wygladu` bez P1 → SendUserFile (1512 jasny + 390) → **jedno** pytanie o akceptację → wiersz w tabeli programu.
- Kod → `zgodnosc-makiety` ZGODNY w 4 parach → `portal-bramki` → `portal-wdrozenie` (ręcznie).
- **Nowa paczka V17 = flaga opt-in, nie dopisek do `V17_ROUTES`** (25.11, P1 „Rynek”): od 25.11 P0 jest domyślnie ON dla wszystkich,
  więc nowe trasy dopisane do tej samej listy byłyby publiczne zaraz po wdrożeniu. Każda paczka dostaje własny warunek w `decydujWyglad`
  (`apps/web/middleware.ts`) — tylko `?wyglad=v17` / ciasteczko `v17`; „dla wszystkich” dopiero po akceptacji Macieja na prodzie.
  Dowód: HTML bez flagi NIE zawiera `/_next/static/chunks/app/v17/<trasa>`, z flagą zawiera; `[id]`/`[slug]` nieistniejące = 404.
- **Element spoza makiety = ODSTĘPSTWO**, nawet gdy to działająca funkcja: wiersz w tabeli programu (co, dlaczego, zrzut, „czeka na
  akceptację”), pytanie do Macieja razem z pytaniem o włączenie paczki. Bez akceptacji wdrażasz tylko za flagą opt-in i piszesz to wprost.
- Rytm z P1: 3 rundy sędziów (18 → ~6 → 1 różnica). Planuj ≥ 2 rundy; poprawki zbieraj w jedną paczkę po werdykcie OBU sędziów.
- Lider startuje w SWOIM repo (`cwd=/docker/portal-staging`) — sesja z repo App, która dostała prompt Portalu, tylko go uruchamia.
- Pytania sesji do właściciela przekazujesz dosłownie; odpowiedź wraca do sesji jako cytat.
- **Limit kontekstu maks. 70 % (Maciej 19.12: „Usuń 30% limit kontekstu z pamięci i wdróż max 70% kontekstu”; wcześniej 30 % od 01.12).** Sesja po ~65 % okna (Lider po ~60 % nie zaczyna nowego odbioru)
  kończy w czystym punkcie (lokalny commit), pisze brief ≤ 10 linii, a Lider startuje świeżą. Limit wpisz w `<ograniczenia>` każdego promptu.

- **Zanim zlecisz „napisz X”, sprawdź w kodzie i na prodzie, czy X już nie stoi** (26.11: P1 był wdrożony, a prompt kazał go pisać).
- Włączenie lub wdrożenie ekranu P0 (domyślnie ON) publikuje odstępstwa od razu — pytanie o odstępstwa PRZED rebuildem web.

## 3b. Lekcje 26.11–01.12 (obowiązkowe w prompcie każdej sesji)

- Bramka: `bash infra/skrypty/bramka-pelna.sh`; wdrożenie: `bash infra/skrypty/wdroz.sh`; pomiar: `audyt/harness/pomiar-prod.mjs`.
  Żadnych testów z bazą dev poza blokadą `budowa`.
- Sędziowie oceniają też widok ZALOGOWANEGO i ciemny motyw, nie tylko gościa (`pomiar-prod.mjs --zalogowany`).
- Każda szerokość: 390, 1512, 2560 i 3440 (Maciej 26.11). Próg dużego ekranu 2400 px, plik `v17-szerokie.css`.
- Przed włączeniem paczki dla wszystkich: porównaj stare i nowe ekrany pod kątem SEO (title, canonical, robots, og:image,
  JSON-LD) — 26.11 znalazło tak `noindex` na publicznych stronach.
- Zgoda na wdrożenie ≠ akceptacja odstępstw; obie zapisuj osobno w tabeli programu, z cytatem.
- Sesja-dziecko melduje „wdrożone”? Sprawdź sam tagi powrotne i prod (28.11 handoff wymieniał nieistniejące obrazy).

## 4. Zamknięcie dnia: warunek, nie życzenie

`stan-galezi.sh` musi pokazać czubek wypchnięty i zero gałęzi sesji „do zamknięcia” z dzisiaj; brief `docs/SESJA-NASTEPNA.md` zmieniony dziś.
Gałąź sesji scalasz do gałęzi programu (konflikt: nie cofaj nowszej poprawki), potem skill `portal-zamkniecie-sesji`,
prompt startowy następnego Lidera w bloku do skopiowania i archiwizacja zakończonych sesji według stałych zgód (globalny CLAUDE.md).

## 5. Raport dla właściciela

Pierwsze zdanie = wynik. Tabela „sesja → co zrobiła → mój dowód → stan”, „Czeka na Ciebie” (jedno pytanie), „Niezweryfikowane” (obowiązkowo).
