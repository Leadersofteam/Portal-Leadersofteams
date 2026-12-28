# Miny — pułapki, które w tym repo już kosztowały czas

Nie teoretyczne. Każda pozycja wydarzyła się naprawdę i jest opisana tak, żeby dało się ją
rozpoznać **po objawie**, zanim się zdiagnozuje przyczynę.

---

## 08.12 — łatki zależności

### `pnpm update <paczka>` nie łata, gdy rodzic PRZYPINA wersję

**Objaw:** po `pnpm update -r effect deepmerge-ts ws` audit dalej pokazuje te same wersje. **Przyczyna:** `@prisma/config@6.19.3` ma
`effect: "3.21.0"` i `deepmerge-ts: "7.1.5"` bez `^`; `engine.io-client` w web trzyma `ws ~8.21`. **Rada:** `npm view <rodzic>@<wersja> dependencies`,
potem `pnpm.overrides` z widełkami `>=poprawka <następny-major` w głównym `package.json` + uzasadnienie w commicie (JSON nie ma komentarzy).
Tak samo `next` (do 15.5.29 włącznie) przypina `postcss: 8.4.31` — nowszy next 15.5.x nie pomoże; od 08.12 override `postcss >=8.5.18 <9`.
Podnosząc next, sprawdź, czy override nadal potrzebny (`npm view next@<wersja> dependencies.postcss`).

## 01.12 — audyt P2 i włączenie dla wszystkich

- **`.v17 .odp` (formularze Rynku: `margin-top:18px; display:grid`) łapał też `.akcja.odp` — ikonę komentarza w strumieniu.** Zsuwała się o 9 px
  względem reszty akcji; wyłapał ją recenzent na zrzucie, nie test. Nazwy klas z krótkim, „naturalnym” słowem (`odp`, `st`, `d`) są wspólne
  dla wszystkich plików CSS V17 — dopisując selektor sprawdź `grep -n "\.odp\b" app/styles/`.
- **`wdroz.sh` z worktree nie przejdzie bez trzech plików spoza gita:** `infra/.env`, `infra/.env.prod`, `infra/prod.override.yml` (leżą tylko
  w `/docker/portal-staging/infra`). Każda próba pali tag powrotny i 2× budowę. Podlinkuj `ln -s` PRZED wdrożeniem i usuń po.
- **e2e przy PSI cpu ~90 % daje fałszywe czerwone:** 23 testy padły na timeoutach 90 s (strony ładują się minutami), szybkie zielone. Nie
  poprawiaj kodu — poczekaj na `/proc/pressure/cpu` avg60 < 60 % i powtórz zawężone do padłych plików (`bash infra/e2e.sh e2e/a.spec.ts …`).
  Pojedynczy `v17-routing.spec.ts:137` padał też pierwszy raz po spadku obciążenia (zimna kompilacja) i przeszedł przy powtórzeniu.
- Harness `audyt/harness/audyt-p2-prod.mjs` porównywał motyw sam ze sobą (zawsze zielony) — naprawione; dochodzi ciemny na 2560/3440.
  4 zrzuty 404 w pierwszym przebiegu = okno wdrożenia innej sesji, nie błąd tras.
  ⚠️ 02.12: id wpisu dla harnessu bierz z linku `/wpisy/…` na `/feed`, nie z `social_posts` — wpis spoza strumienia daje 404 (zrzut „wpis” był stroną 404).

## 01.12 — paczka V17 P2

- **`vps-kolejka budowa` bez `docker build` staje się „lekkie”** — `bramka-pelna.sh` nie wyklucza się wtedy z inną bramką ani
  skryptem na bazie dev. Bramki uzgadniaj; skrypty zrzutów stawiaj na WŁASNYCH kontenerach (`audyt/harness/v17-p2-app-zrzuty.sh`).
- **`initials()` pomija słowa od małej litery** — monogram „H c” dawał „H”; skrót podawaj wielkimi literami.
- **`v17-szerokie.css` ładuje się po arkuszu paczki** i przy równej specyficzności wygrywa: u zalogowanego na 2560 prawa kolumna
  rozjeżdżała stronę. Duży ekran mierz też zalogowanym (goście tego nie widzą).
- **`og:image` podany adresem traci wymiary, typ i opis** — użyj `lib/og-obraz.ts`. `h1` w `loading.tsx` daje dwa `h1` w HTML.
- **Pomiar prod zalogowanym kontem po wielu trasach dostaje 429**, a wtedy `DELETE /me` na końcu też — zwolnij tempo i ponawiaj.

## Weryfikacja i testy

### „Backend gotowy" ≠ „funkcja działa"

Poczta była odhaczona jako zrobiona na podstawie logu `mail.sent`. Nikt nie kliknął linku.
Okazało się, że **nie istniały ani `/weryfikacja`, ani `/reset-hasla`**, a `/logowanie`
nie miało nawet linku „nie pamiętam hasła". Reset hasła — zamknięty jako bloker pierwszej
mili — był martwy przez tydzień.

**Zasada:** jeśli funkcja ma ścieżkę użytkownika, PRZEJDŹ JĄ. Nie sprawdzaj samego API.

### Zielony test przez POMINIĘCIE

Testy integracyjne mają `describe.skipIf(!hasInfra)`. Bez `DATABASE_URL`/`REDIS_URL` cała
suita świeci na zielono, nie sprawdzając niczego. **Patrz na liczbę wykonanych testów**
(stan 2026-08-14: 170 API + 15 e2e), nie na kolor.

Wariant tej samej miny: test anty-MLM był zielony, bo jego ścieżka **nie zawierała** nowej
funkcji. Strażnik strzeże wyłącznie tego, przez co realnie przeszedł — skill `portal-anty-mlm`.

### Sukces „przez nieobecność" w e2e

Helper `submitReview` uznawał sukces po ZNIKNIĘCIU pola oceny, a element w trakcie nawigacji
też jest ukryty. Meldował sukces bez wysłania oceny, a test padał kilka kroków dalej,
w miejscu niezwiązanym z przyczyną. **Kotwicz na pozytywnym śladzie i lokatorem, nie tekstem.**

### Lawina czerwonych testów = sierota na porcie

Zanim zaczniesz czytać kod: `ss -ltnp | grep :3000`. Proces `next-server` przeżywa
`pkill -f "next start"` — trzeba zabić po PID. Testy przeciwko poprzedniemu buildowi
objawiają się niezrozumiałymi błędami w losowych miejscach.

### `waitFor` nie odświeży strony renderowanej na serwerze

