# Portal LOT — następna sesja (jeden ekran)

## Stan (zmierzony 02.12 ~00:25 UTC, Lider)

- Prod: layout `52414e2742a2b5b1`, wszystkie kontenery healthy, healthz ok. P0, P1, P2, P5, P6 dla wszystkich; stare widoki P2 usunięte (`fcc7f5d`).
- Akceptacje: odstępstwa P2 „Akceptuję wszystkie” (01.12), makieta P3 „Akceptuję P3” (02.12) — `docs/PROGRAM-V17-PORTAL.md`.
- Makieta P4 na gałęzi `claude/v17-p4-makieta-563ef4` (sesja makieta-p4): Szukaj 63 zrzuty; liderzy, moderacja, analityka, użytkownicy w toku.
- RAM dostępne ~3,9 GB, swap wolny ~5 GB; PSI cpu bywało 60–90 % → e2e zawężone.

## Zadania w kolejności

1. Kod P3 „moje” (sesja Sonnet, własny worktree): ekrany z makiety `docs/redesign-propozycje/v17/pro/{panel*,powiadomienia,weryfikacja,firma-nowa}.html`
   - 7 odstępstw (README makiet, sekcja „P3 moje”) za WŁASNYM opt-inem w `decydujWyglad` (`apps/web/middleware.ts`). Odstępstwo 5 (usuwanie
     konta e-mailem) tylko jeśli API to wspiera. Potem `zgodnosc-makiety` w 4 parach, bramka, wdrożenie za opt-inem.
2. Makieta P4: dokończyć zrzuty (sesja makieta-p4 albo świeża z jej gałęzi) → własny `recenzent-wygladu` Lidera → scalić → zrzuty do Macieja → jedno pytanie.
3. Decyzje z audytu P2: „Opuść grupę” jako przycisk tekstowy; „Dołącz” pod pytaniem wątku; „Inne tematy” tylko przy >1 temacie;
   sieć tła pod nawigacją przy 2560 (`tlo-siec.tsx`). Sporadyczny React #418 na `/oferty/[id]`.
4. Pełne e2e P2 po usunięciu starych widoków, gdy PSI cpu avg60 < 60 %.

## Czego nie robić

- **Limit kontekstu 30 %** (Maciej 01.12) — wpisuj w każdy prompt sesji. **Skill `portal-zamkniecie-sesji` na koniec KAŻDEJ sesji.**
- Nie koduj ekranu bez zaakceptowanej makiety; nowa paczka = osobny opt-in, nie dopisek do domyślnych list.
- e2e nie puszczaj przy PSI cpu > 60 %. Bramki po jednej; lint/typecheck/testy przez kolejkę „lekkie”.
- Wdrażając z worktree podlinkuj `infra/.env`, `.env.prod`, `prod.override.yml`. `next/font` potrafi paść — nie ponawiaj w pętli.
- Sesja-dziecko nadpisuje `docs/SESJA-NASTEPNA.md` na swojej gałęzi — przy scalaniu zostaw brief Lidera (`git checkout HEAD -- docs/SESJA-NASTEPNA.md`).
- Id wpisu do zrzutów bierz z `/feed`, nie z `social_posts` (MINY 02.12).

## Czeka na właściciela

- Akceptacja makiety P4 (po zrzutach). Tytuł wątku `cmt4y7ldl001hpr013hksaq1n` urwany na 120 znakach (poprawka danych = zgoda).
- Reguły punktów: zmiana uznanej odpowiedzi nie cofa +50 (`community/service.ts:159`); głos +10 za odpowiedź. D5 Search Console.
- Gałęzie poza czubkiem: `claude/agitated-rubin-da3bd4`, `v17-portal-tozsamosc`, `claude/focused-shirley-01366f` — zamknąć?

## Prompt startowy

Jesteś Liderem dnia Portalu LOT (Opus, /docker/portal-staging, feat/v17-portal). Skille portal-lider-dnia i portal-v17-design.
Pomiar, potem punkt 1: kod P3 za opt-inem w sesji Sonnet; równolegle dokończenie makiety P4. Limit kontekstu 30 %, na koniec portal-zamkniecie-sesji.
