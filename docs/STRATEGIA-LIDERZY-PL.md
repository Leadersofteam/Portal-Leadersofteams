# Strategia: Portal przyciąga liderów z Polski (25.11.2026)

> Jeden ekran. Źródła: `strategy/DIFFERENTIATION-AND-GROWTH.md` (kierunek nadrzędny), `PROGRAM-DROGA-LIDERA.md`
> (PL0–PL5 na prodzie), `WYTYCZNE-V17-PORTAL.md` (wygląd), App: `docs/strategia/{BIZNES-PLAN-LOT,TWORCY-LOT}.md`.
> Zmiana tego pliku = rozmowa z Maciejem, nie decyzja w sprincie.

## Stan zmierzony (24.12, produkcja)

- **Prawdziwe konta: 2** (oba Macieja). Pozostałe 5 to persony testowe z sierpnia (`wyprawa/KONTA.md`), kont demo jest 0.
- 1 otwarte zlecenie, 2 usługi, 3 widoczne profile, 9 wpisów. Zlecenie z ofertą od prawdziwego Lidera: 0.
- **Statystyka ruchu była zawyżona przez roboty:** 303 z 432 żądań w 5 h to jedna pula adresów klikająca filtry `/zlecenia`; `google.com`
  rósł z nią 1:1. Od wdrożenia programu z 24.12 liczą się tylko wejścia z nagłówkami prawdziwej przeglądarki — nie porównuj z wcześniejszymi.
- Wpis weryfikacyjny Google jest już w DNS. Czy `sitemap.xml` została zgłoszona, wie tylko Maciej.

**Decyzje Macieja z 24.12:** cztery paczki funkcji naraz („Funkcji też brakuje”), a szkiców do Pierwszego Kręgu **nie wysyłamy**.
Liderów przyciągają więc sam produkt, Google i znaczek Lidera na cudzych stronach.

## Obietnica dla lidera z Polski

> **„Jedyne miejsce w Polsce, gdzie status lidera trzeba zapracować u drugiego człowieka.”**

- Rozwinięcie: Twój poziom rośnie tylko wtedy, gdy firma oceni Twoją pracę albo inny lider uzna Twoją odpowiedź.
  Zaproszenia, logowania i wpisy dają 0 pkt — reguły są jawne (`/drabinka`).
- Kontra wobec „kursów na status” i MLM („anty-Tate” z kierunku nadrzędnego) mówimy **faktem, bez nazwisk na stronie**.
- Konkret zamiast hasła (od 25.11 na landingu, w `/start` i w pustym `/panel/punkty`):
  **Adept = 100 pkt = jedna ocena 5/5 po zleceniu; uznana odpowiedź = 50 pkt; punkty dojrzewają 7 dni.**

**Czym jest Portal (Maciej 25.11):** „portal łączący to wszystko” — zlecenia jak Oferteo, usługi i poziomy jak Fiverr,
społeczność jak X, profil-dowód jak GitHub — plus własna możliwość, której nie ma nikt z nich: **Drabinka Lidera**.
Komunikat dla lidera: jedno miejsce, gdzie praca, reputacja i awans to ta sama rzecz.

## Dwa tory wejścia, jedno CTA na tor

| Tor   | Wejście                                           | Pierwszy ruch                                    | Dowód, że zadziałało               |
| ----- | ------------------------------------------------- | ------------------------------------------------ | ---------------------------------- |
| Firma | `/` hero, `/dla-firm`, `/porownanie/*`            | opis zlecenia przed kontem → oferty              | zlecenie z ≥ 1 ofertą              |
| Lider | `/droga`, sekcja „Dla Liderów”, `/drabinka`, huby | profil → oferta do zlecenia albo odpowiedź w Q&A | pierwszy punkt w księdze (pending) |

Firma zostaje głównym CTA strony głównej (decyzja 21.10): bez zleceń Drabinka nie ma z czego punktować.

## Kanały za 0 zł — w kolejności dźwigni

1. **Zlecenie samo szuka Lidera (24.12):** po publikacji dostają je Liderzy z branży, a Firma zaprasza do 5 wybranych. To jedyny kanał,
   który sprowadza Lidera z powrotem do Portalu. Pierwszy Krąg (20 szkiców) — nie wysyłamy, decyzja z 24.12.
2. **Ruch z sieci:** `leadersofteam.pl` → finał „Zostań Liderem” → `/drabinka`; App (stopka + link kontekstowy do Drabinki
   przy L5 „dostęp do App”). Wspólny `ecosystem.ts` jest bajt w bajt (od 25.11 także w Portalu), Organization `sameAs` na landingu.
3. **Google:** poradniki Liderów (`/wiedza`) odpowiadają na pytania, które ludzie naprawdę wpisują; pod każdym stoi autor i „Zaproś autora
   do zlecenia”. Warunek: zgłoszona `sitemap.xml` w Search Console (Maciej, 10 minut).
4. **Prawdziwe zlecenia HydroSpark (PL5.4)**: 3–5 sztuk w hubie „instalacje/operacje” — pierwsze realne strony z JobPosting.
5. **Znaczek Lidera** (`/panel/wizytowka`) na stronę firmową i do stopki maila: wejścia widać jako `utm_source=znaczek|stopka|linkedin`. 0 pkt.
6. **„Zaproś Lidera”** (`/panel/zapros`) — dopiero gdy zapraszający ma co pokazać; 0 pkt, bez zapisu w bazie (ADR-004).

## Kolejność warunków (nie przeskakiwać)

1. 5–10 prawdziwych profili i zleceń (HydroSpark + polecenia), żeby katalog nie wyglądał na martwy.
2. **Persony testowe:** ukryć je razem z ocenami albo świadomie zostawić — pytanie zadane Maciejowi przy wdrożeniu z 24.12. Kont demo już nie ma.
3. Zaproszenie testerów (`/root/docs/TESTERZY-I-SPOLECZNOSC.md`: 3 firmy + 2 Liderów).
4. Nowy wygląd V17 „Światło” włączany flagą dopiero, gdy jest kogo nim przywitać.

**Miara 30 dni:** ≥ 20 realnych kont (bez `@demo.leadersofteams.pl` i `deleted-*@deleted.invalid`), ≥ 5 pierwszych akcji
(oferta albo uznana odpowiedź), ≥ 1 wejście z Google dziennie, 30% powrotów po 7 dniach (`/panel/analityka`).
Tygodniowy wpis w `dziennik-pulsu.md` (skill `lider-lot`).

## Czego nie robimy

- Płatnych kanałów, reklam, zewnętrznych API (ADR-009); punktów za polecenia, zaproszenia ani aktywność (ADR-004).
- Stron miast („lider sprzedaży Warszawa”) przy pustym katalogu — byłyby cienką treścią. Wracamy do nich przy ≥ 30 profilach.
- Sceny 3D „Światło z cudzych rąk” i nowych funkcji przed pierwszymi realnymi liderami (biznesplan: zamrożenie 3D).
- `referral`, `billing` i płatne kursy — dopiero po realnych użytkownikach; `academy` od 24.12 działa w części darmowej (ADR-012).