Powiadomienie powstaje dopiero, gdy worker przetworzy zdarzenie. `page.goto()` + `waitFor()`
na element nigdy go nie zobaczy: strona jest już wczytana, a Next nie dociągnie nowego
rekordu sam. **Ponawiaj WEJŚCIE (`goto` w pętli), nie czekaj na element.** Objaw: funkcja
działa (rekord jest w bazie, worker zalogował „Zdarzenie przetworzone"), a test/skrypt
uparcie melduje brak.

### `waitForURL(/regex/)` dopasowuje TAKŻE bieżący adres

`waitForURL(/\/grupy\/[a-z0-9]+$/)` po kliknięciu na `/grupy/nowa` przechodzi natychmiast —
bo `nowa` też pasuje do wzorca. Skrypt jedzie dalej z adresem formularza zamiast adresu
utworzonego zasobu i wywala się kilka kroków później, w niezwiązanym miejscu. Wykluczaj
stronę startową wprost (predykat zamiast wyrażenia regularnego).

### `.first()` na liście, w której akcja zmienia liczbę kontrolek

Po awansie drugiej osoby na moderatora obie mają przycisk „Odbierz moderację", a `.first()`
to wiersz WŁASNY — kliknięcie odbierało uprawnienia sobie i sekcja znikała ze strony.
Celuj w wiersz (`locator('.list-row').filter({ hasText: nazwa })`), nie w „pierwszy taki
przycisk na stronie". Przy okazji: to był sygnał, że akcja na własnym wierszu potrzebuje
innej nazwy i potwierdzenia — dziś nazywa się „Zrezygnuj z moderacji".

### Tryb strict Playwrighta

„Zaloguj się" występuje w nagłówku, treści i stopce naraz. Zawężaj do
`page.getByRole('main')`, inaczej lokator łamie się na trzech dopasowaniach.

---

### `notFound()` pod `loading.tsx` zwraca 200, nie 404

`/zlecenia/<id>`, `/liderzy/<id>`, `/uslugi/<id>` usuniętego rekordu dawały stronę „nie znalezione"
z kodem **200** (zmierzone 22.10 i 25.11). Przyczyna: `loading.tsx` NAD stroną szczegółów włącza streaming —
nagłówki 200 wychodzą przed `notFound()`. Winny był też **główny `app/loading.tsx`** (od 11.08), który
przykrywał wszystkie 18 stron z `notFound()`. Uwaga: porównanie z `/pytania/<id>` było mylące — taka trasa
w ogóle nie istnieje, 404 brało się z braku trasy. **Naprawa 25.11:** główny `loading.tsx` usunięty, szkielety
list w grupach `app/{zlecenia,liderzy,uslugi,grupy}/(lista)/loading.tsx`. Nowy `loading.tsx` kładź wyłącznie
obok `page.tsx` listy, nigdy w segmencie, który ma pod sobą `[id]`/`[slug]`.
**Sprawdzając usunięcie danych, patrz na API (`api.leadersofteams.pl/orders/<id>` → 404), nie na kod strony.**

## Infrastruktura

### Deploy prod BEZ `--env-file .env.prod` podmienia środowisko wszystkim kontenerom

(20.08) Wywołanie `docker compose -p portal-prod -f … up -d` spoza `infra/` i bez
`--env-file .env.prod` NIE kończy się błędem: compose bierze domyślne `infra/.env` (dev),
uznaje, że konfiguracja się zmieniła, i PRZETWARZA wszystkie kontenery — łącznie z mysql.
API wstaje z poświadczeniami dev do bazy prod → `unhealthy`, produkcja leży do czasu
poprawnego wywołania (dane w wolumenie nietknięte). **Komendy wdrożenia kopiuj ze skilla
`portal-wdrozenie` co do znaku — z `cd /docker/portal-staging/infra` i `--env-file` włącznie.**

**Objaw:** `run --rm migrate` kończy się „provide valid database credentials", choć nic
w bazie się nie zmieniało; `mysql` ma nagle status „Up X seconds".

### Dwa `next build` naraz — czyj który? (05.09, PL0/PL1)

Przy load 7 i 1 GB wolnej pamięci `ps` pokazał dwa `next build`: jeden w
`/app/apps/web`, drugi z jest-workerami `next@15.0.0_@playwright+test@1.59.1`.
Uznałem, że ten z `/app/apps/web` jest mój (Portal ma `apps/web`), ubiłem
„swojego" klienta compose i czekałem, aż tamten skończy. Oba wnioski były błędne:
Portal buduje web w **`/repo/apps/web`** (WORKDIR etapu `build` w `Dockerfile.web`),
a jego wersje w ścieżkach procesów to `next@15.5.20_@playwright+test@1.61.1`
(pnpm-lock). Build w `/app` z `15.0.0` należał do innego projektu (ten sam układ
monorepo). Do tego `kill` trafił we wrapper `bash -c`, a `docker compose … build`
i `docker-buildx bake` żyły dalej — budowa Portalu w ogóle nie stanęła, zgubił
się tylko plik z kodem wyjścia.

**Zasady:** (1) czyja budowa — poznasz po WORKDIR z Dockerfile'a i po wersji
z lockfile'a w ścieżce procesu, nie po `apps/web`; (2) po `kill` sprawdź
`ps -eo pid,args | grep "[d]ocker compose"` — wrapper to nie klient;
(3) czekaj na PID klienta compose, nie na plik-marker zapisywany przez wrapper.

Dopisek z tej samej sesji: `ps -eo pid,args | grep "[n]ext build" | grep /docker/portal-staging | … kill`
zabiło **własną powłokę** (exit 144) — linia poleceń narzędzia zawiera oba wzorce, więc
`grep` trafił w siebie. Filtruj po ścieżce binarki (`[n]ext/dist/bin/next build`), której
w Twojej komendzie literalnie nie ma, albo wyklucz `$$`.

### Strona ISR prerenderowana przy `next build` BEZ API zamraża pusty stan (05.09, PL3)

`next build` prerenderuje strony statyczne (`○`) w czasie budowy, a wtedy API nie działa
(`fetch failed … ECONNREFUSED` w logu builda — wygląda jak szum, nie jest). `publicApi()`
łapie błąd i zwraca `null`, strona renderuje uczciwy stan „nie udało się wczytać" — i TEN
HTML trafia do obrazu. Po wdrożeniu ISR serwuje go przez cały `revalidate` (300 s), potem
odświeża. Objaw: e2e `/droga` widziało 0 szczebli przy działającym API; na produkcji
każdy deploy dawałby 5 minut pustej strony. **Zasada:** strona statyczna zależna od API
MUSI mieć zapas danych na czas builda (lustro w `lib/`, jak `LEVEL_RULES_FALLBACK`)
albo być dynamiczna. Landing przeżył to tylko dlatego, że jego sekcja Liderów znika, gdy pusto.
**Dwie odmiany z PL4:** (a) `generateStaticParams` z zapasem slugów, ale strona bez danych
branży robiła `notFound()` → 404 zamrożone na 5 min; poprawnie: bez API zwróć `[]`, strony
powstaną na żądanie. (b) `sitemap.ts` z `revalidate` prerenderował się bez API → godzinę
po wdrożeniu same wpisy statyczne; poprawnie: `dynamic = 'force-dynamic'` + cache na fetchu.

### Konfiguracja segmentu Next musi być LITERAŁEM (05.09, PL4)

`export const revalidate = HUB_REVALIDATE;` (stała z importu) wywraca `next build` komunikatem
„Next.js can't recognize the exported `config` field in route …" — Next czyta `revalidate`,
`dynamic`, `dynamicParams` statycznie, bez wykonywania modułu. Zawsze literał
(`export const revalidate = 300;`), a wspólną wartość trzymaj w komentarzu, nie w stałej.
Typecheck i lint tego nie łapią — dopiero build.

### Obraz produkcyjny buduj z worktree, gdy drzewo główne żyje (05.09)

Kontekst `docker compose build` to snapshot katalogu repo W CHWILI STARTU budowy. Gdy w tym
samym drzewie piszesz już kolejny sprint, do obrazu wchodzi pół-gotowy kod. Wzorzec z PL4/PL5:
`git worktree add --detach /docker/portal-staging-build <commit>`, skopiuj `infra/.env`,
`infra/.env.prod`, `infra/*.override.yml` (nieśledzone!) i buduj z `/docker/portal-staging-build/infra`
tym samym poleceniem ze skilla `portal-wdrozenie` (nazwy obrazów są te same). Przed kolejnym
wdrożeniem: `git -C /docker/portal-staging-build checkout --detach <nowy-commit>`.

### Nazwa `api` jest DWUZNACZNA na tym serwerze

Staging i produkcja dzielą sieć Traefika `n8n_default`, a compose nadaje każdej usłudze alias
równy jej nazwie. `portal-staging-web` rozwiązywał `api` na kontener **produkcyjny** —
staging pokazywał dane produkcji, a każda weryfikacja „na stagingu" mogła być weryfikacją
produkcji. Naprawione aliasem `api-staging`.

**Objaw:** dane są w bazie, API je zwraca, a strona pokazuje pustkę.

### `API_INTERNAL_URL` jest zapiekany w buildzie

Cel rewrite'u `/api/*` siedzi w `routes-manifest.json`. Zmiana samego env poprawia wyłącznie
SSR — ruch z komponentów klienckich nadal idzie pod stary adres. To samo dotyczy każdej
zmiennej `NEXT_PUBLIC_*`. **Wymagany `docker compose build web`.**

### Pliki zapisane do wolumenu spoza kontenera są root-owned

API działa jako `node` → EACCES i **500 przy każdym uploadzie**, przy działającej reszcie
Portalu. Zdarzyło się po seedzie z hosta. Po każdej takiej operacji:
`docker exec -u root portal-prod-api-1 chown -R node:node /app/uploads`.
Kontrola: pole `uploads` w `/healthz`.

### `run --rm migrate` to OSOBNY krok

Usługa stoi za `profiles: [tools]` i nie startuje sama. Objaw pominięcia: `P2022 column
does not exist` w logach api po wdrożeniu.

### Sonda kontenera liczona jako odsłona

Healthcheck `web` uderzał w `/` co 15 s i **był liczony jako wejście użytkownika**:
na produkcji `/` miało **3926 odsłon na dobę**, a każda inna strona 2–3. Filtr botów
w middleware go nie odsiewał, bo `fetch` z Node przedstawia się jako `node`, a nie jako
crawler. **Objaw:** jedna strona ma trzycyfrową przewagę nad wszystkimi pozostałymi,
a liczba dzieli się mniej więcej przez interwał sondy (86 400 / 15 = 5760).

Sonda celuje dziś w `/healthz`, **wykluczone z matchera middleware** — nie z białej listy
ścieżek, bo wtedy kłamstwo przeniosłoby się z `/` na wiadro `/inne`. Trasa jest
`force-dynamic`: statyczna odpowiedź dowodziłaby tylko, że serwer oddaje plik, a poprzednia
sonda dowodziła, że Next RENDERUJE.

### Plik w `public/` przesłania trasę z `app/`

`apps/web/public/robots.txt` (trzy linijki sprzed Sprintu G1) wygrywał z generowanym
`app/robots.ts` — Next serwuje statyki przed trasami. Przez miesiąc produkcja twierdziła
co innego niż kod: `/logowanie` i `/rejestracja` NIE były wyłączone z indeksacji, a linia
`Sitemap:` nigdy nie trafiła do crawlerów, choć cała praca nad odkrywalnością zakładała,
że trafia. **Objaw:** `robots.txt` z produkcji ma „User-agent" małą literą (tak pisze
człowiek) i **nie ma linii `Host:` ani `Sitemap:`** — generator Next zawsze je dokłada
i pisze „User-Agent". Pilnuje tego test w `shared/web-contract.test.ts`.

