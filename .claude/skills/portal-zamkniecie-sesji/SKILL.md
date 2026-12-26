---
name: portal-zamkniecie-sesji
description: Domknięcie sesji nad Portalem LoT — sprzątanie kont testowych, brief następnej sesji, commit lokalny i lista do wypchnięcia dla Macieja. Użyj zawsze sam z siebie, gdy zadanie jest skończone albo okno ma 65%, i na prośbę hooka lider-sesja oraz gdy użytkownik mówi „domknij", „przygotuj do następnej sesji", „zaktualizuj dokumenty" albo „kończymy".
---

# Zamknięcie sesji — żeby następna zaczęła od faktów

**Bez polecenia (prośba Macieja, 25.12.2026).** Zamykasz sam, gdy zadanie jest skończone albo okno ma 65%. Otwarte pytanie do Macieja nie wstrzymuje zapisu: trafia do „Czeka na właściciela” w briefie (pytanie, rekomendacja, od kiedy czeka).
Zamknięcie nie obejmuje `git push`, wdrożenia ani restartu. Ostatnia wiadomość zawiera cały wynik, bo Maciej czyta tylko ją.

## 1. Posprzątaj po sobie na produkcji

Właściciel ma stałą zgodę na konta testowe na produkcji — pod warunkiem, że znikają.
W tym repo konta testowe potrafiły zostać na miesiąc i **były mylnie liczone jako realni
użytkownicy** (przez to raport „3 realne konta" był nieprawdą).

```bash
cd /docker/portal-staging/infra
# hasło bierze kontener ze swojego środowiska (MYSQL_PWD) — nie trafia do argumentów, więc nie widać go na liście procesów
docker compose -p portal-prod exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" exec mysql -uportal portal \
  -e "SELECT id, email, displayName, DATE(createdAt) FROM users ORDER BY createdAt;"'
```

Konta `@test.local` usuwaj razem z treścią (kolejność: dzieci → rodzice; cytaty odepnij
`quotedPostId = NULL` PRZED kasowaniem cytowanych wpisów). Kont z prawdziwą domeną
**nie ruszaj bez decyzji właściciela** — zapytaj.

Usuń też pliki tymczasowe z repo (`apps/web/*.tmp.mjs`) — inaczej lint padnie na `console`.

## 2. Sprawdź, czy produkcja jest zdrowa

```bash
docker compose -p portal-prod ps                   # wszystkie (healthy)
curl -fsS https://api.leadersofteams.pl/healthz    # worker.alive + uploads: ok
docker compose -p portal-prod logs worker --since 10m | grep "bez konsumenta"
```

## 3. Zaktualizuj dokumenty

Portal jest w utrzymaniu, więc obowiązkowy jest jeden: **`docs/SESJA-NASTEPNA.md`** — zadanie na następną sesję + świeże miny
(kształt niżej, w „Kontrakcie z hookiem”). Pozostałe tylko wtedy, gdy sesja przyniosła coś nowego:

- **Nowa decyzja** → `docs/HANDOFF-OPUS.md` (baner NA GÓRZE: co i **dlaczego**), a o wyglądzie `docs/PROGRAM-V17-PORTAL.md`
  (akceptacja z cytatem, odstępstwa). Wcześniejszy wpis okazał się nieprawdziwy → **sprostowanie wprost**, nie poprawka po cichu.
- **Nowa pułapka**, która kosztowała czas → `docs/MINY.md`.
- **Nowe ryzyko** → `docs/RISKS.md`, z decyzją właściciela i sposobem odwrócenia.
- Jeśli proces powtórzył się trzeci raz — zrób z niego **Skill**, nie akapit w docs.

## 3b. Inspiracje z github.com i x.com (Lider — obowiązkowo; Maciej 03.12)

Maciej 03.12: „Dopracuj skille zamknięcia sesji aby nakazywały szukać inspiracje z github.com i x.com w otwartych
bibliotekach i społecznościach szukać przydatne skille, agenty i techniki które pomogą nam zwiększyć efektywność pracy
i rozwinąć nasze projekty w Leaders of Teams.”

- **Lider** po dokumentach, a przed promptem następcy uruchamia skill **`inspiracje-zewnetrzne`** (globalny, wspólny dla trzech repo:
  sito, zasada „przepisz, nie instaluj”, rejestr). Pytanie do przeglądu = to, co dziś w Portalu kosztowało najwięcej
  wywołań/czasu (np. 02.12: sesja P3 zjadła 47 % kontekstu na jeden ekran → techniki dzielenia pracy na ekrany/subagentów).
- Szuka subagent (zwrot ≤ 800 tokenów), nie Ty — limit kontekstu (maks. 70 %, od 19.12) dotyczy też tego kroku. Od ~65 %: agent w tle,
  wynik jako punkt w `docs/SESJA-NASTEPNA.md`.
- Sito Portalu ponad wspólne: odpada wszystko, co **w produkcie** robi wywołanie HTTP poza SMTP (ADR-009), ranking/algorytm
  treści albo liczniki wyświetleń (ADR-010), punkty za aktywność (ADR-004), Cloudflare/Turnstile/reCAPTCHA/hCaptcha,
  biblioteki ikon/ilustracji spoza Phosphor (rysujemy w SVG).
- Rejestr: `docs/WZORCE-ZEWNETRZNE.md` (załóż przy pierwszym przeglądzie; wiersz także dla odrzuconych). Przyjmujesz najwyżej **jedną** rzecz na przegląd —
  jako regułę w skillu `portal-*`, skrypt w `infra/skrypty/` albo agenta; cudzego kodu nie pobierasz i nie uruchamiasz.
- **Sesja robocza** tego nie robi — w meldunku pisze Liderowi jednym zdaniem, czego jej brakowało (narzędzia, wiedzy, agenta).

## 4. Commit lokalny i pytanie o wypchnięcie

Commit ma tłumaczyć **DLACZEGO**, nie wyliczać plików. Wzorzec z tego repo: co było zepsute,
jaka była przyczyna, dlaczego takie rozwiązanie, co świadomie odrzucono.

```
Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
```

**Stan gałęzi:** uruchom `~/.claude/skills/scalanie-galezi/stan-galezi.sh /docker/portal-staging`.
Warunek zamknięcia: „brak z main: 0” oraz „wypchnięta” albo wpisana na listę Macieja („Czeka na właściciela” w briefie). Te 2–3 linie wklej do raportu i do sekcji „Stan”
w briefie; gałęzie z „wchłonięte” dopisz do listy „do zamknięcia na GitHubie” dla właściciela.
Przed PR-em do `main` uruchom agenta `recenzent-galezi` (globalny, `~/.claude/agents/`) — przygotowuje opis PR.

Wypchnięcie i wdrożenie: podaj, co na nie czeka (gałąź, SHA, liczba commitów), i zapytaj Macieja. `git push` dopiero po jego „tak”;
PR tworzy WŁAŚCICIEL — na VPS nie ma `gh`.

## 5. Powiedz właścicielowi cztery rzeczy

1. **Co działa** — sprawdzone, nie zadeklarowane.
2. **Co znalazłeś zastanego** — wprost, bez przypisywania sobie zasługi za brak błędu.
3. **Inspiracja (Lider)** — jedno zdanie: co znalezione na github.com/x.com, co przyjęte, co odrzucone i dlaczego.
4. **Czego potrzebujesz od niego** — jednym akapitem, konkretnie (sekrety, decyzje).

Nie raportuj jako zrobione niczego, czego nie przeszedłeś ścieżką użytkownika.

## Kontrakt z hookiem startu sesji (od 23.09) — obowiązkowy

Hook `~/.claude/hooks/start-sesji.sh` wstrzykuje następnej sesji z `docs/SESJA-NASTEPNA.md` TYLKO sekcje, których
nagłówek zawiera „Zadania”, „Czego nie”, „Czeka na” albo „Nie wolno”. Dlatego:

- `docs/SESJA-NASTEPNA.md` **nadpisz** (≤ ~40 linii): `## Stan (zmierzony)`, `## Zadania w kolejności` (punkt 1 wykonalny
  od razu), `## Czego nie robić`, opcjonalnie `## Czeka na właściciela`, na końcu `## Prompt startowy` (2–3 zdania).
- Commituj tylko swoje ścieżki: `git commit -m "…" -- <pliki>` (równoległe sesje, cudzy `git add -A`).
- Pamięć projektu: `~/.claude/projects/-docker-<repo>/memory/` — jedna linia w `MEMORY.md` ≤ 150 znaków.
- Na koniec archiwizacja sesji według stałych zgód z globalnego CLAUDE.md (zwalnia ~100–200 MB swapu).
