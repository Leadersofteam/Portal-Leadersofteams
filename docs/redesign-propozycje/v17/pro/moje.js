// Portal Liderów — P3 „Moje” (makieta 01.12.2026): Pro.panel(), panelUslugi/Oferty/Zlecenia/Zapisane/Ulubione/Punkty/Konto/Profil/Zapros(), powiadomienia(), weryfikacja().
// Ładować po pro.js. Parametry: ?motyw=dark|light, ?stan=… (lista w README). Rola = stan: lider (domyślnie), firma, nowy, moderator, admin.
// Zasada: „co mam dziś zrobić”, nie pulpit. Lista działań składa się z istniejących danych (/me/notifications, /me/listings, /me/offers, /me/orders,
// /me/onboarding) — nie ma endpointu „zadania”. Granice: ADR-004 (zaproszenia i logowanie = 0 pkt), ADR-010 (zero liczników wyświetleń i serii). Dane fikcyjne.
(() => {
  const { q, STAN, P, I, aw, odz, nav, gora, dolny, stopka, stany, kartaDrabinki, komunikat, sz, bladEkranu } = Pro.h;
  const M = q.get('motyw') || '';
  const link = (p, s = '') => `${p}.html?stan=${s}&motyw=${M}`;
  const ROLE = ['firma', 'nowy', 'moderator', 'admin'];
  const rola = ROLE.includes(STAN) ? STAN : 'lider';
  const firma = rola === 'firma';
  const ja = firma ? { n: 'Jan Dąb', lv: 0 } : rola === 'nowy' ? { n: 'Ola Wrzos', lv: 0 } : P.ola;
  const staff = rola === 'moderator' || rola === 'admin';
  const wstecz = (t, h) => `<a class="rn-wstecz" href="${h}">${I('arrow-left')}${t}</a>`;
  const info = (ik, html, kl = '', ak = '') => `<div class="info ${kl}" role="${kl === 'zle' ? 'alert' : 'status'}">${I(ik)}<div>${html}</div>${ak ? `<div class="ak">${ak}</div>` : ''}</div>`;
  const pole = (id, et, wej, { pom = '', err = '', licz = '' } = {}) => `<div class="pf${err ? ' zle' : ''}"><label for="${id}">${et}${licz ? `<small>${licz}</small>` : ''}</label>${wej}${err ? `<span class="err" id="${id}-e">${I('warning-circle')}${err}</span>` : ''}${pom ? `<span class="pom">${pom}</span>` : ''}</div>`;
  const inp = (id, v = '', ph = '', typ = 'text', ex = '') => `<input id="${id}" type="${typ}" value="${v}" placeholder="${ph}" ${ex}>`;
  const odm = (n, a, b, c) => (n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);

  // Karta wiersza listy: ikona · tytuł + kontekst · czas + jedno działanie
  const w = (ik, tyt, ctx, czas, cta, { nowe = false, pilne = false, h = '#', ik2 = '', gl = false } = {}) =>
    `<li class="mj-w${pilne ? ' pilne' : ''}"><span class="mj-ik">${I(ik)}</span><div class="mj-t"><b>${nowe ? '<span class="mj-nowe">nowe</span>' : ''}${tyt}</b><small>${ctx}</small></div><div class="mj-p">${czas ? `<time>${czas}</time>` : ''}${cta ? `<a class="btn ${gl ? 'glowny' : 'obrys'}" href="${h}">${ik2}${cta}</a>` : ''}</div></li>`;
  const sek = (id, t, lista, pusta, prawy = '') => `<section aria-labelledby="${id}"><h2 class="mj-h" id="${id}">${t}${prawy}</h2>${lista ? `<ul class="mj-lista">${lista}</ul>` : `<p class="mj-pusta">${pusta}</p>`}</section>`;

  // ── Zakładki panelu zależne od roli ──
  function zakladki(akt) {
    const T = firma
      ? [['panel', 'Dziś'], ['panel-zlecenia', 'Zlecenia firmy'], ['panel-zapisane', 'Zapisane'], ['panel-konto', 'Konto i dane']]
      : [['panel', 'Dziś'], ['panel-profil', 'Profil'], ['panel-uslugi', 'Usługi'], ['panel-oferty', 'Oferty'], ['panel-zapisane', 'Zapisane'], ['panel-punkty', 'Punkty'], ['panel-konto', 'Konto i dane']];
    return `<nav class="zakladki mj-zak" data-przesuw aria-label="Panel">${T.map(([k, t]) => `<a href="${link(k, STAN)}"${k === akt || (akt === 'panel-ulubione' && k === 'panel-zapisane') ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;
  }
  function strona(akt, h1, tresc, { bok = '', lista = [], bez = false, wstep = '' } = {}) {
    document.body.innerHTML = `${gora(ja)}<div class="rama${bok ? '' : ' szeroka'}">${nav('panel', ja)}<main class="kolumna" id="tresc"><div class="naglowek"><h1>${h1}</h1></div>${bez ? '' : zakladki(akt)}${wstep ? `<p class="mj-wstep">${wstep}</p>` : ''}${tresc}<div class="mj-stopka-tel">${stopka()}</div></main>${bok ? `<aside class="bok"><div class="bok-lepki">${bok}${stopka()}</div></aside>` : ''}</div>${dolny('panel')}${stany(lista)}`;
    if (window.TloSiec) TloSiec();
    document.querySelectorAll('[data-przesuw] [aria-current="page"]').forEach((a) => { const r = a.parentElement; r.scrollLeft = a.offsetLeft - r.offsetLeft - (r.clientWidth - a.offsetWidth) / 2; });
  }
  const szkielet = () => `<div aria-busy="true" aria-label="Wczytywanie">${[0, 1, 2, 3].map(() => `<div class="mj-w" aria-hidden="true"><span class="sz kolo" style="width:40px;height:40px"></span><div style="display:grid;gap:8px">${sz('62%', 14)}${sz('84%', 11, 'm')}</div></div>`).join('')}</div>`;
  const wyjscie = (akt, h1, lista, opt = {}) => {
    if (STAN === 'ladowanie') return strona(akt, h1, szkielet(), { lista, ...opt, bok: '' }), true;
    if (STAN === 'blad') return strona(akt, h1, bladEkranu('Nie udało się wczytać tej strony'), { lista, ...opt, bok: '' }), true;
    return false;
  };
  const sciezki = `<section class="karta mj-bok-karta" aria-labelledby="mk"><header><h2 id="mk">Twoja strona</h2></header><div class="wnetrze"><div class="mj-kto">${aw(ja, 44)}<span><b>${ja.n}</b><small>@ola-wrzos</small></span></div><p>12 obserwujących · obserwujesz 8</p><a class="btn obrys" href="${link('profil')}">${I('user-circle')}Zobacz profil publiczny</a><a class="btn obrys" href="${link('panel-zapros', STAN)}">${I('paper-plane-tilt')}Zaproś Lidera</a><p>${I('seal-check')} Zaproszenie nie daje punktów ani prowizji.</p></div></section>`;
  const bokLidera = () => (rola === 'nowy' ? '' : kartaDrabinki()) + sciezki;
  const bokFirmy = `<section class="karta mj-bok-karta" aria-labelledby="mf"><header><h2 id="mf">Twoja firma</h2></header><div class="wnetrze"><div class="mj-kto">${aw(P.hotel, 44)}<span><b>Hotel Nad Zatoką</b><small>Hotelarstwo · Sopot</small></span></div><a class="btn obrys" href="${link('firma')}">${I('buildings')}Zobacz profil firmy</a><p>Chcesz też wykonywać zlecenia? <a class="mj-link" href="${link('panel-profil', 'nowy')}">Załóż profil Lidera</a></p></div></section>`;

  // ═════════ /panel — „Dziś” ═════════
  function panel() {
    const lista = ['firma', 'nowy', 'moderator', 'admin', 'niezweryfikowany', 'pusty', 'ladowanie', 'blad'];
    if (wyjscie('panel', 'Dziś', lista)) return;
    const imie = firma ? 'Jan' : 'Ola';
    const powit = `<div class="mj-powit"><h2>Cześć, ${imie}</h2><p>${firma ? 'Konto firmy Hotel Nad Zatoką' : 'ola.wrzos@przyklad.pl'}</p></div>`;
    const weryf = STAN === 'niezweryfikowany' ? info('envelope-simple', '<b>Potwierdź adres e-mail.</b> Wysłaliśmy link na ola.wrzos@przyklad.pl; bez niego nie opublikujesz usługi ani oferty.', '', `<button class="btn obrys" type="button">${I('paper-plane-tilt')}Wyślij link ponownie</button>`).replace('class="info', 'style="margin:8px 20px 0" class="info') : '';
    let glowne = '', rob = '';
    if (STAN === 'pusty') {
      rob = sek('d1', 'Do zrobienia', '', 'Nic teraz nie czeka na Twoją reakcję. Gdy ktoś odpowie na zlecenie, zapyta o usługę albo oceni pracę, zobaczysz to tutaj.') +
        sek('d2', 'Jeśli chcesz coś zacząć', w('chats-circle', 'Zadaj pytanie w swojej grupie', 'Punkt społeczności daje uznana odpowiedź (do +50) albo głos „Doceniam” członka grupy (do +10)', '', 'Pytania', { h: link('pytania') }) + w('clipboard-text', 'Zobacz otwarte zlecenia w swojej branży', 'Instalacje sanitarne · 14 otwartych', '', 'Zlecenia', { h: link('zlecenia') }), '');
    } else if (rola === 'nowy') {
      const k = (z, t, p, cta, h) => `<li class="mj-w"><span class="mj-ik" style="${z ? 'color:var(--success)' : ''}">${I(z ? 'check-circle' : 'circle-dashed')}</span><div class="mj-t"><b>${t}</b><small>${p}</small></div><div class="mj-p">${z ? '<span class="mj-st ok mj-t"><small>Zrobione</small></span>' : `<a class="btn obrys" href="${h}">${cta}</a>`}</div></li>`;
      rob = sek('d1', 'Trzy kroki na start', k(false, 'Uzupełnij profil Lidera', 'Branża i jedno zdanie o tym, w czym jesteś dobry', 'Uzupełnij', link('panel-profil', 'nowy')) + k(false, 'Opublikuj pierwszą usługę', 'Pakiety i widełki — Firmy szukają konkretów', 'Dodaj usługę', link('usluga-nowa')) + k(false, 'Zdobądź pierwszy szczebel', 'Zrealizowane zlecenie albo uznana odpowiedź w pytaniach grupy', 'Grupy', link('grupy')), '', `<button class="mj-link" type="button">Ukryj listę</button>`) +
        `<p class="mj-pusta">${I('seal-check')} Te kroki nie dają punktów. Punkt może dać Ci tylko drugi człowiek: ocena po zleceniu albo uznana odpowiedź.</p>`;
    } else if (firma) {
      rob = sek('d1', 'Do zrobienia', w('scales', '3 nowe oferty do zlecenia „Wymiana pomp obiegowych w kotłowni”', 'Porównaj je obok siebie, zanim wybierzesz Lidera', 'dziś', 'Porównaj oferty', { gl: true, nowe: true, pilne: true, h: link('porownanie') }) +
        w('package', 'Lider oddał pracę: „Przegląd instalacji grzewczej”', 'Sprawdź ją i potwierdź wykonanie — wtedy obie strony wystawiają oceny', 'wczoraj', 'Sprawdź pracę', { pilne: true, h: link('zlecenie') }) +
        w('note-pencil', 'Szkic zlecenia „Serwis klimatyzacji w recepcji”', 'Nie jest jeszcze widoczny dla Liderów', '28.11', 'Dokończ', { h: link('zlecenie-nowe') }), '') +
        sek('d2', 'Twoje zlecenia', w('clipboard-text', 'Wymiana pomp obiegowych w kotłowni', 'Otwarte na oferty · 3 oferty', '', 'Otwórz', { h: link('zlecenie') }) + w('clipboard-text', 'Przegląd instalacji grzewczej', 'Dostarczone · czeka na Twoje potwierdzenie', '', 'Otwórz', { h: link('zlecenie') }) + w('clipboard-text', 'Remont łazienki w pokoju 12', 'Zrealizowane', '', 'Otwórz', { h: link('zlecenie') }), '', `<a href="${link('panel-zlecenia', STAN)}">Wszystkie zlecenia firmy</a>`);
    } else {
      rob = sek('d1', 'Do zrobienia', w('handshake', 'Hotel Nad Zatoką przyjął Twoją ofertę', 'Wymiana pomp obiegowych w kotłowni — ustalcie szczegóły w rozmowie', '2 godz. temu', 'Otwórz rozmowę', { gl: true, nowe: true, pilne: true, h: link('zlecenie') }) +
        w('chat-teardrop-text', 'Nowe zapytanie o usługę „Przegląd instalacji HVAC przed sezonem”', 'Piekarnia Złoty Kłos', 'wczoraj', 'Odpowiedz', { nowe: true, h: link('zapytanie') }) +
        w('star', 'Zlecenie potwierdzone — wystaw ocenę firmie', 'Kamienica Pod Lipą · obie oceny publikują się naraz', '29.11', 'Oceń', { h: link('zlecenie') }) +
        w('check-square', 'Ktoś odpowiedział na Twoje pytanie „Jaki czynnik do starszych jednostek kasetonowych?”', 'Uznaj odpowiedź, jeśli rozwiązuje problem', '28.11', 'Zobacz odpowiedź', { h: link('watek') }) +
        w('note-pencil', 'Szkic usługi „Serwis klimatyzacji kasetonowej”', 'Opublikuj, żeby Firmy mogły ją znaleźć', '27.11', 'Dokończ', { h: link('usluga-edycja') }), '');
      glowne = sek('d2', 'W toku', w('paper-plane-tilt', 'Oferty czekające na decyzję', '2 złożone · ostatnia: „Remont kotłowni w pensjonacie”', '', 'Moje oferty', { h: link('panel-oferty', STAN) }) + w('storefront', 'Usługi', '2 opublikowane · 1 szkic · 1 zapytanie bez odpowiedzi', '', 'Moje usługi', { h: link('panel-uslugi', STAN) }) + w('bookmark-simple', 'Zapisane', 'Wpisy i pytania, do których chcesz wrócić', '', 'Otwórz', { h: link('panel-zapisane', STAN) }), '');
    }
    const mod = staff ? sek('dm', 'Moderacja', w('shield-check', '5 otwartych spraw czeka na decyzję', 'Zgłoszenia treści i użytkowników', 'od 3 dni', 'Przejdź do moderacji', { pilne: true, h: 'moderacja.html' }) + (rola === 'admin' ? w('users-three', 'Użytkownicy i role', 'Zmiana roli, blokady, historia', '', 'Użytkownicy', { h: 'uzytkownicy.html' }) + w('chart-line', 'Ruch z ostatnich 14 dni', 'Dla zespołu, nie dla użytkowników; liczby zbiorcze bez imion', '', 'Ruch', { h: 'analityka.html' }) : ''), '') : '';
    const drab = rola === 'lider' || staff ? `<div class="mj-tel"><a class="pasek-drabinki" href="${link('drabinka')}">${aw(P.ola, 40, true)}<span class="t"><b>Specjalista · 770 pkt</b><small>730 do „Ekspert” · +150 dojrzewa</small></span>${I('caret-right')}</a></div>` : '';
    const stronaTel = firma ? `<div class="mj-tel">${sek('dt', 'Twoja firma', w('buildings', 'Hotel Nad Zatoką', 'Hotelarstwo · Sopot', '', 'Profil firmy', { h: link('firma') }), '')}</div>` : rola === 'nowy' ? '' : `<div class="mj-tel">${sek('dt', 'Twoja strona', w('user-circle', 'Profil publiczny', '@ola-wrzos · 12 obserwujących', '', 'Zobacz', { h: link('profil') }) + w('paper-plane-tilt', 'Zaproś Lidera', 'Zaproszenie nie daje punktów ani prowizji', '', 'Zaproś', { h: link('panel-zapros', STAN) }), '')}</div>`;
    strona('panel', 'Dziś', powit + weryf + mod + rob + drab + glowne + stronaTel, { bok: firma ? bokFirmy : bokLidera(), lista });
  }

  // ═════════ /panel/uslugi ═════════
  function panelUslugi() {
    const lista = ['pusty', 'brak-profilu', 'ladowanie', 'blad'];
    if (wyjscie('panel-uslugi', 'Usługi', lista)) return;
    if (STAN === 'brak-profilu') return strona('panel-uslugi', 'Usługi', komunikat('identification-card', 'Najpierw utwórz profil Lidera', 'Usługi publikuje się z profilu Lidera: branża i jedno zdanie o tym, w czym jesteś dobry.', `<a class="btn glowny" href="${link('panel-profil', 'nowy')}">${I('plus')}Utwórz profil Lidera</a>`), { lista });
    const pusty = STAN === 'pusty';
    const st = (t, kl = '') => `<span class="mj-st ${kl}">${t}</span>`;
    const us = (t, s, kl, cena, h) => w('storefront', t, `${st(s, kl)} · ${cena}`, '', 'Edytuj', { h });
    strona('panel-uslugi', 'Usługi', `<div class="mj-przyciski"><a class="btn glowny" href="${link('usluga-nowa')}">${I('plus')}Nowa usługa</a></div>` +
      sek('u1', 'Twoje usługi', pusty ? '' : us('Przegląd instalacji HVAC przed sezonem', 'Opublikowana', 'ok', 'od 450 zł', link('usluga-edycja')) + us('Montaż pompy ciepła powietrze–woda', 'Opublikowana', 'ok', 'od 2 400 zł', link('usluga-edycja')) + us('Serwis klimatyzacji kasetonowej', 'Szkic · nie widać jej w katalogu', '', 'od 380 zł', link('usluga-edycja', 'szkic')) + us('Wymiana grzejników w lokalu', 'Zarchiwizowana', '', 'od 900 zł', link('usluga-edycja', 'archiwum')),
        'Nie masz jeszcze żadnej usługi. Opublikuj pierwszą: pakiety i widełki cenowe, bez wymogu dodawania zdjęć na start.') +
      sek('u2', 'Zapytania o Twoje usługi', pusty ? '' : w('chat-teardrop-text', 'Piekarnia Złoty Kłos', `„Przegląd instalacji HVAC przed sezonem” · <span class="mj-st">Otwarte</span>`, 'wczoraj', 'Odpowiedz', { nowe: true, h: link('zapytanie') }) + w('chat-teardrop-text', 'Biuro Rachunkowe Kalkulus', `„Montaż pompy ciepła powietrze–woda” · <span class="mj-st ok">Zamienione w zlecenie</span>`, '24.11', 'Otwórz', { h: link('zapytanie') }), 'Gdy Firma zapyta o usługę, rozmowa pojawi się tutaj.'), { lista });
  }

  // ═════════ /panel/oferty ═════════
  function panelOferty() {
    const lista = ['pusty', 'wycofanie', 'ladowanie', 'blad'];
    if (wyjscie('panel-oferty', 'Oferty', lista)) return;
    const pusty = STAN === 'pusty';
    const of = (t, f, s, kl, kw, ak, h = link('zlecenie')) => w('paper-plane-tilt', t, `${f} · <span class="mj-st ${kl}">${s}</span> · ${kw}`, '', ak, { h });
    const okno = STAN === 'wycofanie' ? `<div class="mj-okno" role="alertdialog" aria-labelledby="ow"><h3 id="ow">Wycofać ofertę?</h3><p>„Remont kotłowni w pensjonacie” · 22 500 zł. Firma przestanie ją widzieć na liście ofert. Możesz złożyć nową, dopóki zlecenie jest otwarte.</p><div class="mj-przyciski" style="padding:0"><button class="btn grozny" type="button">Tak, wycofaj</button><button class="btn obrys" type="button">Zostaw ofertę</button></div></div>` : '';
    strona('panel-oferty', 'Oferty', `<p class="mj-wstep">Oferty składasz na stronie zlecenia. Tu śledzisz, co z nimi dalej; złożoną ofertę możesz wycofać.</p>${okno}` +
      sek('o1', 'Twoje oferty', pusty ? '' : of('Wymiana pomp obiegowych w kotłowni', 'Hotel Nad Zatoką', 'Zaakceptowana', 'ok', '14 800 zł, 12 dni', 'Rozmowa') + of('Remont kotłowni w pensjonacie', 'Pensjonat Leśna Cisza', 'Złożona', '', '22 500 zł, 21 dni', 'Otwórz') + of('Modernizacja węzła cieplnego', 'Kamienica Pod Lipą', 'Złożona', '', '9 300 zł, 8 dni', 'Otwórz') + of('Instalacja wentylacji w piekarni', 'Piekarnia Złoty Kłos', 'Odrzucona', '', '17 000 zł, 18 dni', 'Zobacz') + of('Serwis kotła kondensacyjnego', 'Biuro Rachunkowe Kalkulus', 'Wycofana', '', '1 200 zł, 2 dni', 'Zobacz'),
        'Nie złożyłeś jeszcze żadnej oferty. Zlecenia z Twojej branży znajdziesz w katalogu.') + (pusty ? `<div class="mj-przyciski"><a class="btn glowny" href="${link('zlecenia')}">Przeglądaj zlecenia</a></div>` : ''), { lista });
  }

  // ═════════ /panel/zlecenia (firma) ═════════
  function panelZlecenia() {
    const lista = ['firma', 'pusty', 'brak-firmy', 'ladowanie', 'blad'];
    if (wyjscie('panel-zlecenia', 'Zlecenia firmy', lista)) return;
    if (STAN === 'brak-firmy') return strona('panel-zlecenia', 'Zlecenia firmy', komunikat('buildings', 'Najpierw dodaj firmę', 'Zlecenia publikuje się w imieniu firmy. Zajmie to minutę.', `<a class="btn glowny" href="${link('firma-nowa')}">${I('plus')}Dodaj firmę</a>`), { lista });
    const pusty = STAN === 'pusty';
    const z = (t, s, o, h = link('zlecenie')) => w('clipboard-text', t, `${s}${o ? ` · ${o}` : ''}`, '', 'Otwórz', { h });
    strona('panel-zlecenia', 'Zlecenia firmy', `<div class="mj-przyciski"><a class="btn glowny" href="${link('zlecenie-nowe')}">${I('plus')}Nowe zlecenie</a></div>` +
      sek('z1', 'Zlecenia Hotel Nad Zatoką', pusty ? '' : z('Wymiana pomp obiegowych w kotłowni', 'Otwarte na oferty', '3 oferty') + z('Przegląd instalacji grzewczej', 'Dostarczone', 'czeka na Twoje potwierdzenie') + z('Serwis klimatyzacji w recepcji', 'Szkic', '') + z('Remont łazienki w pokoju 12', 'Zrealizowane', 'ocenione obustronnie') + z('Malowanie klatki schodowej', 'Anulowane', ''),
        'Firma nie ma jeszcze zleceń. Opisz potrzebę, a Liderzy odpowiedzą ofertami.'), { lista, bok: firma ? bokFirmy : '' });
  }

  // ═════════ /panel/zapisane + ulubione ═════════
  function panelZapisane(ulub) {
    const lista = ['pusty', 'ladowanie', 'blad'];
    const akt = ulub ? 'panel-ulubione' : 'panel-zapisane';
    if (wyjscie(akt, 'Zapisane', lista)) return;
    const pusty = STAN === 'pusty';
    const pod = `<nav class="filtry" data-przesuw aria-label="Rodzaj"><a class="filtr" href="${link('panel-zapisane', STAN)}" aria-pressed="${!ulub}">Wpisy i pytania</a><a class="filtr" href="${link('panel-ulubione', STAN)}" aria-pressed="${!!ulub}">Ulubione usługi</a></nav>`;
    const l = ulub
      ? sek('s1', 'Ulubione usługi', pusty ? '' : w('heart', 'Przegląd instalacji HVAC przed sezonem', 'Ola Wrzos · od 450 zł', '', 'Zobacz', { h: link('usluga') }) + w('heart', 'Montaż rekuperacji w domu jednorodzinnym', 'Bartek Lis · od 5 800 zł', '', 'Zobacz', { h: link('usluga') }), 'Nic tu jeszcze nie leży. Serduszko przy usłudze dodaje ją do tej listy.')
      : sek('s1', 'Zapisane', pusty ? '' : w('bookmark-simple', 'Co musi być w protokole pomiarów, żeby odbiór przeszedł za pierwszym razem?', 'Pytanie · grupa Formalności i odbiory', '4 godz. temu', 'Otwórz', { h: link('watek') }) + w('bookmark-simple', 'Jak rozpisujecie harmonogram, gdy lokal musi działać w trakcie prac?', 'Pytanie · grupa Wykończenia lokali usługowych', '26.11', 'Otwórz', { h: link('watek') }) + w('bookmark-simple', 'Wpis Igi Sosny o odbiorach częściowych', 'Wpis w strumieniu', '22.11', 'Otwórz', { h: link('wpis') }), 'Nic tu jeszcze nie leży. Zakładka przy wpisie albo pytaniu dodaje je do tej listy.');
    strona(akt, 'Zapisane', `<div style="padding:12px 20px 0">${pod}</div>${l}${pusty ? '' : `<div class="wiecej"><button class="btn obrys" type="button">Pokaż więcej</button></div>`}`, { lista });
  }

  // ═════════ /panel/punkty ═════════
  function panelPunkty() {
    const lista = ['pusty', 'ladowanie', 'blad'];
    if (wyjscie('panel-punkty', 'Punkty', lista)) return;
    const pusty = STAN === 'pusty';
    const h = (ik, t, ctx, d, kw, oczek) => `<li class="mj-w mj-hist"><span class="mj-ik">${I(ik)}</span><div class="mj-t"><b>${t}</b><small>${ctx} · ${d}</small></div><div class="kw${oczek ? ' oczek' : ''}">${oczek ? `+${kw} dojrzewa` : `+${kw}`}</div></li>`;
    strona('panel-punkty', 'Punkty', `<p class="mj-wstep">Punkt zawsze daje <b>drugi człowiek</b>: ocena po zrealizowanym zleceniu albo uznana odpowiedź. Nowy punkt dojrzewa 7 dni. <a class="mj-link" href="${link('drabinka')}">Pełne zasady Drabinki</a></p>` +
      (pusty ? komunikat('footprints', 'Jeszcze bez punktów', 'Pierwszy punkt pojawi się po zrealizowanym zleceniu z oceną albo po uznanej odpowiedzi w grupie.', `<a class="btn glowny" href="${link('pytania')}">Zobacz pytania w grupach</a>`) :
        sek('p1', 'Skąd masz punkty', h('star', 'Ocena 5 od Hotel Nad Zatoką', 'Zlecenie „Przegląd instalacji grzewczej”', '29.11', 100, true) + h('seal-check', 'Odpowiedź uznana przez Ewę Cis', 'Pytanie o czynnik do jednostek kasetonowych', '26.11', 50, true) + h('star', 'Ocena 4 od Kamienica Pod Lipą', 'Zlecenie „Modernizacja węzła cieplnego”', '12.11', 80) + h('seal-check', 'Głos „Doceniam” od Tomka Brzozy', 'Odpowiedź w grupie Formalności', '08.11', 10) + h('star', 'Ocena 5 od Piekarnia Złoty Kłos', 'Zlecenie „Wentylacja zaplecza”', '30.10', 100), '') + `<div class="wiecej"><button class="btn obrys" type="button">Pokaż więcej</button><small class="num">5 z 23 wpisów</small></div>`), { lista, bok: pusty ? '' : kartaDrabinki() });
  }

  // ═════════ /panel/konto ═════════
  function panelKonto() {
    const lista = ['firma', 'usun', 'usuwanie-blad', 'dane-gotowe', 'ladowanie', 'blad'];
    if (wyjscie('panel-konto', 'Konto i dane', lista)) return;
    const okno = STAN.startsWith('usun') || STAN === 'usuwanie-blad' ? `<div class="mj-okno" role="alertdialog" aria-labelledby="ok"><h3 id="ok">Usunąć konto?</h3><p>Tej operacji nie cofniesz. Wpisz swój adres e-mail, żeby potwierdzić.</p>${pole('pot', 'Adres e-mail', inp('pot', STAN === 'usuwanie-blad' ? 'ola.wrzos@przyklad.pl' : '', 'ola.wrzos@przyklad.pl', 'email'), { err: STAN === 'usuwanie-blad' ? 'Nie udało się usunąć konta. Spróbuj za chwilę; nic nie zostało zmienione.' : '' })}<div class="mj-przyciski" style="padding:12px 0 0"><button class="btn grozny" type="button">${I('trash')}Usuń konto na stałe</button><button class="btn obrys" type="button">Anuluj</button></div></div>` : '';
    const dane = STAN === 'dane-gotowe' ? info('check-circle', '<b>Plik z danymi jest gotowy.</b> Pobrał się na Twoje urządzenie (JSON).', 'ok').replace('class="info', 'style="margin:8px 20px 0" class="info') : '';
    strona('panel-konto', 'Konto i dane', `${dane}${okno}<div class="mj-wf"><dl class="mj-dl"><div><dt>Adres e-mail</dt><dd>ola.wrzos@przyklad.pl · potwierdzony</dd></div><div><dt>Rola</dt><dd>${firma ? 'Użytkownik · konto firmy' : 'Użytkownik'}</dd></div></dl></div>
      <section class="mj-blok"><h3>Powiadomienia e-mail</h3><div class="mj-przel"><p>Tygodniowe podsumowanie: nowe zlecenia w Twojej branży i odpowiedzi na pytania. Bez przypomnień o logowaniu.</p><button type="button" role="switch" aria-checked="true" aria-label="Podsumowanie e-mail"></button></div></section>
      <section class="mj-blok"><h3>Pobierz swoje dane</h3><p>Plik JSON z profilem, usługami, ofertami, wpisami i ocenami. Przygotowujemy go od ręki.</p><button class="btn obrys" type="button">${I('download-simple')}Pobierz dane</button></section>
      ${STAN.startsWith('usun') || STAN === 'usuwanie-blad' ? '' : `<section class="mj-blok groza"><h3>Usuń konto</h3><p>Co znika bezpowrotnie:</p><ul><li>profil, usługi, szkice i portfolio,</li><li>zapisane, ulubione i powiadomienia,</li><li>dostęp do konta i grup.</li></ul><p>Co zostaje, ale bez powiązania z Tobą: oceny i uznane odpowiedzi, które inni zbudowali na Twojej pracy (jako „Usunięte konto”).</p><button class="btn grozny" type="button">${I('trash')}Usuń konto</button></section>`}
      <div class="mj-przyciski" style="padding-bottom:24px"><button class="btn obrys" type="button">${I('sign-out')}Wyloguj się</button></div>`, { lista });
  }

  // ═════════ /panel/profil ═════════
  function panelProfil() {
    const lista = ['nowy', 'bledy', 'ladowanie', 'blad'];
    if (wyjscie('panel-profil', 'Profil Lidera', lista)) return;
    const nowy = STAN === 'nowy', err = STAN === 'bledy';
    const por = (t, o) => `<li class="mj-w"><span class="mj-ik">${I('image')}</span><div class="mj-t"><b>${t}</b><small>${o}</small></div><div class="mj-p"><button class="btn obrys" type="button">Usuń</button></div></li>`;
    strona('panel-profil', 'Profil Lidera', `<div class="mj-wf"><p class="mj-wstep" style="padding:4px 0 0">${nowy ? 'Profil jest warunkiem publikowania usług i składania ofert. Wystarczy branża i jedno zdanie.' : 'Tak widzą Cię Firmy w katalogu Liderów. <a class="mj-link" href="' + link('profil') + '">Zobacz profil publiczny</a>'}</p>
      ${err ? info('warning-circle', '<b>Nie zapisaliśmy profilu.</b> Popraw zaznaczone pole.', 'zle') : ''}
      <form onsubmit="return false"><div class="fs">
        <div class="pf"><span class="et">Zdjęcie profilowe</span><div class="mj-kto" style="display:flex;align-items:center;gap:14px">${aw(nowy ? { n: 'Ola Wrzos', lv: 0 } : ja, 64)}<span style="display:flex;flex-wrap:wrap;gap:8px"><button class="btn obrys" type="button">${I('upload-simple')}Wybierz zdjęcie</button>${nowy ? '' : '<button class="btn obrys" type="button">Usuń zdjęcie</button>'}</span></div><span class="pom">JPEG, PNG lub WebP, do 5 MB. Widoczne w katalogu Liderów.</span></div>
        ${pole('branza', 'Branża / kompetencja', `<select id="branza"><option>${nowy ? 'Wybierz branżę' : 'Instalacje sanitarne'}</option></select>`)}
        ${pole('nagl', 'Nagłówek: kim jesteś', inp('nagl', err ? 'HVAC' : nowy ? '' : 'Instalatorka sanitarna i HVAC, Trójmiasto', 'np. Instalator HVAC z 10-letnim stażem', 'text', err ? 'aria-invalid="true" aria-describedby="nagl-e"' : ''), { licz: 'min. 5 znaków', err: err ? 'Nagłówek ma mieć co najmniej 5 znaków.' : '' })}
        ${pole('bio', 'O Tobie', '<textarea id="bio" rows="4"></textarea>', { licz: 'opcjonalnie' })}</div>
        <div class="mj-pasek"><span class="sp"></span><button class="btn glowny" type="button">${nowy ? 'Utwórz profil' : 'Zapisz profil'}</button></div></form>
      ${nowy ? '' : `<h2 class="mj-h" style="padding-left:0;padding-right:0">Portfolio<small>Firmy widzą je na Twoim profilu</small></h2><ul class="mj-lista mj-lista-w">${por('Kotłownia w pensjonacie, Sopot', 'Link i zdjęcie dodane')}${por('Węzeł cieplny, kamienica w Gdyni', 'Bez zdjęcia')}</ul>
      <form onsubmit="return false"><div class="fs" style="margin-top:16px">${pole('pt', 'Tytuł projektu', inp('pt'))}${pole('pu', 'Link', inp('pu', '', 'https://', 'url'), { licz: 'opcjonalnie' })}${pole('pd', 'Opis', '<textarea id="pd" rows="3"></textarea>', { licz: 'opcjonalnie' })}</div><div class="mj-pasek"><span class="sp"></span><button class="btn obrys" type="button">${I('plus')}Dodaj do portfolio</button></div></form>`}</div>`, { lista });
  }

  // ═════════ /panel/zapros ═════════
  function panelZapros() {
    const lista = ['wyslano', 'bledy', 'ladowanie', 'blad'];
    if (wyjscie('panel-zapros', 'Zaproś Lidera', lista, { bez: false })) return;
    const err = STAN === 'bledy';
    strona('panel-profil', 'Zaproś Lidera', `<div class="mj-wf"><p class="mj-wstep" style="padding:4px 0 0">Znasz kogoś, kto prowadzi zespoły albo realizuje projekty? Wyślemy w Twoim imieniu jeden e-mail z linkiem do Drogi Lidera.</p>
      ${info('seal-check', '<b>Nic za to nie dostajesz.</b> Żadnych punktów, prowizji ani miejsca w „strukturze”. Nie zapisujemy też, kto kogo zaprosił. <a href="' + link('drabinka') + '">Dlaczego tak?</a>')}
      ${STAN === 'wyslano' ? info('check-circle', '<b>Zaproszenie wysłane.</b> Dziękujemy, że polecasz Portal.', 'ok') : ''}
      <form onsubmit="return false"><div class="fs" style="margin-top:16px">${pole('em', 'Adres e-mail osoby, którą zapraszasz', inp('em', err ? 'anna.kowalska' : '', 'imie@firma.pl', 'email', err ? 'aria-invalid="true" aria-describedby="em-e"' : ''), { err: err ? 'Wpisz poprawny adres e-mail.' : '' })}${pole('wiad', 'Kilka słów od Ciebie', '<textarea id="wiad" rows="3"></textarea>', { licz: 'opcjonalnie' })}</div>
      <div class="mj-pasek"><span class="sp"></span><button class="btn glowny" type="button">${I('paper-plane-tilt')}Wyślij zaproszenie</button></div></form></div>`, { lista });
  }

  // ═════════ /powiadomienia ═════════
  function powiadomienia() {
    const lista = ['pusty', 'przeczytane', 'ladowanie', 'blad'];
    if (wyjscie('powiadomienia', 'Powiadomienia', lista, { bez: true })) return;
    const T = [
      ['handshake', 'zlecenia', 'Twoja oferta została przyjęta.', 'Wymiana pomp obiegowych w kotłowni', '2 godz. temu', 1],
      ['chat-teardrop-text', 'zlecenia', 'Nowe zapytanie o Twoją usługę „Przegląd instalacji HVAC przed sezonem”.', 'Piekarnia Złoty Kłos', 'wczoraj', 1],
      ['star', 'drabinka', 'Otrzymałeś nową ocenę.', 'Hotel Nad Zatoką · 5 gwiazdek', '29.11', 1],
      ['seal-check', 'drabinka', 'Twoja odpowiedź została zaakceptowana — punkty w Drabince.', 'Dojrzewa 7 dni', '26.11', 0],
      ['chats-circle', 'pytania', 'Nowa odpowiedź na Twoje pytanie.', 'Grupa HVAC i chłodnictwo', '26.11', 0],
      ['users-three', 'pytania', 'Przyjęto Cię do grupy.', 'Fotowoltaika w praktyce', '24.11', 0],
      ['at', 'pytania', 'Ktoś wspomniał o Tobie.', 'Wpis Igi Sosny', '22.11', 0],
      ['package', 'zlecenia', 'Lider oddał pracę — sprawdź ją i potwierdź wykonanie.', 'Przegląd instalacji grzewczej', '20.11', 0],
    ];
    const pr = STAN === 'przeczytane', pusty = STAN === 'pusty';
    const nowe = pr ? 0 : T.filter((x) => x[5]).length;
    const wiersze = T.map(([ik, k, t, c, d, n]) => `<li data-k="${k}"><a class="mj-w" href="#"><span class="mj-ik">${I(ik)}</span><div class="mj-t"><b>${n && !pr ? '<span class="mj-nowe">nowe</span>' : ''}${t}</b><small>${c}</small></div><div class="mj-p"><time>${d}</time></div></a></li>`).join('');
    const filtry = [['', 'Wszystkie'], ['zlecenia', 'Zlecenia i usługi'], ['pytania', 'Pytania i grupy'], ['drabinka', 'Drabinka']];
    strona('powiadomienia', 'Powiadomienia', pusty ? komunikat('bell', 'Nie masz jeszcze powiadomień', 'Gdy ktoś odpowie na Twoje zlecenie, zapyta o usługę albo oceni pracę, dowiesz się tutaj.', `<a class="btn obrys" href="${link('panel', '')}">Wróć do panelu</a>`) :
      `<div class="mj-przyciski" style="justify-content:space-between;align-items:center"><div class="filtry" data-przesuw role="toolbar" aria-label="Rodzaj powiadomień" style="padding:0">${filtry.map(([k, t], i) => `<button class="filtr" type="button" data-f="${k}" aria-pressed="${i === 0}">${t}</button>`).join('')}</div>${nowe ? `<button class="btn obrys" type="button">${I('checks')}Oznacz wszystkie jako przeczytane</button>` : ''}</div>
      <ul class="mj-lista" style="margin-top:12px">${wiersze}</ul><div class="wiecej"><button class="btn obrys" type="button">Pokaż więcej</button></div>`, { lista, bez: true, wstep: pusty ? '' : (nowe ? `${nowe} ${odm(nowe, 'nowe', 'nowe', 'nowych')}, reszta przeczytana. Najnowsze na górze.` : 'Wszystko przeczytane. Najnowsze na górze.') });
    document.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => {
      document.querySelectorAll('[data-f]').forEach((x) => x.setAttribute('aria-pressed', x === b));
      document.querySelectorAll('li[data-k]').forEach((li) => { li.hidden = b.dataset.f && li.dataset.k !== b.dataset.f; });
    }));
  }

  // ═════════ /weryfikacja ═════════
  function weryfikacja() {
    const lista = ['sprawdzam', 'zly-token', 'zly-token-gosc', 'brak-tokenu', 'blad'];
    const S = {
      '': ['check-circle', 'ok', 'Adres e-mail potwierdzony', 'Gotowe — możesz publikować usługi i składać oferty.', `<a class="btn glowny" href="${link('panel', '')}">Przejdź do panelu</a>`],
      sprawdzam: ['circle-notch', '', 'Sprawdzamy link…', 'To potrwa chwilę. Nie zamykaj tej strony.', ''],
      'zly-token': ['link-break', 'zle', 'Ten link jest nieprawidłowy, już zużyty albo wygasł', 'Link działa jedną dobę i tylko raz. Wyślij sobie nowy.', `<button class="btn glowny" type="button">${I('paper-plane-tilt')}Wyślij nowy link</button><a class="btn obrys" href="${link('panel', '')}">Wróć do panelu</a>`],
      'zly-token-gosc': ['link-break', 'zle', 'Ten link jest nieprawidłowy, już zużyty albo wygasł', 'Zaloguj się, a wyślemy nowy link z poziomu panelu.', `<a class="btn glowny" href="logowanie.html">Zaloguj się</a>`],
      'brak-tokenu': ['envelope-simple', '', 'Brakuje linku potwierdzającego', 'Otwórz link z wiadomości, którą wysłaliśmy po rejestracji. Jeśli jej nie ma, sprawdź folder ze spamem.', `<a class="btn obrys" href="${link('panel', '')}">Wróć do panelu</a>`],
      blad: ['cloud-slash', 'zle', 'Nie udało się sprawdzić linku', 'To po naszej stronie, a link nadal jest ważny. Spróbuj ponownie za chwilę.', `<button class="btn glowny" type="button" data-ponow>${I('arrow-clockwise')}Spróbuj ponownie</button>`],
    };
    const [ik, kl, t, p, ak] = S[STAN in S ? STAN : ''];
    const g = gora(P.ola).replace(/<a class="ikonka" href="#" aria-label="Szukaj[\s\S]*$/, `<a class="btn obrys" href="logowanie.html">Zaloguj się</a></header>`);
    document.body.innerHTML = `${g}<main class="kolumna" id="tresc" style="max-width:none;border:0"><div class="mj-karta-st ${kl}" ${kl === 'zle' ? 'role="alert"' : 'role="status"'}><span class="ik">${I(ik)}</span><h1>${t}</h1><p>${p}</p>${ak ? `<div class="ak">${ak}</div>` : ''}</div></main>${stany(lista)}`;
    if (window.TloSiec) TloSiec();
  }

  Object.assign(window.Pro, { panel, panelUslugi, panelOferty, panelZlecenia, panelZapisane: () => panelZapisane(false), panelUlubione: () => panelZapisane(true), panelPunkty, panelKonto, panelProfil, panelZapros, powiadomienia, weryfikacja });
})();