### Cicha śmierć workera

Zdarzenie bez konsumenta kończy się „sukcesem", więc objawem jest CISZA: wpisy nie pojawiają
się w feedzie, powiadomienia nie przychodzą, punkty nie dojrzewają — a `docker ps` pokazuje
„Up". Dlatego istnieje puls (`worker.alive` w `/healthz`) odnawiany **tylko gdy obraca się
pętla dispatchera**, więc łapie też workera żywego, ale zakleszczonego.

### `tsx` nie istnieje w obrazie produkcyjnym

Obraz to `pnpm --prod deploy`. Skrypty jednorazowe (seed) uruchamiaj z repo na hoście,
celując w IP kontenera bazy.

---

## Baza

### `prisma migrate dev` nie działa (brak TTY)

Generuj przez `migrate diff --script` **do pliku POZA katalogiem migracji**. Pusty plik
w `migrations/` blokuje sam siebie (`1065 Query was empty`) i wszystkie kolejne migracje;
naprawa przez `migrate resolve --rolled-back`.

### MySQL trzyma ENUM jako liczbę porządkową

Nowe wartości **wyłącznie na końcu** listy. Wstawienie w środek po cichu przemapuje
istniejące wiersze — bez błędu i bez ostrzeżenia. Czytaj wygenerowany `ALTER … MODIFY … ENUM`
oczami przed commitem.

### Baza dev jest współdzielona i akumuluje resztki

Test szukający „pierwszego pasującego rekordu" prędzej czy później trafi na resztkę po
przerwanym przebiegu. Zawężaj do własnego przebiegu (`const run = Date.now()`) i sprzątaj.

### Rola użytkownika jest zamrożona w migawce sesji

