---
name: portal-zamkniecie-sesji
description: Domknięcie sesji nad Portalem LoT — sprzątanie kont testowych, wpis w HANDOFF, aktualizacja roadmapy i promptu startowego, push gałęzi. Użyj na koniec pracy, gdy użytkownik mówi „domknij", „przygotuj do następnej sesji", „zaktualizuj dokumenty" albo „kończymy".
---

# Zamknięcie sesji — żeby następna zaczęła od faktów

## 1. Posprzątaj po sobie na produkcji

Właściciel ma stałą zgodę na konta testowe na produkcji — pod warunkiem, że znikają.
W tym repo konta testowe potrafiły zostać na miesiąc i **były mylnie liczone jako realni
użytkownicy** (przez to raport „3 realne konta" był nieprawdą).

```bash
cd /docker/portal-staging/infra
MYSQL_PW=$(grep '^MYSQL_PASSWORD=' .env.prod | cut -d= -f2-)
docker compose -p portal-prod exec -T mysql mysql -uportal -p"$MYSQL_PW" portal \
  -e "SELECT id, email, displayName, DATE(createdAt) FROM users ORDER BY createdAt;"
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

## 3. Zaktualizuj dokumenty — w tej kolejności

- **`docs/HANDOFF-OPUS.md`** — baner sesji NA GÓRZE: co weszło, jakie decyzje zapadły
  i **dlaczego**, jakie zastane błędy znalazłeś. Jeśli któryś wcześniejszy wpis okazał się
  nieprawdziwy — **napisz sprostowanie wprost**, nie poprawiaj po cichu.
- **`docs/PROGRAM-*.md`** (bieżący: `PROGRAM-V17-PORTAL.md`) — akceptacje z cytatem, odstępstwa, stan paczek.
- **`docs/MINY.md`** — każda pułapka, która kosztowała Cię dziś czas, trafia tutaj.
- **`docs/RISKS.md`** — nowe ryzyka wraz z decyzją właściciela i sposobem odwrócenia.
- **`docs/SESJA-NASTEPNA.md`** — zadanie na następną sesję + świeże miny.
- Jeśli proces powtórzył się trzeci raz — zrób z niego **Skill**, nie akapit w docs.

## 3b. Inspiracje z github.com i x.com (Lider — obowiązkowo; Maciej 03.12)

Maciej 03.12: „Dopracuj skille zamknięcia sesji aby nakazywały szukać inspiracje z github.com i x.com w otwartych
bibliotekach i społecznościach szukać przydatne skille, agenty i techniki które pomogą nam zwiększyć efektywność pracy
i rozwinąć nasze projekty w Leaders of Teams.”

- **Lider** po dokumentach, a przed promptem następcy uruchamia skill **`inspiracje-zewnetrzne`** (globalny, wspólny dla trzech repo:
  sito, zasada „przepisz, nie instaluj”, rejestr). Pytanie do przeglądu = to, co dziś w Portalu kosztowało najwięcej
  wywołań/czasu (np. 02.12: sesja P3 zjadła 47 % kontekstu na jeden ekran → techniki dzielenia pracy na ekrany/subagentów).
- Szuka subagent (zwrot ≤ 800 tokenów), nie Ty — limit kontekstu 30 % dotyczy też tego kroku. Blisko limitu: agent w tle,
  wynik jako punkt w `docs/SESJA-NASTEPNA.md`.
- Sito Portalu ponad wspólne: odpada wszystko, co **w produkcie** robi wywołanie HTTP poza SMTP (ADR-009), ranking/algorytm
  treści albo liczniki wyświetleń (ADR-010), punkty za aktywność (ADR-004), Cloudflare/Turnstile/reCAPTCHA/hCaptcha,
  biblioteki ikon/ilustracji spoza Phosphor (rysujemy w SVG).
- Rejestr: `docs/WZORCE-ZEWNETRZNE.md` (załóż przy pierwszym przeglądzie). Przyjmujesz najwyżej **jedną** rzecz na przegląd —
  jako regułę w skillu `portal-*`, skrypt w `infra/skrypty/` albo agenta; cudzego kodu nie pobierasz i nie uruchamiasz.
- **Sesja robocza** tego nie robi — w meldunku pisze Liderowi jednym zdaniem, czego jej brakowało (narzędzia, wiedzy, agenta).

## 4. Commit i push

Commit ma tłumaczyć **DLACZEGO**, nie wyliczać plików. Wzorzec z tego repo: co było zepsute,
jaka była przyczyna, dlaczego takie rozwiązanie, co świadomie odrzucono.

```
Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
```

**Stan gałęzi przed pushem:** uruchom `~/.claude/skills/scalanie-galezi/stan-galezi.sh /docker/portal-staging`.
Warunek zamknięcia: „brak z main: 0” i „wypchnięta”. Te 2–3 linie wklej do raportu i do sekcji „Stan”
w briefie; gałęzie z „wchłonięte” dopisz do listy „do zamknięcia na GitHubie” dla właściciela.
Przed PR-em do `main` uruchom agenta `recenzent-galezi` (globalny, `~/.claude/agents/`) — przygotowuje opis PR.

```bash
git push          # PR tworzy WŁAŚCICIEL — na VPS nie ma `gh`
```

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
- Na koniec zaproponuj właścicielowi archiwizację sesji (zwalnia ~100–200 MB swapu).

## Inspiracja z zewnątrz (decyzja Macieja 03.12.2026) — przed promptem następcy

Wspólny skill `inspiracje-zewnetrzne`: subagent szuka na **github.com i x.com** (otwarte biblioteki, społeczności) skilli, agentów
i technik na to, co w tej sesji kosztowało najwięcej wywołań albo czasu. Przyjmujesz **jedną** rzecz przepisaną po swojemu — nic nie
instalujesz, nie uruchamiasz cudzego kodu, „click = 0 zł” — i dopisujesz wiersz do `docs/WZORCE-ZEWNETRZNE.md` (resztę jako
odrzucone/do sprawdzenia). Blisko limitu kontekstu (~65 %, maks. 70 % od 19.12): agent w tle, wynik do briefu następcy. W raporcie jedno zdanie: co znalezione, co przyjęte.
