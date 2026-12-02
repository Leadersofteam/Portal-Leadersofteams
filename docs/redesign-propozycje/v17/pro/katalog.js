// Portal Liderów — P4 „Szukaj, katalog i moderacja” (makieta 01.12.2026): Pro.szukaj(), liderzy(), moderacja(), analityka(), uzytkownicy().
// Ładować po pro.js. Parametry: ?motyw=dark|light, ?stan=… (lista w README, sekcja P4). Bez ?stan= widok domyślny (szukaj/liderzy: gość; panele: osoba z uprawnieniem).
// Zasada danych: każde pole istnieje w API (search, marketplace/leaders, moderation, analytics, admin/users). Dane fikcyjne.
// Granice: ADR-010 — wyniki i katalog BEZ rankingu treści (usługi: od najnowszych, Liderzy: od najnowszych profili), bez liczników wyświetleń;
// analityka: sama tabela i liczby, zero wykresów i „vs. wczoraj”. ADR-004 — katalog nie nagradza aktywności: poziom to Drabinka zapracowana, ocena z realnych zleceń.
(() => {
  const { q, STAN, P, I, aw, odz, nav, gora, dolny, stopka, stany, komunikat, sz, bladEkranu } = Pro.h;
  const motyw = q.get('motyw') || '';
  const link = (plik, stan = '') => `${plik}.html?stan=${stan}&motyw=${motyw}`;
  const odm = (n, a, b, c) => (n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
  const zl = (n) => n.toLocaleString('pl-PL').replace(/ /g, ' ');
  const moder = { n: 'Marek Dąbrowski', lv: 4 };

  // ── Rama: wzór strona() z P2; gość = bez Powiadomień/Profilu/Utwórz ──
  function strona(akt, tresc, { zal = false, bok = '', ja = P.ola, lista = [], kl = '' } = {}) {
    let n = nav(akt, ja), g = gora(ja);
    if (!zal) {
      n = n.replace(/<li><a class="poz" href="(powiadomienia|profil)\.html"[\s\S]*?<\/li>/g, '').replace(/<button class="btn obrys duzy utworz"[\s\S]*?<\/button>/, '')
        .replace(/<a class="ja"[\s\S]*<\/a>\s*<\/nav>/, `<div class="ja">${I('user-circle')}<span class="kto"><b>Gość</b><small><a class="cel" href="logowanie.html">Zaloguj się</a></small></span></div></nav>`);
      g = g.replace(/<a class="ikonka" href="#" aria-label="Powiadomienia[\s\S]*$/, `<a class="btn obrys maly" href="logowanie.html">Zaloguj się</a></header>`);
    }
    document.body.innerHTML = `${g}<div class="rama sp ${kl}">${n}<main class="kolumna" id="tresc">${tresc}<div class="sp-stopka-tel">${stopka()}</div></main><aside class="bok"><div class="bok-lepki">${bok}${stopka()}</div></aside></div>${dolny(akt)}${stany(lista)}`;
    if (window.TloSiec) TloSiec();
  }
  const naglowek = (t, zak = '') => `<div class="naglowek"><div class="sp-h"><h1>${t}</h1></div>${zak}</div>`;
  const karta = (t, w) => `<section class="karta"><header><h2>${t}</h2></header><div class="wnetrze sp-info">${w}</div></section>`;
  const szWiersz = () => `<div class="kt-wiersz" aria-hidden="true"><span class="sz kolo" style="width:48px;height:48px"></span><div style="display:grid;gap:10px">${sz('52%', 17)}${sz('86%', 12, 'm')}${sz('40%', 12, 'm')}</div><span class="sz" style="width:64px;height:20px"></span></div>`;
  const ladowanie = (n, et) => `<div role="status" aria-busy="true" aria-label="${et}">${Array.from({ length: n }, szWiersz).join('')}</div>`;
  const ponow = `<button class="btn glowny" type="button" data-ponow>${I('arrow-clockwise')}Spróbuj ponownie</button>`;
  const fakty = (o) => `<div class="kt-fakty">${o.r ? `<span>${I('star')}<b>${o.r.toString().replace('.', ',')}</b>/5 · ${o.n} ${odm(o.n, 'ocena', 'oceny', 'ocen')}</span>` : `<span class="brak">${I('star')}Bez ocen</span>`}${o.z ? `<span>${I('handshake')}${o.z} ${odm(o.z, 'zrealizowane zlecenie', 'zrealizowane zlecenia', 'zrealizowanych zleceń')}</span>` : `<span class="brak">${I('handshake')}Brak zrealizowanych zleceń</span>`}</div>`;
  // Tekst szukany podświetlamy tylko tłem — bez zmiany kolejności wyników.
  const fr = (t, f) => (f ? t.replace(new RegExp(`(${f})`, 'i'), '<mark class="kt-fr">$1</mark>') : t);

  // ── Dane (kształt jak w API; poziom i oceny z Drabinki, nie z aktywności) ──
  const LID = [
    { p: P.bartek, h: 'Instalacje HVAC: dobór, serwis i odbiory', br: 'Instalacje HVAC', r: 4.9, n: 14, z: 17 },
    { p: P.marta, h: 'Fotowoltaika i magazyny energii dla firm', br: 'Fotowoltaika', r: 5, n: 9, z: 11 },
    { p: P.iga, h: 'Wykończenia lokali usługowych w działających obiektach', br: 'Wykończenia', r: 4.7, n: 6, z: 8 },
    { p: P.kuba, h: 'Serwis chłodnictwa i pomp ciepła', br: 'Instalacje HVAC', r: 4.5, n: 2, z: 3 },
    { p: P.tomek, h: 'Instalacje elektryczne, pomiary i odbiory', br: 'Elektryka', r: null, n: 0, z: 0 },
    { p: P.ola, h: 'Instalacje sanitarne w obiektach usługowych', br: 'Instalacje sanitarne', r: 4.8, n: 5, z: 6 },
  ];
  const wierszLidera = (l, f = '') => `<a class="kt-wiersz" href="profil.html">${aw(l.p, 48)}<div class="s"><h3 class="kt-tyt">${fr(l.p.n, f)}</h3><p class="kt-meta">${fr(l.h, f)}${l.h.includes(l.br) ? '' : ` · ${l.br}`}</p>${fakty(l)}</div><div class="kt-bok">${odz(l.p.lv)}</div></a>`;
  const USL = [
    { t: 'Przegląd i serwis klimatyzacji w lokalach usługowych', l: LID[0], c: 450 },
    { t: 'Dobór i montaż pompy ciepła dla małej firmy', l: LID[3], c: 1200 },
    { t: 'Audyt instalacji sanitarnych przed odbiorem', l: LID[5], c: 380 },
  ];
  const wierszUslugi = (u, f = '') => `<a class="kt-wiersz" href="usluga.html">${aw(u.l.p, 48)}<div class="s"><h3 class="kt-tyt">${fr(u.t, f)}</h3><p class="kt-meta">${u.l.p.n} ${odz(u.l.p.lv)}</p>${fakty(u.l)}</div><div class="kt-bok"><span class="kt-cena"><small>od</small>${zl(u.c)} zł</span></div></a>`;
  const ZLEC = [
    { t: 'Przegląd wentylacji w biurowcu (3 piętra)', f: 'Biuro Nova Sp. z o.o.', b: '4 000–6 000 zł' },
    { t: 'Wymiana sprężarki w agregacie chłodniczym', f: 'Piekarnia Rynek', b: '2 500–3 500 zł' },
  ];
  const wierszZlecenia = (z, f = '') => `<a class="kt-wiersz" href="zapytanie.html"><span class="sp-grupa-znak">${aw({ firma: true, n: z.f, skrot: z.f.slice(0, 2).toUpperCase(), branza: 'Instalacje HVAC' }, 48)}</span><div class="s"><h3 class="kt-tyt">${fr(z.t, f)}</h3><p class="kt-meta">${z.f}</p></div><div class="kt-bok"><span class="kt-cena"><small>budżet</small>${z.b}</span></div></a>`;
  const wierszTekstu = (os, tyt, meta, href) => `<a class="kt-wiersz" href="${href}">${aw(os, 48)}<div class="s"><h3 class="kt-tyt">${tyt}</h3><p class="kt-meta">${meta}</p></div><div class="kt-bok"></div></a>`;

  // ═════════ /szukaj ═════════
  function szukaj() {
    const zal = STAN !== '' && !['krotka-gosc'].includes(STAN);
    const frazaDla = { brak: 'spawanie laserowe', krotka: 'h', 'krotka-gosc': 'h' };
    const fraza = frazaDla[STAN] ?? 'klimatyzacja';
    const zak = ['liderzy', 'zlecenia', 'wpisy', 'pytania'].includes(STAN) ? STAN : 'uslugi';
    const licz = { uslugi: 3, liderzy: 2, zlecenia: 2, wpisy: 1, pytania: 1 };
    const ET = { uslugi: 'Usługi', liderzy: 'Liderzy', zlecenia: 'Zlecenia', wpisy: 'Wpisy', pytania: 'Pytania' };
    const form = `<form class="kt-szukaj-duze" onsubmit="return false" role="search"><label class="sr" for="kq">Czego szukasz?</label><div class="pole">${I('magnifying-glass')}<input id="kq" name="q" type="search" maxlength="80" autocomplete="off" placeholder="np. rekrutacja zespołu sprzedaży" value="${['krotka', 'krotka-gosc'].includes(STAN) ? 'h' : fraza}"></div><button class="btn glowny" type="submit">Szukaj</button></form>`;
    let srodek, tabs = '';
    const tab = () => `<nav class="zakladki" data-przesuw aria-label="Kategorie wyników">${Object.keys(ET).map((k) => `<a href="${link('szukaj', k === 'uslugi' ? 'zalogowany' : k)}"${k === zak ? ' aria-current="page"' : ''}>${ET[k]} <span class="ile">${licz[k]}</span></a>`).join('')}</nav>`;
    if (STAN === 'ladowanie') srodek = ladowanie(5, 'Szukamy w Portalu');
    else if (STAN === 'blad') srodek = komunikat('cloud-slash', 'Nie udało się przeszukać Portalu', 'To po naszej stronie. Wpisana fraza zostaje w polu.', ponow);
    else if (STAN === 'krotka' || STAN === 'krotka-gosc') srodek = komunikat('magnifying-glass', 'Wpisz, czego szukasz', 'Przeszukamy naraz usługi Liderów, katalog Liderów, otwarte zlecenia, wpisy społeczności i pytania w grupach. Fraza ma co najmniej 2 znaki.', `<a class="btn obrys" href="uslugi.html">Przeglądaj usługi</a>`);
    else if (STAN === 'brak') srodek = komunikat('magnifying-glass', 'Brak wyników dla „spawanie laserowe”', 'Spróbuj krótszej frazy albo innego słowa. Bardzo krótkich słów (jak „HR” czy „IT”) indeks nie widzi — szukaj ich przez tematy w katalogu usług.', `<a class="btn obrys" href="uslugi.html">Przeglądaj wszystkie usługi</a>`);
    else {
      tabs = tab();
      const kol = `<p class="kt-kolej">${I('sort-ascending')}${{ uslugi: 'Od najnowszych usług.', liderzy: 'Od najnowszych profili.', zlecenia: 'Od najnowszych zleceń.', wpisy: 'Od najnowszych wpisów.', pytania: 'Od najnowszych pytań.' }[zak]} Bez rankingu popularności.</p>`;
      const w = { uslugi: () => USL.map((u) => wierszUslugi(u, fraza)).join(''), liderzy: () => LID.slice(0, 2).map((l) => wierszLidera(l, '')).join(''),
        zlecenia: () => ZLEC.map((z) => wierszZlecenia(z, '')).join(''),
        wpisy: () => wierszTekstu({ n: P.bartek.n, lv: 5 }, 'Wspólna lista kontrolna przeglądu <mark class="kt-fr">klimatyzacji</mark> przed sezonem', `Wpis · ${P.bartek.n} · 2 dni temu`, 'wpis.html'),
        pytania: () => wierszTekstu({ n: 'Ewa Cis', lv: 0 }, 'Jaki czynnik do starszych jednostek kasetonowych przy wymianie sprężarki?', 'Pytanie w grupie HVAC i chłodnictwo · Rozwiązane', 'watek.html') }[zak];
      srodek = kol + w();
    }
    strona('szukaj', `${naglowek('Szukaj w Portalu', tabs)}${form}${srodek}`, { zal, lista: ['zalogowany', 'liderzy', 'zlecenia', 'wpisy', 'pytania', 'krotka', 'brak', 'ladowanie', 'blad'],
      bok: karta('Co przeszukujemy', `<p>Pięć miejsc naraz: <b>usługi</b>, <b>Liderzy</b>, otwarte <b>zlecenia</b>, <b>wpisy</b> i <b>pytania</b> w grupach.</p><p>Wyniki są od najnowszych. Nie układamy ich według popularności, a poziom Lidera to zapracowana Drabinka — nie miejsce w rankingu.</p>`) });
  }

  // ═════════ /liderzy ═════════
  function liderzy() {
    const zal = STAN === 'zalogowany';
    const BR = ['Instalacje HVAC', 'Fotowoltaika', 'Elektryka', 'Wykończenia', 'Instalacje sanitarne'];
    const filtr = STAN === 'filtr', rzadki = STAN === 'rzadki';
    const dane = filtr ? LID.filter((l) => l.br === 'Instalacje HVAC') : rzadki ? LID.slice(0, 2) : LID;
    const chipy = `<div class="kt-chipy"><nav class="chipy" aria-label="Branże"><a class="chip" href="${link('liderzy', zal ? 'zalogowany' : '')}"${filtr ? '' : ' aria-current="page"'}>Wszystkie</a>${BR.map((b) => `<a class="chip" href="${link('liderzy', 'filtr')}"${filtr && b === 'Instalacje HVAC' ? ' aria-current="page"' : ''}>${b}</a>`).join('')}</nav></div>`;
    const filtry = `<form class="sp-szukaj" onsubmit="return false" role="search"><label class="sr" for="lq">Szukaj Lidera</label><input id="lq" type="search" placeholder="np. automatyzacja, serwis chłodnictwa" value="${STAN === 'brak' ? 'spawanie' : ''}"><label class="sr" for="lb">Branża</label><select id="lb" class="rn-sel"><option>Wszystkie branże</option>${BR.map((b) => `<option${filtr && b === 'Instalacje HVAC' ? ' selected' : ''}>${b}</option>`).join('')}</select><button class="btn obrys" type="submit">Filtruj</button></form>`;
    let srodek;
    if (STAN === 'ladowanie') srodek = ladowanie(6, 'Wczytywanie Liderów');
    else if (STAN === 'blad') srodek = komunikat('cloud-slash', 'Nie udało się wczytać Liderów', 'To po naszej stronie. Wybrana branża i fraza zostają.', ponow);
    else if (STAN === 'brak') srodek = komunikat('magnifying-glass', 'Brak Liderów spełniających kryteria', 'Spróbuj innej branży lub frazy — albo zostań pierwszym Liderem w tej specjalizacji.', `<a class="btn obrys" href="${link('liderzy')}">Wyczyść filtry</a>`);
    else srodek = `<p class="kt-kolej">${I('sort-ascending')}Od najnowszych profili. Bez rankingu — poziom to Drabinka zapracowana oceną po zleceniu albo uznaną odpowiedzią.</p><div class="sp-lista">${dane.map((l) => wierszLidera(l)).join('')}</div>${rzadki ? `<section class="sp-bramka">${I('seedling')}<div><h2>Społeczność Liderów dopiero rośnie</h2><p>Opisz, czego potrzebujesz — oferty złożą Liderzy z pasującym doświadczeniem.</p></div><a class="btn glowny" href="${link('zapytanie')}">Opisz potrzebę</a></section>` : STAN === 'filtr' ? '' : `<div class="wiecej"><button class="btn obrys" type="button">Pokaż więcej</button></div>`}`;
    strona('liderzy', `${naglowek('Liderzy')}<p class="kt-nota">Katalog Liderów w Portalu. <b>Poziom w Drabince zdobywa się wyłącznie realną pracą</b> — oceną po zleceniu albo uznaną odpowiedzią. To dowód, nie deklaracja.</p>${rzadki ? '' : chipy}${rzadki || STAN === 'ladowanie' || STAN === 'blad' ? '' : filtry}${srodek}`, { zal, lista: ['zalogowany', 'filtr', 'rzadki', 'brak', 'ladowanie', 'blad'],
      bok: karta('Jak czytać katalog', `<p>Poziom pokazuje, ile razy ktoś inny uznał pracę Lidera. Ocena i liczba zleceń pochodzą z zakończonych współprac.</p><p>Katalog nie liczy aktywności ani wejść na profil.</p>`) });
  }

  // ── Panele z uprawnieniem: moderator widzi moderację i ruch, admin także użytkowników ──
  const brakUpr = (akt, t, ktoMoze) => strona('profil', `${naglowek(t)}${komunikat('lock-simple', 'Ten widok jest dla ' + ktoMoze, 'Twoje konto nie ma do niego uprawnień. Nic tu nie zostało zmienione.', `<a class="btn glowny" href="profil.html">Wróć do panelu</a>`)}`, { zal: true, ja: P.ola, lista: [] });
  const gosc = (t) => strona('profil', `${naglowek(t)}${komunikat('user-circle', 'Zaloguj się, żeby zobaczyć ten widok', 'To narzędzie dla zespołu Portalu.', `<a class="btn glowny" href="logowanie.html">Zaloguj się</a>`)}`, { zal: false });
  const panel = (akt, t, srodek, lista, bok) => strona('', `${naglowek(t)}${srodek}`, { zal: true, ja: moder, lista, bok });

  // ═════════ /panel/moderacja ═════════
  function moderacja() {
    const T = 'Moderacja — otwarte sprawy';
    if (STAN === 'gosc') return gosc(T);
    if (STAN === 'brak-uprawnien') return brakUpr('profil', T, 'moderatorów');
    const wstep = `<p class="kt-nota">Dwa rodzaje spraw. <b>Zgłoszenia</b> od użytkowników dotyczą treści — możesz ją otworzyć i ukryć. <b>Sygnały antyfraudowe</b> wstrzymują punkty w karencji do decyzji człowieka: „Zwolnij” przywraca je do karencji, „Odrzuć” cofa trwale.</p>`;
    const akcje = (typ, kosz = false, wylacz = false) => `<div class="kt-akcje">${typ === 'sygnal' ? `<button class="btn glowny" type="button"${wylacz ? ' disabled' : ''}>${wylacz ? 'Zapisuję…' : 'Zwolnij punkty'}</button><button class="btn obrys groz" type="button"${wylacz ? ' disabled' : ''}>Odrzuć punkty</button>` : kosz ? '' : `<button class="btn glowny" type="button"${wylacz ? ' disabled' : ''}>${I('eye-slash')}${wylacz ? 'Zapisuję…' : 'Ukryj treść'}</button>`}<button class="btn obrys" type="button"${wylacz ? ' disabled' : ''}>Zamknij bez działania</button></div>`;
    const zgl = (typ, czas, powod, tr, wylacz = false, blad = false) => `<article class="kt-sprawa"><header><span class="kt-znacz zg">${I('flag')}Zgłoszenie</span><span class="kt-znacz">${typ}</span><time>${czas}</time></header><p class="kt-powod"><b>Powód zgłoszenia:</b> ${powod}</p>${tr}${blad ? `<p class="kt-blad-akcji" role="alert">${I('warning-circle')}<span>Nie udało się zapisać decyzji. Sprawa zostaje otwarta — spróbuj jeszcze raz.</span></p>` : ''}${akcje('zgl', tr.includes('zniklo'), wylacz)}</article>`;
    const tresc = (tyt, txt, aut, ukryta = false) => `<div class="kt-tresc">${tyt ? `<h3>${tyt}</h3>` : ''}<p>${txt}</p><span class="autor">Autor: ${aut}${ukryta ? ' · treść jest już ukryta' : ''}</span><a class="btn obrys maly" href="wpis.html" target="_blank" rel="noopener">${I('arrow-square-out')}Otwórz zgłoszoną treść</a></div>`;
    const sprawy = [
      zgl('Wpis portalowy', '01.12, 18:42', 'Reklama cudzej firmy w komentarzu', tresc('', 'Polecam serwis klimatyzacji Zimno-Ciepło, najtaniej w Trójmieście, dzwoń 500 000 000.', 'Kasia Wiśnia'), STAN === 'zapisuje', STAN === 'blad-akcji'),
      zgl('Pytanie w grupie', '30.11, 21:05', 'Pytanie nie dotyczy grupy', tresc('Czy ktoś poleca dobrego księgowego?', 'Szukam księgowej do małej firmy instalacyjnej, najlepiej z doświadczeniem w VAT-OSS.', 'Tomek Brzoza', true)),
      zgl('Post w grupie', '29.11, 09:12', 'Obraźliwy język', `<div class="kt-tresc zniklo">Zgłoszonej treści już nie ma — została usunięta przez autora albo w ramach usunięcia konta. Sprawę można zamknąć bez działania.</div>`),
      `<article class="kt-sprawa"><header><span class="kt-znacz sy">${I('shield-warning')}Sygnał</span><span class="kt-znacz">Sprawa punktowa</span><time>30.11, 14:20</time></header><p class="kt-powod">Wiele uznań od jednej osoby w krótkim czasie · Użytkownik: Ewa Cis · Wpis punktowy: pe_4K29x</p>${akcje('sygnal')}</article>`,
    ];
    let srodek;
    if (STAN === 'ladowanie') srodek = ladowanie(3, 'Wczytywanie spraw');
    else if (STAN === 'blad') srodek = bladEkranu('Nie udało się wczytać spraw');
    else if (STAN === 'pusta') srodek = komunikat('seal-check', 'Brak otwartych spraw', 'Wszystkie zgłoszenia i sygnały mają decyzję. Nowe pojawią się tutaj.', `<a class="btn obrys" href="analityka.html">Zobacz ruch</a>`);
    else srodek = sprawy.join('');
    panel('profil', T, wstep + srodek, ['pusta', 'zapisuje', 'blad-akcji', 'ladowanie', 'blad', 'brak-uprawnien', 'gosc'],
      karta('Zasada decyzji', `<p>Zwolnienie punktów nie nadaje ich — przywraca do karencji. Punkt może przyznać tylko drugi człowiek za pracę; moderator nigdy nie dopisuje punktów.</p><p>„Zamknij bez działania” zostawia treść widoczną.</p>`));
  }

  // ═════════ /panel/analityka ═════════
  function analityka() {
    const T = 'Ruch — ostatnie 14 dni';
    if (STAN === 'gosc') return gosc(T);
    if (STAN === 'brak-uprawnien') return brakUpr('profil', T, 'moderatorów');
    const dni = [['01.12', 214, 'Rejestracje: 3 · Potwierdzone adresy: 2 · Zlecenia: 1'], ['30.11', 187, 'Rejestracje: 2 · Potwierdzone adresy: 2 · Usługi: 1 · Pytania: 2'], ['29.11', 143, 'Rejestracje: 1 · Oferty: 2'], ['28.11', 96, 'Bez zdarzeń'], ['27.11', 128, 'Rejestracje: 2 · Potwierdzone adresy: 1 · Profile Lidera: 1'], ['26.11', 171, 'Rejestracje: 4 · Potwierdzone adresy: 3 · Zlecenia: 2 · Zapytania: 1']];
    const L = STAN === 'pusta' ? [0, 0, 0, 0, 0] : [2014, 41, 29, 17, 9];
    const lejek = `<dl class="kt-lejek" aria-label="Etapy lejka"><div><dt>Odsłony</dt><dd>${zl(L[0])}</dd><small>wejścia na strony</small></div>${['Rejestracje', 'Potwierdzone adresy', 'Profile (Lider lub Firma)', 'Pierwsze akcje'].map((e, i) => `<div><dt>${e}</dt><dd>${L[i + 1]}</dd><small>w 14 dób</small></div>`).join('')}</dl>`;
    // Kolejność alfabetyczna, nie od największej: lista ścieżek nie ma udawać rankingu popularności (ADR-010).
    const sc = [['/', 612], ['/inne', 41], ['/liderzy/:id', 138], ['/pytania', 96], ['/uslugi', 244], ['/zlecenia', 301]];
    let srodek;
    if (STAN === 'ladowanie') srodek = ladowanie(4, 'Wczytywanie ruchu');
    else if (STAN === 'blad') srodek = bladEkranu('Nie udało się wczytać ruchu');
    else if (STAN === 'pusta') srodek = `<div class="kt-bez"><b>Jeszcze nic tu nie ma.</b> Zliczanie działa od wdrożenia — dane pojawią się po pierwszych wejściach. Pusta tabela dziś nie znaczy, że licznik nie działa; znaczy, że nikt jeszcze nie wszedł.</div>${lejek}`;
    else srodek = `${lejek}<h2 class="kt-h2">Doby (UTC), od najnowszej</h2>${dni.map(([d, v, z]) => `<div class="kt-doba"><time>${d}</time><b aria-label="Odsłony: ${v}">${v}</b><span>${z}</span></div>`).join('')}<h2 class="kt-h2">Ścieżki w 14 dobach, alfabetycznie</h2><p class="kt-nota">Identyfikatory treści sprowadzone do <code>:id</code>, adresy spoza Portalu do <code>/inne</code> — liczy się gdzie ludzie odpadają, nie kto co otworzył.</p>${sc.map(([s, v]) => `<div class="kt-sciezka"><code>${s}</code><b>${v}</b></div>`).join('')}`;
    panel('profil', T, `<p class="kt-nota">Liczby zbierane u nas, bez cookies, bez zewnętrznej analityki i bez danych pozwalających wskazać osobę. Odsłony są poglądowe: nie odróżniamy powracającego czytelnika od nowego i nie liczymy unikalnych użytkowników.</p>${srodek}`, ['pusta', 'ladowanie', 'blad', 'brak-uprawnien', 'gosc'],
      karta('Czego tu nie ma', `<p>Wykresów, wskaźników wzrostu ani porównań „vs. wczoraj”. Przy kilkudziesięciu osobach każda wizualizacja dorobiłaby liczbom dramaturgię, której nie mają.</p><p>Lejek liczy pracę (zlecenia, oferty, usługi, pytania), nie wpisy w strumieniu.</p>`));
  }

  // ═════════ /panel/uzytkownicy ═════════
  function uzytkownicy() {
    const T = 'Użytkownicy';
    if (STAN === 'gosc') return gosc(T);
    if (STAN === 'brak-uprawnien') return brakUpr('profil', T, 'administratorów');
    const U = [
      { n: 'Marek Dąbrowski', e: 'marek@przyklad.pl', h: 'marek', r: 'ADMIN', od: '12.03.2026', ja: true, lv: 4 },
      { n: 'Ewa Cis', e: 'ewa.cis@przyklad.pl', h: 'ewacis', r: 'MODERATOR', od: '04.05.2026', lv: 3 },
      { n: 'Kuba Grab', e: 'kuba@przyklad.pl', h: 'kubagrab', r: 'USER', od: '18.06.2026', lv: 3 },
      { n: 'Tomek Brzoza', e: 'tomek@przyklad.pl', h: null, r: 'USER', od: '02.09.2026', lv: 2, nieop: true },
    ];
    const RL = { USER: 'Użytkownik', MODERATOR: 'Moderator', ADMIN: 'Admin' };
    const wiersz = (u) => {
      const potw = STAN === 'potwierdz' && u.n === 'Kuba Grab';
      const zap = STAN === 'zapisuje' && u.n === 'Kuba Grab';
      const bl = STAN === 'blad-zmiany' && u.n === 'Kuba Grab';
      const btn = u.r === 'ADMIN' ? `<span class="nota">${u.ja ? 'To Twoje konto — własnej roli nie zmienisz.' : 'Rolą ADMIN zarządza się poza aplikacją.'}</span>` : u.r === 'MODERATOR' ? `<button class="btn obrys" type="button">Odbierz moderatora</button>` : `<button class="btn glowny" type="button"${zap ? ' disabled' : ''}>${zap ? 'Zapisuję…' : 'Mianuj moderatorem'}</button>`;
      return `<div class="kt-uzytk">${aw({ n: u.n, lv: u.lv }, 44)}<div class="s"><div class="imie">${u.n}<span class="kt-znacz${u.r === 'MODERATOR' ? ' zg' : ''}">${RL[u.r]}</span>${u.nieop ? `<span class="kt-znacz">${I('envelope-simple')}e-mail niepotwierdzony</span>` : ''}</div><p class="pod">${u.e}${u.h ? ` · @${u.h}` : ''} · konto od ${u.od}</p></div>${btn}
        ${potw ? `<div class="kt-potw" role="group" aria-label="Potwierdź zmianę roli"><p>Kuba Grab zostanie <b>wylogowany wszędzie</b> i po ponownym zalogowaniu zobaczy uprawnienia moderatora.</p><button class="btn glowny" type="button">Mianuj</button><button class="btn obrys" type="button">Anuluj</button></div>` : ''}
        ${bl ? `<p class="kt-blad-akcji" role="alert" style="grid-column:1/-1">${I('warning-circle')}<span>Nie udało się zmienić roli. Nic nie zostało zapisane — spróbuj jeszcze raz.</span></p>` : ''}</div>`;
    };
    const form = `<form class="sp-szukaj" onsubmit="return false" role="search"><label class="sr" for="uq">Szukaj użytkownika</label><input id="uq" type="search" placeholder="E-mail, nazwa albo @uchwyt" value="${STAN === 'brak' ? 'zenon' : ''}"><button class="btn obrys" type="submit">Szukaj</button></form>`;
    let srodek;
    if (STAN === 'ladowanie') srodek = ladowanie(4, 'Wczytywanie użytkowników');
    else if (STAN === 'blad') srodek = bladEkranu('Nie udało się wczytać użytkowników');
    else if (STAN === 'brak') srodek = komunikat('magnifying-glass', 'Brak użytkowników dla „zenon”', 'Sprawdź pisownię albo szukaj po fragmencie e-maila.', `<a class="btn obrys" href="${link('uzytkownicy')}">Wyczyść</a>`);
    else srodek = U.map(wiersz).join('');
    panel('profil', T, `<p class="kt-nota">Nadawanie i odbieranie roli <b>moderatora</b>. Zmiana roli od razu wylogowuje tę osobę wszędzie — po ponownym zalogowaniu widzi już nowe uprawnienia. Rolą ADMIN zarządza się poza aplikacją.</p>${form}${srodek}`, ['potwierdz', 'zapisuje', 'blad-zmiany', 'brak', 'ladowanie', 'blad', 'brak-uprawnien', 'gosc'],
      karta('Czym różnią się role', `<p><b>Moderator</b> rozstrzyga zgłoszenia i sygnały oraz widzi ruch. <b>Admin</b> dodatkowo nadaje tę rolę.</p><p>Żadna rola nie daje punktów ani poziomu w Drabince.</p>`));
  }

  Object.assign(window.Pro, { szukaj, liderzy, moderacja, analityka, uzytkownicy });
})();