`UPDATE users SET role='MODERATOR'` **nie działa**, dopóki ta osoba się nie przeloguje —
do tego czasu widzi 403. Kosztowało 5 czerwonych testów, zanim przyczyna stała się jasna.

---

## Kod i UI

### Flaga V17: nowa paczka NIE idzie do `V17_ROUTES` (25.11)

P0 jest domyślnie ON dla wszystkich — każda trasa dopisana do `V17_ROUTES` staje się publiczna w chwili wdrożenia.
Paczka przed akceptacją Macieja na prodzie idzie do osobnej listy opt-in (`V17_P1_ROUTES` w `apps/web/lib/v17-routing.ts`)
i do testu `e2e/v17-routing.spec.ts`. Skutek uboczny opt-in: kto ma ciasteczko `lot_wyglad=v17`, widzi też P1.

### Subagent w worktree: symlink `node_modules` trafia do gita, sędzia pomija pary (25.11)

`.gitignore` miał `node_modules/` (z ukośnikiem = tylko katalog) — symlink z worktree wszedł w commit i po scaleniu
podmienił `packages/contracts/node_modules` (typecheck: „Cannot find module zod”). Wzorzec jest już bez ukośnika;
po scaleniu z worktree i tak `pnpm install --offline`. Agent `zgodnosc-makiety` przy 8 parach potrafi otworzyć 4–6 —
w prompcie żądaj „otwórz KAŻDY obraz” i werdyktu na każdą parę. Zrzuty z `next dev` mają znaczek „N” na dolnym pasku — rób z buildu.

### Zrzut ekranu widzi więcej niż test

Złapane wyłącznie na zrzucie, przy zielonych testach: odwrócona szyna postępu, monospace
w kompozytorze (`textarea` poza `.field` nie dziedziczy fontu), obcięty link przez `truncate`
na 390 px, łamiący się uchwyt w karcie cytatu, błąd gramatyczny „na Portalu od 3 miesiące".
`innerText` nie widzi obcięcia przez CSS.

### Skrót `background` kontra późniejsza warstwa stylów

`globals.css` ustawiał wypełnienie przycisku skrótem `background: linear-gradient(…)`,
a warstwa `climb.css` dokładała „połysk" regułą `.btn:not(.secondary) { background-image: … }`
o **wyższej swoistości**. `background-image` skasował obrazek ze skrótu, a skrót wcześniej
wyzerował `background-color` — więc **KAŻDY główny przycisk Portalu był przezroczysty**
(zmierzone: `rgba(0, 0, 0, 0)`). „Filtruj", „Utwórz konto" i „Zaloguj się" renderowały się
jako sam biały napis. Nikt tego nie zgłosił, bo biały tekst na ciemnym tle nadal się czyta.

**Zasada:** wypełnienie trzymaj w zmiennej (`--btn-fill`) i dokładaj efekty JAKO KOLEJNĄ
WARSTWĘ (`background-image: shine, var(--btn-fill)`), nigdy zamiast poprzedniej. Dodatkowo
ustaw `background-color` jako siatkę bezpieczeństwa. **Objaw:** przycisk wygląda jak zwykły
pogrubiony tekst. Sprawdzenie to jedna linia w konsoli — `getComputedStyle(el).backgroundColor` —
i tylko zrzut albo pomiar to złapie, żaden test.

### `const` nie jest hoistowany

`SOCIAL_POST_MAX_IMAGES` było zdefiniowane niżej niż jego pierwsze użycie w tym samym module
kontraktów — schemat wywracał moduł na starcie. Stałe współdzielone trzymaj w sekcji wspólnej,
na górze pliku.

### Lista rodzajów plików w trzech miejscach

`FileKind` (Prisma), `fileKindSchema` (kontrakty) i `KINDS` (trasa uploadu) muszą iść w parze.
Rozjazd objawia się **400 przy uploadzie mimo poprawnie zmigrowanej bazy**.

### Latencja sieci a progi czasowe

Bramka anty-bot odrzucała `TOO_FAST`, bo klient odliczał minimalny czas wypełniania formularza
od **wysłania** żądania o wyzwanie, a serwer od jego **utworzenia** — o całą latencję później.
Progi czasowe licz od momentu, który obie strony widzą tak samo.

### `crypto.subtle` nie istnieje poza bezpiecznym kontekstem

`about:blank` wywala się na `undefined`. HTTPS, `127.0.0.1` i `localhost` są OK.

### FormData i `content-type`

Nie ustawiaj ręcznie `content-type` przy `FormData` — przeglądarka MUSI sama dodać granicę
multipart, inaczej upload psuje się po cichu. `apiFetch` już to obsługuje.

---

## Produkt

### Konta testowe liczone jako realni użytkownicy

Raport „3 realne konta na produkcji" był nieprawdą — wszystkie trzy zostały po poprzednich
sesjach. **Sprzątaj po sobie** i przed policzeniem użytkowników sprawdź domeny adresów.

### Trasa API bez wejścia w interfejsie

`POST /groups` istniała od Sprintu 4 z pełną bramką poziomu 2 i testami — i przez cztery
sprinty NIE MIAŁA w całej aplikacji ani jednego linku. Grupę dało się założyć wyłącznie
curl-em, więc na produkcji były same grupy systemowe z seeda: bez założyciela, czyli bez
ani jednego moderatora. **Nowa trasa bez wejścia w UI to funkcja, której nie ma.**
Ten sam wzorzec co martwy reset hasła — tylko cichszy, bo nikt nie dostaje 404.

**Od S18 pilnuje tego test:** `shared/web-contract.test.ts` porównuje trasy z
`modules/*/routes.ts` z literałami ścieżek w `apps/web`. Przy pierwszym uruchomieniu
znalazł SZEŚĆ martwych tras — cztery znane (`/me/export`, `DELETE /me`, `/me/favorites`,
`/me/social`) i **dwie, o których nikt nie wiedział**: `POST /offers/:id/withdraw`
(złożonej oferty nie dało się wycofać) oraz `PATCH /listings/:id` (opublikowanej usługi
nie da się edytować — otwarte, w S21). Dopisując wyjątek, dopisz też uzasadnienie:
test wywala się na wyjątku wskazującym trasę, która już nie istnieje.

### Dokumentacja bywa za kodem

W jednej sesji trzy razy: „digest do zrobienia" (był), „ślad zaufania na kartach do zrobienia"
(był), „kod anty-bota gotowy, brakuje kluczy" (klucz nie miał jak trafić do obrazu).
**Potwierdzaj w kodzie, nie w docs** — również listy „✅".

### Zdublowany Content-Type daje 415 przy zielonych testach (19.08)

`apiFetch` sam ustawia `content-type: application/json`, gdy jest body. Komponent, który
dodatkowo przekazał `headers: { 'Content-Type': … }`, tworzył w obiekcie nagłówków DWA
klucze różniące się wielkością liter — fetch skleja je do
`application/json, application/json`, a Fastify odpowiada **415** na każdy POST.
Testy integracyjne były komplet zielone, bo `app.inject` nie idzie przez fetch
przeglądarki. **Nie ustawiaj Content-Type w wywołaniach `apiFetch` — i przechodź ścieżkę
w przeglądarce, nie tylko injectem.**

### Wystawiony dev Redis został realnie przejęty (18.08)

`portal-dev-redis-1` (port 6379 na świat, bez hasła — ryzyko akceptowane przez właściciela)
dostał 18.08 07:03 UTC komendę `SLAVEOF 175.24.232.83:26738` z zewnątrz i stał się repliką
tylko-do-odczytu. Objaw: cała suita testów pada na
`READONLY You can't write against a read only replica` — wygląda jak zepsuty kod, a to
incydent. Diagnoza: `redis-cli info replication` (rola `slave` + obcy `master_host`).
Naprawa: `redis-cli slaveof no one` + sprawdź `config get dir/dbfilename` (atak przez
`CONFIG SET` pisze pliki poza /data) i `docker logs` po `REPLICAOF enabled`.

### Pomiar wydajności na tym VPS kłamie pod obciążeniem (21.08)

Trzy sesje pomiarowe FCP/LCP tego samego builda dały trzy różne obrazy — winne nie były
zmiany w kodzie, tylko **load 6–9 na 2 rdzeniach**: równoległy `next build` innego projektu
i osierocony Chromium Playwrighta żujący CPU od poprzedniego dnia. Statyczny landing
„zwolnił" o 1000 ms bez żadnej zmiany. **Przed pomiarem: `uptime` + `ps aux --sort=-%cpu`;
liczby porównuj z bazą tylko przy niskim load; pierwszy przebieg po deployu odrzucaj
(zimny ISR/cache).** Osobna pułapka: sekwencyjne `await serverApi(...)` w server component
sumują się w TTFB — dwa niezależne zapytania to `Promise.all`, nie dwa awaity
(na /drabince kosztowało to gościa ~150 ms).

### Stagingu po IP nie przetestujesz przeglądarką jako zalogowany (21.08)

Cookie sesji (`lot_sid`) ma flagę `Secure` w buildzie produkcyjnym — przeglądarka
odrzuca je na `http://<IP-kontenera>:3000`, więc formularz logowania „nie działa",
choć API zwraca 200 i set-cookie. Wygląda jak zepsute logowanie, a to kanał
weryfikacji. Ścieżki zalogowane na stagingu testuj przez API z ręcznie niesionym
cookie (`curl -H "cookie: lot_sid=..."` — curl ignoruje Secure; działa też dla
server-rendered stron Next, bo serwer czyta nagłówek bez oglądania flag), albo
w przeglądarce dopiero na produkcyjnym HTTPS.

### Hydracja Reacta zdejmuje DOM wstrzyknięty skryptem inline (21.08, PD4)

Migawka feedu na /offline była budowana skryptem inline przy parsowaniu HTML
(żeby działała bez chunków Reacta). Karty ISTNIAŁY w DOM — a potem hydracja
App Routera odtwarzała drzewo serwerowe i sekcja wracała do pustego stanu.
Najgorsze: **e2e przechodził na zielono**, bo asercje łapały moment sprzed
wyczyszczenia; kłamstwo pokazał dopiero zrzut ze stagingu i pomiar
`children.length` w trzech punktach czasu. Zasady: (1) w drzewie zarządzanym
przez Reacta treść renderuje REACT (klientowy komponent + useEffect), nie
goły skrypt; (2) test „element widoczny" tuż po nawigacji nie dowodzi, że
element PRZEŻYJE hydrację — sprawdź stan także po niej; (3) zasoby, których
strona potrzebuje offline, dokładaj do precache SW parsując realny HTML
(nazwy chunków mają odcisk builda — nie da się ich wpisać na sztywno).
Do kompletu: precache'owany dokument odświeża się TYLKO przy zmianie bajtów
`sw.js` — każda zmiana strony z PRECACHE wymaga podbicia wersji cache
(`lot-v1` → `lot-v2`), inaczej stary HTML zostaje na urządzeniach na zawsze.

### `crypto.subtle` nie istnieje poza bezpiecznym kontekstem — bramka anty-bot milczy (22.08, S19)

Skill `portal-zrzuty` słusznie podpowiada wejście na staging **prosto po IP kontenera**
(`http://172.18.0.x:3000`), bo staging siedzi za basic-auth Traefika. Do zrzutów to
działa. Do **rejestracji nie działa i nie mówi dlaczego**: własna bramka człowieka liczy
proof-of-work przez `crypto.subtle`, a ten jest dostępny wyłącznie w _secure context_ —
HTTPS albo `localhost`/`127.0.0.1`. Goły HTTP po adresie IP secure contextem NIE jest,
więc `prepareHumancheck()` wywala się, `.catch(() => null)` połyka błąd, żądanie idzie
BEZ rozwiązania, a API odpowiada `400` z `humancheck.rejected reason: MISSING`.
Na ekranie widać „Nie udało się potwierdzić, że to nie automat" — czyli **objaw
identyczny z awarią bramki**, choć bramka jest zdrowa.

Rozwiązanie: przekierować port na pętlę zwrotną i wejść przez `127.0.0.1`
(port dowolny — o secure context decyduje HOST, nie numer portu):

```bash
socat TCP-LISTEN:3010,fork,reuseaddr,bind=127.0.0.1 TCP:<IP-kontenera>:3000 &
```

Ta sama mina w drugą stronę: cookie `lot_sid` ma `Secure`, więc po IP nie utrzymasz
sesji (patrz mina wyżej). **Wniosek ogólny: po IP kontenera testuj tylko ścieżki
anonimowe i tylko odczyt.** Wszystko, co dotyka rejestracji, logowania albo WebCrypto —
przez `127.0.0.1` albo produkcyjny HTTPS.

### Motyw zmienia się TYLKO tokenami — i dwa powody, dlaczego (27.08, P2)

Portal ma dwa motywy: ciemny domyślny (`:root`, brak atrybutu) i jasny
(`[data-theme='light']` na `<html>`, ustawiany blokującym skryptem w `layout.tsx`
z `localStorage('lot_theme')`). Dwie zasady, każda z blizną za sobą:

1. **Żadnych nowych reguł stylu „dla jasnego"** — jasny wolno robić wyłącznie
   nadpisaniem tokenów. Nowa reguła na selektorze komponentu to powrót miny
   „skrót `background` kontra późniejsza warstwa" (wszystkie główne przyciski
   były raz przezroczyste). Pilnuje tego zapadka `pnpm -C apps/web lint:tokens`
   (w `pnpm lint`): surowe `rgb()`/hexy poza `:root`/`[data-theme=]` = czerwono.
2. **Boot motywu to mutacja ATRYBUTU, nigdy wstrzykiwanie węzłów** — hydracja
   Reacta zdejmuje DOM dodany skryptem inline (mina PD4), atrybut na `<html>`
   przeżywa. Stąd `suppressHydrationWarning` na `<html>` w layout.tsx.

Do kompletu: przy każdej zmianie wyglądu zrzuty w OBU motywach (cztery komplety:
390/1440 × dark/light); `meta theme-color` synchronizuje boot + `lib/theme.ts`
(wartości muszą zgadzać się z `--bg` obu motywów); obrazy OG i manifest PWA
świadomie zostają ciemne.

### Produkcja NIE stoi na `main` — `main` ma inny schemat i inne logo (21.10)

Prod = `feat/droga-lidera-pl0-pl1` (46 commitów spoza `main`). `git diff <prod>..origin/main -- '**/prisma/**'` NIE jest pusty
(main nie ma 21 linii schematu i `wyprawa-czas.ts`), a scalenie main → prod daje konflikt logo (`logo.tsx`, `icon.svg`, `logo.svg`)
z PR #19. Wdrożenie „czystego main” = cofnięcie schematu i funkcji. Najpierw decyzja właściciela, potem scalenie do gałęzi prod.

### Typecheck pada na usuniętej stronie = stary `.next/types` (21.10)

Po usunięciu `app/szukam-wykonawcy/page.tsx` `pnpm -r typecheck` dawał TS2307 z `.next/types/app/szukam-wykonawcy/page.ts`.
To artefakt poprzedniej budowy (git-ignored), nie kod: `rm -rf apps/web/.next/types` i typecheck jest zielony.

## Scena 3D (2026-10-20)

### Drabinka 3D jest warstwą nad SVG, nie zamiast niego

`components/ui/ladder-scene.tsx` renderuje `LadderArt` ZAWSZE — SVG trzyma miejsce w układzie,
a kanwa kładzie się na nim i gasi go dopiero po pierwszej narysowanej klatce (`data-scene="on"`).
Usunięcie SVG „bo jest scena" dałoby skok układu i pusty hero na każdym urządzeniu bez WebGL.
Silnik (`components/scene/particleField.ts`) to kopia z leadersofteams.com: ~6 kB własnego WebGL,
**zero wywołań sieciowych** (ADR-009) — nie zamieniaj go na three.js z CDN. Zmiana silnika = trzy
kopie (Portal, App, .com) + `FIELD_VERSION`. Kanon kierunku: `docs/KIERUNEK-3D.md`.

### Ścisłe typy tego repo łapią silnik, który przechodzi gdzie indziej

Portal kompiluje z `noUncheckedIndexedAccess`; pierwsza kopia silnika miała tu 6 błędów
(destrukturyzacja `getImageData`, `forms[f]`, `entry` z `IntersectionObserver`), których .com i App
nie widziały. Poprawione w KANONIE, nie w kopii — inaczej trzy pliki przestałyby być identyczne.
Typecheck Portalu jest najostrzejszą bramką dla silnika: zmieniasz go gdziekolwiek, uruchom ją tu.

### Kanwa sceny jest szersza od drabinki — w jednej kolumnie wychodzi za ekran

`.ladder-scene-canvas` ma `width: 180%; left: -40%`. Na desktopie mieści się w siatce hero,
ale ≤ 900 px (jedna kolumna) dawała poziomy scroll 390 → 465 px (22.10, po scaleniu main do
gałęzi prod). Wrapper `.hero-art-wrap` ma w tym zakresie `overflow-x: clip` — nie `hidden`,
które zrobiłoby z niego kontener przewijania. Zmieniając rozmiar kanwy, zmierz `scrollWidth` na 390.

## 26.11 — testy e2e a domyślny wygląd; publikacja zlecenia na koncie testowym

- Zmiana domyślnego wyglądu (flaga ON) psuje e2e starych ekranów, a nikt ich nie puścił przy włączeniu. Przy każdym
  przestawieniu domyślnej flagi uruchom całe `infra/e2e.sh`.
- Publikacja zlecenia wymaga potwierdzonego e-maila (`EMAIL_NOT_VERIFIED`) — konto testowe bez skrzynki nie opublikuje.

## 26.11 — V17: style tylko pod `.v17`, a test „widoczne” tego nie widzi

- Menu konta wyrenderowane obok `div.v17` było gołym HTML na dole strony; e2e zielone (43/43), złapał dopiero zrzut po kliknięciu.
- Strumień V17 przez dobę nie pokazywał wpisów (`loadStrumien` nie wołał `/feed`) przy zielonych testach: żaden nie publikował wpisu
  w domyślnym wyglądzie. Pilnuje tego `e2e/v17-strumien.spec.ts`.
- ZASTANE, NIENAPRAWIONE: uszkodzony obraz przy uploadzie (`vipspng: libpng read error`) daje 500 zamiast czytelnej odmowy.
- ZASTANE, NIENAPRAWIONE (26.11): limit API (300/min po `request.ip`) obejmuje CAŁY SSR jednym kubełkiem — `serverApi` nie
  przekazuje adresu klienta. Ekran robiący kilkanaście zapytań wyczerpuje go kilkunastoma odsłonami na minutę. Licz zapytania
  nowej strony; naprawa dotyka zabezpieczeń, więc osobno i z testem.
- `metadata` w layoucie segmentu `/v17` trafia na adresy PUBLICZNE (rewrite renderuje tę samą stronę). Tak `noindex` objął
  /feed i profile. Rewrite middleware lokalnie przechodzi przez middleware dwa razy — nagłówków „tylko dla /v17/*” tam nie ustawiaj.
  Strona V17 musi mieć własny `canonical` i `openGraph.images` (plikowy `opengraph-image` starej trasy się nie przenosi).
- Pole `alternates`, `robots` i `openGraph.url` z KAŻDEGO layoutu dziedziczą strony, które go nie podają. `canonical: '/'` w głównym layoucie
  zrobił z /liderzy, profili firm i dokumentów kopie strony głównej (do 28.12). Nowa strona dopisuje się do listy w `e2e/indeksowanie.spec.ts`.
- `Disallow` w robots.txt i `noindex` się wykluczają: zablokowanej strony Google nie otworzy, więc `noindex` nie przeczyta.
- `postsCount` grupy z API liczy też wpisy ukryte i usunięte — o tym, czy grupa jest pusta, rozstrzyga lista wpisów.
- `po-budowie` zostawia JEDEN obraz do powrotu na aplikację: po dwóch budowach tego samego dnia tag „przed zmianą” znika.
- ZASTANE (26.11): huby `/zlecenia/branza/*`, `/uslugi/branza/*` — `EACCES` przy zapisie cache ISR w kontenerze web.
- `next build` pobiera czcionki z Google przy KAŻDEJ budowie obrazu; błąd `next/font … reading '1'` zniknął po ponowieniu (27.11).
- Powtórka testów w kolejce `budowa` rezygnuje po godzinie (kod 75): przy kilku sesjach ustaw `VPS_KOLEJKA_MAX_CZEKANIA`.

## Strony ISR i opt-in wyglądu (27.11)

- Strona prerenderowana wychodzi z `stale-while-revalidate`, więc przeglądarka po włączeniu `?wyglad=…` raz pokaże **starą kopię** adresu odwiedzonego wcześniej. W e2e stan „z flagą” sprawdzaj w świeżym kontekście.
- Przy rewrite w middleware `usePathname()` w prerenderze zwraca ścieżkę docelową (`/v17p6/…`), w przeglądarce publiczną — `aria-current` ginie. Odetnij prefiks.
- Nie czekaj na cudze e2e przez `pgrep -f 'bash infra/e2e.sh'` wewnątrz kolejki „budowa”: łapie linie poleceń innych sesji i trzyma blokadę całego VPS bez końca (zdarzyło się 27.11). Kolejka sama szereguje przebiegi.
- 01.12: scratchpad sesji zniknął w trakcie pracy — skrypt bramki „przeszedł” z kodem 0, nic nie uruchamiając. Skrypty
  powtarzalne trzymaj w repo (`infra/skrypty/`), a wynik czytaj z linii `WYNIK:`, nie z kodu wyjścia kolejki.
- 01.12: zmiana etykiet w nowym wyglądzie łamie e2e po cichu, gdy wzorzec jest za szeroki (`/zlecenia\/[a-z0-9]+$/`
  pasował do `/zlecenia/nowe`). Zawężaj wzorce adresów i przy każdej zmianie etykiety grepuj `apps/web/e2e`.

## Budowa i routing (01.12)

- `next/font` `TypeError: Cannot read properties of null (reading '1')` przy budowie = chwilowa odpowiedź Google Fonts, nie kod.
  01.12 padły tak 3 budowy z rzędu (bramka + obie próby `wdroz.sh`), czwarta i piąta przeszły. Po porażce `wdroz.sh` prod stoi
  na starym obrazie; sprawdź to `curl`-em, zanim ponowisz.
- `skipTrailingSlashRedirect` (socket.io): middleware widzi `/regulamin/`. Wzorce tras `^…$` muszą dostać ścieżkę bez ukośnika,
  inaczej trasa bez starej strony daje 404.

## Limit API a SSR i proxy (01.12)

- Każdy `fetch` z serwera Next do `API_INTERNAL_URL` MUSI nieść `x-forwarded-for` klienta (`naglowkiApi()` w `lib/server-api.ts`,
  middleware). Bez tego API liczy wszystkich gości jako kontener web i wspólny limit 300/min pada przy małym ruchu.
- `trustProxy: true` w Fastify bierze skrajny LEWY wpis XFF — ten, który podaje klient. Ufamy tylko sieciom prywatnym.
- Sonda limitu logowania z VPS blokuje logowanie z adresu VPS na minutę (harness zrzutów zalogowanych).

### Świeży worktree nie ma node_modules ani klienta Prisma (02.12)

`bramka-pelna.sh` w nowym worktree pada na `eslint: not found`, potem na typach API (`PrismaClient` brak). Przed bramką:
`pnpm install --offline --frozen-lockfile` i `cd apps/api && pnpm exec prisma generate` (oba przez `vps-kolejka.sh lekkie`).
Strażnik `web-contract.test.ts` czyta ścieżki API z literałów — nie składaj ich ternarem w szablonie.

## Bezpieczeństwo kontenerów i zależności (08.12, po incydencie koparki na VPS)

- web/api/worker mają `cap_drop: [ALL]`, `no-new-privileges`, `/tmp` tmpfs `noexec`, limit 300 PID. **Root w kontenerze nie ma
  CAP_CHOWN** — `docker exec -u root … chown` zwróci `Operation not permitted`; użyj `docker exec --privileged -u root …`.
- Limit PID siedzi w `deploy.resources.limits.pids`, nie w `pids_limit`: compose odrzuca `pids_limit` obok `deploy.resources.limits`
  („can't set distinct values on 'pids_limit' and 'deploy.resources.limits.pids'”).
- `next` jest PRZYPIĘTY (`15.5.29`) — `^15.5.0` pozwolił prodowi stać 3 miesiące na 15.5.20 z krytycznym RCE. Podnoś świadomie,
  po `pnpm audit --prod`. `pnpm.overrides.sharp` trzyma sharp ≥ 0.35.6 także jako opcjonalną zależność nexta.
- `/_next/image` blokuje Traefik (kontener `blokada-next-image`, `/docker/bezpieczenstwo`) — Portal nie używa `next/image`; nie zdejmować.
- `pnpm typecheck` w `apps/web` potrafi paść na ~100 błędach w `.next/types` po STARYM lokalnym buildzie (strony usunięte) —
  to artefakt, nie kod: odsuń `apps/web/.next/types` i powtórz.

### Seed makiety P3 wpisywał kwoty w groszach — zrzut „1 480 000 zł” (08.12)

Cała aplikacja trzyma budżety, oferty i ceny usług w złotych (`formatBudget`, formularze, kontrakty bez dzielenia).
`seed-v17-p3-makieta.ts` miał `proposedBudget: 1480000` i nie ustawiał `priceFrom` (usługi „od 0 zł”) — wyglądało na błąd kodu.
Poprawione na złote. Formatując kwoty w V17 użyj `nf4` (grupuje też 4 cyfry: „2 400”); `nf` po polsku tego nie robi.

### Świeży worktree: `prisma generate` przed harnessem, a widok klikający „Usuń” na końcu (23.12)

`pnpm install --offline` w worktree nie generuje klienta Prisma — `v17-p3-app-zrzuty.sh` robi `db push --skip-generate` i seed pada na
„does not provide an export named PrismaClient” (skrypt kończy kodem 0, błąd jest tylko w ogonie wyjścia). Najpierw
`pnpm -C apps/api exec prisma generate`. Druga: widok harnessu, który zmienia dane (kliknięcie „Usuń”), musi stać w `WIDOKI` PO zrzutach
tej samej listy — inaczej para makieta ↔ aplikacja pokazuje krótszą półkę i wygląda na błąd ekranu.

## Miękka nawigacja gubi kliknięcie przy samej zmianie parametru (23.12)

- `<Link href="?pokaz=…" scroll={false}>` na TEN SAM ekran czasem nic nie robi: żądanie `_rsc` wraca z 200, a adres i lista stoją ponad 8 s.
  Zmierzone: prod `/feed` 2 z 12 kliknięć, lokalnie `/feed` i `/panel/punkty` podobnie. Przyczyna w Next/React NIEUSTALONA (next 15.5.29).
- W teście wygląda to na niestabilny test („timeout na waitForURL”) — nie wydłużaj czekania, policz udane kliknięcia w serii.
- Gdy serwer i tak ma całą listę, odsłaniaj wiersze w kliencie (`components/v17/moje-porcje.tsx`).
- **PRZYCZYNA (24.12):** React wbudowany w Next 15.5 (`19.2.0-canary-0bdb9206`) gubi sygnał „obietnica gotowa”. Korzeń zostaje z
  `pendingLanes === suspendedLanes`, `pingedLanes = 0` i bez zaplanowanego zadania; dowolna zmiana stanu go wznawia (48 ms).
- **OCHRONA:** `components/straznik-nawigacji.tsx` po każdej odpowiedzi `_rsc=` szturcha Reacta pustą zmianą stanu (50/400/1500/4000 ms).
  Ta sama budowa, `/feed`: bez strażnika 3 z 8 zgubione, ze strażnikiem 0 z 30. Po podniesieniu Next powtórz obie serie
  (`audyt/harness/klikniecia-seria.mjs … bez-straznika`) i dopiero wtedy decyduj o zdjęciu.

## 24.12 — program „Lider spotyka Firmę”

- **JSON w `<script>` musi mieć zakodowane `<`.** `JSON.stringify` tego nie robi: tytuł zlecenia `</script><script>…` wykonywał się u każdego
  czytelnika (JSON-LD, zastane od 14.07, naprawione i sprawdzone na produkcji 24.12, `4c6a39a`). Każde nowe osadzenie danych przez
  `dangerouslySetInnerHTML` idzie przez `jsonLdTekst()` z `lib/jsonld.ts`.
- **`router.refresh()` po `history.replaceState` na adres z innym segmentem montuje stronę od nowa** i kasuje stan formularza (edytor poradnika
  gubił tekst dopisany po pierwszym zapisie).
- **Decyzja człowieka niesie wersję tego, co przeczytał** (`updatedAt` w warunku zapisu). Sam stan `PENDING` nie wystarcza: autor zmienia treść w trakcie.
- **Sporadyczny React #418 na `/zlecenia/[id]`, `/oferty/[id]`, `/zapytania` — PRZYCZYNA (24.12).** Te strony celowo nie mają `loading.tsx` (404),
  więc React ożywia cały dokument naraz, zanim dojdzie reszta danych (`readyState = loading`). Wtedy rysuje `<html>` od nowa i gubi `data-theme`.
  Skutek naprawia `components/odtworz-motyw.tsx`. Granica Suspense wokół `Rama` usuwałaby źródło, ale React wysyła dużą granicę osobno i strona
  zaczynałaby się od pustego ekranu. Pomiar: przeglądarka z ograniczonym łączem, 12 wejść, konto zalogowane.
- **Nie buduj weba przy włączonym `next start` z tego samego katalogu.** Stary serwer dopisuje swój HTML do nowego `.next/server/route-cache`
  i po restarcie strona główna woła nieistniejące pliki JS (404). Lokalnie: `rm -rf apps/web/.next/server/route-cache` i restart.
  Produkcji nie dotyczy: `.dockerignore` pomija `.next`, obraz powstaje od zera.
- **Przewijania w bok na telefonie nie mierz przez `innerWidth`.** Przy `isMobile` okno rośnie razem ze stroną, więc `scrollWidth - innerWidth` daje 0
  także wtedy, gdy treść wystaje (24.12: `/panel/wiedza` miało 448 px przy ekranie 390). Porównuj ze stałą szerokością ekranu
  albo z szerokością zrzutu (780 px przy podwójnej gęstości).
- **`docker exec … sh -c 'echo "$x"'` zjada ukośniki** — do oglądania skompilowanego kodu używaj samego `grep`.
- **`.partial()` na schemacie z `.default()` po cichu czyści pola.** `PATCH` bez pola dostaje wartość domyślną i ją zapisuje. Zod 4:
  albo zapis całości (`PUT`, jak poradniki), albo schemat łatki bez `.default()`.
- **`next/og` z polskimi literami pobiera kroje z `fonts.googleapis.com`** (3 żądania na obraz, zmierzone) — złamanie ADR-009 bez śladu w kodzie.
  Kroje leżą w `apps/web/public/fonty`, a `czystyTekst()` w `lib/og.tsx` wycina znaki spoza nich (emoji i gwiazdki też szły po sieć).
- **`.next/server/route-cache`** — od Next 15.5.29 odświeżone odpowiedzi idą obok `app`, więc `chown` w `Dockerfile.web` musi go obejmować
  (134 wpisy `EACCES` na dobę na produkcji).
- **Komponent kliencki nie importuje wartości z `lib/znaczek.ts`** (ciągnie `server-api` → `next/headers`). Kody liczy strona, klient dostaje tekst.
- **`:not()` podnosi wagę selektora.** Reguła bazowa `.pf input:not(…)×3` wygrywała z `.pf.zle input` i ramka błędu nie działała na żadnym
  polu jednowierszowym. Wariant musi powtórzyć te same `:not()`.
- **`next dev` jest na tym VPS za wolny do testów** (kompilacja strony 20–60 s) — zrzuty i pomiary rób na `next build` + `next start`.
- **Middleware nie widzi `next-router-prefetch` ani `rsc`** — Next usuwa nagłówki routera przed uruchomieniem middleware (`FLIGHT_HEADERS`), więc
  warunek na nich zawsze przepuszcza. Pełne wejście poznasz po `accept: text/html`; przejścia i podczytywanie są stamtąd nie do odróżnienia.
- **e2e: wszystkie konta to jeden adres.** Przy limicie 300/min odmowa `/auth/me` wygląda jak wylogowanie („Gość”). `infra/e2e.sh` ma własny `RATE_LIMIT_MAX`.
- **`infra/e2e.sh` puszczony osobno kasuje bazę dev** (`down -v`) — następna bramka startuje bez seeda. Test nie może brać „pierwszej branży z bazy”.
- **Nie zdejmuj `reviews.publishedAt`, żeby ukryć ocenę** — `publishDueReviews` opublikuje ją ponownie i przyzna punkty drugi raz. Ukrywa się Lidera.
- **Strony ISR (`/`, `/dla-firm`) trzymają dane 5 min** i pierwsze wejście po terminie dostaje jeszcze starą kopię — po zmianie danych sprawdzaj dwa razy.
