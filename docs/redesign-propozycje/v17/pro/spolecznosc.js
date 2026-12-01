// Portal Liderów — P2 „Społeczność” (makieta 01.12.2026): Pro.pytania(), watek(), wpis(), grupy(), grupa(), grupaNowa(), temat(), strumienP2().
// Ładować po pro.js (rama, awatary, odznaki: Pro.h). Parametry: ?motyw=dark|light, ?stan=… (lista w README). Bez ?stan= widok gościa.
// Zasada danych: każde pole na ekranie istnieje w API (community, groups, social). Wątki i posty w grupach niosą TYLKO nazwę autora
// (bez poziomu i zdjęcia), więc nie rysujemy tam pierścienia ani szczebelków. Braki opisane w README.
// Granice: ADR-004 — punkt tylko od drugiego człowieka (uznana odpowiedź 50, głos 10; ladder/rules.ts); pytanie, wpis, komentarz i grupa: 0.
// ADR-010 — chronologia, „Pokaż więcej” kursorem, zero liczników docenień/wyświetleń, bez DM. Dane fikcyjne.
(() => {
  const { q, STAN, P, I, aw, odz, okl, nav, gora, dolny, stopka, stany, kartaDrabinki, miernik, komunikat, sz, szWiersz, bladEkranu } = Pro.h;
  const motyw = q.get('motyw') || '';
  const link = (plik, stan = '') => `${plik}.html?stan=${stan}&motyw=${motyw}`;
  const odm = (n, a, b, c) => (n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
  const ja = P.ola;
  const os = (n) => ({ n, lv: 0 }); // osoba bez poziomu w danych: same inicjały
  const grupaZnak = (g, S = 48) => aw({ firma: true, skrot: g.skrot, branza: g.branza || g.n }, S);

  // ── Dane (kształt jak w API) ──
  const G = {
    hvac: { n: 'HVAC i chłodnictwo', skrot: 'HC', branza: 'Instalacje HVAC', typ: 'OPEN', czl: 34, wp: 18, opis: 'Klimatyzacja, wentylacja i chłodnictwo: dobór, serwis, odbiory i rozmowy o czynnikach.' },
    form: { n: 'Formalności i odbiory', skrot: 'FO', branza: '', typ: 'OPEN', czl: 51, wp: 27, opis: 'Protokoły, uprawnienia, umowy i odbiory. Pytaj, zanim podpiszesz.' },
    pv: { n: 'Fotowoltaika w praktyce', skrot: 'FP', branza: 'Fotowoltaika', typ: 'MODERATED', czl: 22, wp: 9, opis: 'Montaż, przyłączenia i magazyny energii. Dołączenie zatwierdza moderator grupy.' },
    wyk: { n: 'Wykończenia lokali usługowych', skrot: 'WL', branza: 'Wykończenia', typ: 'OPEN', czl: 17, wp: 6, opis: 'Harmonogramy, etapy i odbiory częściowe przy pracach w działających lokalach.' },
    rozl: { n: 'Rozliczenia i umowy', skrot: 'RU', branza: '', typ: 'MODERATED', czl: 40, wp: 12, opis: 'Zaliczki, aneksy, terminy płatności i spory o zakres.' },
    el: { n: 'Elektrycy', skrot: 'EL', branza: 'Elektryka', typ: 'OPEN', czl: 29, wp: 14, opis: 'Pomiary, przeglądy i instalacje w obiektach usługowych.' },
  };
  // Wątki od najnowszego (ADR-010)
  const W = [
    { t: 'Co musi być w protokole pomiarów, żeby odbiór przeszedł za pierwszym razem?', g: G.form, a: 'Tomek Brzoza', d: '4 godz. temu', odp: 2, st: 'OPEN' },
    { t: 'Przy jakiej wartości zlecenia podpisujecie aneks z zaliczką?', g: G.rozl, a: 'Ola Wrzos', d: 'wczoraj', odp: 0, st: 'OPEN' },
    { t: 'Jaki czynnik do starszych jednostek kasetonowych przy wymianie sprężarki?', g: G.hvac, a: 'Ewa Cis', d: '28.11', odp: 4, st: 'ANSWERED' },
    { t: 'Jak rozpisujecie harmonogram, gdy lokal musi działać w trakcie prac?', g: G.wyk, a: 'Iga Sosna', d: '26.11', odp: 3, st: 'ANSWERED' },
    { t: 'Magazyn energii w pomieszczeniu technicznym: jakie odstępy przyjmujecie?', g: G.pv, a: 'Paweł Klon', d: '24.11', odp: 1, st: 'OPEN' },
    { t: 'Czy firma może wymagać przeglądu przed sezonem w umowie serwisowej?', g: G.rozl, a: 'Kuba Grab', d: '21.11', odp: 5, st: 'ANSWERED' },
    { t: 'Kto podpisuje odbiór, gdy inwestor wysyła zastępcę bez pełnomocnictwa?', g: G.form, a: 'Marta Jodła', d: '19.11', odp: 2, st: 'CLOSED' },
  ];

  // ── Rama: gość (domyślnie) albo zalogowany ──
  function strona(akt, tresc, { zal = false, bok = '', szeroka = false, lista = [], kl = '' } = {}) {
    let n = nav(akt, ja), g = gora(ja);
    if (!zal) {
      n = n.replace(/<li><a class="poz" href="(powiadomienia|profil)\.html"[\s\S]*?<\/li>/g, '').replace(/<button class="btn obrys duzy utworz"[\s\S]*?<\/button>/, '')
        .replace(/<a class="ja"[\s\S]*<\/a>\s*<\/nav>/, `<div class="ja">${I('user-circle')}<span class="kto"><b>Gość</b><small><a class="cel" href="logowanie.html">Zaloguj się</a></small></span></div></nav>`);
      g = g.replace(/<a class="ikonka" href="#" aria-label="Powiadomienia[\s\S]*$/, `<a class="btn obrys maly" href="logowanie.html">Zaloguj się</a></header>`);
    }
    document.body.innerHTML = `${g}<div class="rama sp ${kl}${szeroka ? ' szeroka' : ''}">${n}<main class="kolumna" id="tresc">${tresc}${szeroka ? '' : `<div class="sp-stopka-tel">${stopka()}</div>`}</main>${szeroka ? '' : `<aside class="bok"><div class="bok-lepki">${bok}${stopka()}</div></aside>`}</div>${dolny(akt)}${stany(lista)}`;
    if (window.TloSiec) TloSiec();
    document.querySelectorAll('[data-przesuw] [aria-current="page"]').forEach((a) => {
      const r = a.parentElement;
      r.scrollLeft = a.offsetLeft - r.offsetLeft - (r.clientWidth - a.offsetWidth) / 2;
    });
  }

  // ── Wspólne klocki P2 ──
  const wstecz = (t, h) => `<a class="rn-wstecz" href="${h}">${I('arrow-left')}${t}</a>`;
  const wiecej = () => `<div class="wiecej"><button class="btn obrys" type="button">Pokaż więcej</button></div>`;
  const tematy = (akt = '') => `<section class="tematy" aria-labelledby="kt"><h2 id="kt">Tematy</h2><div class="chipy">${['Formalności', 'HVAC', 'Pompy ciepła', 'Fotowoltaika', 'Rozliczenia', 'Elektryka', 'Wykończenia'].map((t) => `<a class="chip" href="${link('temat')}"${t === akt ? ' aria-current="page"' : ''}># ${t}</a>`).join('')}</div></section>`;
  // Jedno miejsce z regułami punktów społeczności (ladder/rules.ts).
  const skadPunkt = () => `<section class="karta sp-punkt" aria-labelledby="skad"><header><h2 id="skad">Skąd bierze się punkt</h2></header><div class="wnetrze">
    <ol><li><b>Ktoś pyta</b><span>w grupie, do której należysz</span></li><li><b>Odpowiadasz</b><span>sama odpowiedź daje 0 pkt</span></li><li class="ma"><b>Autor pytania ją uznaje</b><span><em>do +50 pkt</em>, dojrzewa 7 dni</span></li></ol>
    <dl><div><dt>Głos „Doceniam” od członka grupy (konto od 14 dni, z własnym pytaniem lub odpowiedzią)</dt><dd>do +10</dd></div><div><dt>Każde kolejne uznanie lub głos od tej samej osoby w roku (min. ×0,1)</dt><dd>×0,5</dd></div><div><dt>Limit z odpowiedzi w 7 dni</dt><dd>300</dd></div></dl>
    <p>${I('seal-check')}<span>Pytanie, wpis, komentarz, dołączenie i założenie grupy: <b>0 pkt</b>.</span></p></div></section>`;
  const pasekPunktu = (t) => `<p class="sp-pasek">${I('seal-check')}<span>${t}</span><a class="cel" href="drabinka.html">Zasady</a></p>`;
  const pasekDr = () => `<a class="pasek-drabinki" href="drabinka.html">${aw(ja, 40, true)}<span class="t"><b>Specjalista · 770 pkt</b><small>730 do „Ekspert”</small>${miernik(70, 800, 'var(--level-3)', 150)}</span>${I('caret-right')}</a>`;
  const status = (w) =>
    w.st === 'ANSWERED' ? `<span class="sp-st ok">${I('seal-check')}Rozwiązane</span>` : w.st === 'CLOSED' ? `<span class="sp-st">${I('lock-simple')}Zamknięte</span>` : `<span class="sp-st czeka">${I('hourglass-medium')}Czeka na uznanie</span>`;
  const wierszPytania = (w, zGrupa = true) => {
    const bez = w.st === 'OPEN' && !w.odp;
    return `<a class="sp-pyt" href="${link('watek')}">${aw(os(w.a), 40)}<div class="s"><div class="kto"><b>${w.a}</b><span>· ${w.d}</span></div>
      <div class="tyt">${w.t}</div><div class="pod">${bez ? `<span class="sp-st czeka">${I('hourglass-medium')}Bez odpowiedzi</span>` : status(w)}${zGrupa ? `<span class="temat">${w.g.n}</span>` : ''}</div></div>
      <div class="ile${w.st === 'ANSWERED' ? ' ok' : ''}"><b>${w.odp}</b><span>${odm(w.odp, 'odpowiedź', 'odpowiedzi', 'odpowiedzi')}</span></div></a>`;
  };
  const szPyt = () => `<div class="sp-pyt" aria-hidden="true"><span class="sz kolo" style="width:40px;height:40px"></span><div style="display:grid;gap:10px">${sz('34%', 11, 'm')}${sz('90%', 18)}${sz('50%', 13, 'm')}</div><span class="sz" style="width:40px;height:30px;justify-self:end"></span></div>`;
  const pole = (id, et, wej, { pom = '', err = '', licz = '' } = {}) =>
    `<div class="pf${err ? ' zle' : ''}"><label for="${id}">${et}${licz ? `<small>${licz}</small>` : ''}</label>${wej}${err ? `<span class="err" id="${id}-e">${I('warning-circle')}${err}</span>` : ''}${pom ? `<span class="pom">${pom}</span>` : ''}</div>`;
  const akcja = (ik, t, { on = false, kl = '', etykieta = true } = {}) =>
    `<button class="akcja ${kl}" type="button" aria-label="${t}" title="${t}"${on === null ? '' : ` aria-pressed="${on}"`}>${I(ik)}${etykieta ? `<span>${t}</span>` : ''}</button>`;
  const akcjaL = (ik, t, h) => `<a class="akcja" href="${h}" aria-label="${t}" title="${t}">${I(ik)}<span>${t}</span></a>`;
  const bramka = (ik, h, p, btn) => `<section class="sp-bramka">${I(ik)}<div><h2>${h}</h2><p>${p}</p></div>${btn}</section>`;
  const listaStanow = (...x) => ['zalogowany', ...x, 'pusty', 'blad'];

  // ═════════ /pytania ═════════
  function pytania() {
    const zal = STAN === 'zalogowany';
    const filtr = STAN.startsWith('rozwiazane') ? 'r' : STAN === 'czekaja' || STAN === 'pusty' ? 'c' : '';
    const dane = W.filter((w) => !filtr || (filtr === 'r' ? w.st === 'ANSWERED' : w.st === 'OPEN'));
    let srodek;
    if (STAN === 'ladowanie') srodek = `<div role="status" aria-busy="true" aria-label="Wczytywanie pytań">${Array.from({ length: 6 }, szPyt).join('')}</div>`;
    else if (STAN === 'blad') srodek = komunikat('cloud-slash', 'Nie udało się wczytać pytań', 'To po naszej stronie. Twoje pytania i odpowiedzi są bezpieczne.', `<button class="btn glowny" type="button" data-ponow>${I('arrow-clockwise')}Spróbuj ponownie</button>`);
    else if (STAN === 'rozwiazane-pusty') srodek = komunikat('seal-check', 'Jeszcze żadne pytanie nie ma uznanej odpowiedzi', 'Wejdź w otwarte pytania i odpowiedz na pierwsze.', `<a class="btn obrys" href="${link('pytania', 'czekaja')}">Otwarte pytania</a>`);
    else if (STAN === 'pusty') srodek = komunikat('chats-circle', 'Żadne pytanie nie czeka na odpowiedź', 'Wszystkie otwarte wątki są rozwiązane albo zamknięte. Zajrzyj do rozwiązanych albo zadaj własne pytanie w swojej grupie.', `<a class="btn obrys" href="${link('pytania', 'rozwiazane')}">Zobacz rozwiązane</a>`);
    else srodek = `<div class="sp-lista">${dane.map((w) => wierszPytania(w)).join('')}</div>${wiecej()}`;
    const zakl = [['', 'Wszystkie'], ['czekaja', 'Otwarte'], ['rozwiazane', 'Rozwiązane']];
    strona('pytania', `<div class="naglowek"><div class="sp-h"><h1>Pytania i odpowiedzi</h1></div>
        <nav class="zakladki" data-przesuw aria-label="Status pytań">${zakl.map(([s, t]) => `<a href="${link('pytania', s)}"${(s === 'rozwiazane' ? filtr === 'r' : s === 'czekaja' ? filtr === 'c' : !filtr) ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav></div>
      ${zal ? pasekDr() : ''}
      <div class="sp-wstep"><p>Pytania z grup branżowych, od najnowszych. Gdy autor uzna odpowiedź, jej autor dostaje <b>do +50 pkt</b>.</p><a class="btn glowny" href="${link('grupy', zal ? 'zalogowany' : '')}">${I('chats-circle')}Zadaj pytanie w grupie</a></div>
      ${srodek}`, { zal, kl: 'sp-dwie', bok: `${zal ? kartaDrabinki() : ''}${skadPunkt()}${tematy()}`, lista: ['zalogowany', 'czekaja', 'rozwiazane', 'rozwiazane-pusty', 'pusty', 'ladowanie', 'blad'] });
  }

  // ═════════ /watki/[id] ═════════
  const ODP = [
    { a: 'Bartek Lis', d: '3 godz. temu', t: ['Minimum: dane obiektu i obwodów, wyniki ciągłości przewodów, rezystancji izolacji, impedancji pętli zwarcia i zadziałania wyłączników różnicowoprądowych, do tego przyrząd z datą wzorcowania.', 'Najczęściej odbiór pada na braku numeru świadectwa kwalifikacyjnego przy podpisie — dopisz go od razu.'] },
    { a: 'Iga Sosna', d: '2 godz. temu', t: ['Dołóż szkic z numeracją obwodów zgodną z opisami w rozdzielnicy. Inspektor porównuje to na miejscu.'] },
  ];
  function watek() {
    const autor = STAN.startsWith('autor') || STAN === 'blad-uznania', zal = autor || ['zalogowany', 'doceniono', 'wlasna-odpowiedz', 'nie-czlonek', 'blad-odpowiedzi'].includes(STAN);
    const pusty = STAN === 'pusty', zamk = STAN === 'zamkniete';
    const uznana = ['', 'zalogowany', 'doceniono', 'wlasna-odpowiedz', 'nie-czlonek', 'autor-uznal'].includes(STAN);
    const pytajacy = autor ? ja.n : 'Tomek Brzoza';
    const lista = listaStanow('doceniono', 'wlasna-odpowiedz', 'autor', 'autor-uznal', 'blad-uznania', 'nie-czlonek', 'zamkniete', 'blad-odpowiedzi');
    if (STAN === 'blad')
      return strona('pytania', `${wstecz('Pytania', link('pytania'))}${bladEkranu('Nie udało się wczytać wątku')}`, { bok: skadPunkt(), lista });
    const odpowiedz = (o, i) => {
      const ok = uznana && i === 0;
      // API: głos (`/answers/:id/vote`) nie ma cofnięcia; własnej odpowiedzi nie można ani docenić, ani uznać.
      const moja = STAN === 'wlasna-odpowiedz' && i === 1;
      if (moja) o = { ...o, a: ja.n };
      const glos = STAN === 'doceniono' && i === 1
        ? `<button class="akcja" type="button" disabled aria-pressed="true">${I('hands-clapping')}<span>Doceniono</span></button>`
        : akcja('hands-clapping', 'Doceniam', { on: null });
      const przyciski = moja ? '<span class="sp-moja">Twoja odpowiedź — nie możesz jej docenić</span>' : [
        autor && !ok ? `<button class="btn obrys maly sp-uznaj" type="button">${I('seal-check')}Uznaj odpowiedź</button>` : '',
        zal && STAN !== 'nie-czlonek' && !zamk ? glos : '',
        STAN === 'blad-uznania' && i === 0 ? `<span class="sp-err" role="alert">${I('warning-circle')}Nie udało się uznać odpowiedzi. Spróbuj ponownie.</span>` : '',
      ].join('');
      if (ok)
        return `<article class="sp-uznana" aria-label="Uznana odpowiedź">
          <div class="swiatlo"><div class="scena">${aw(os(pytajacy), 48)}<div class="promien"><b>do +50<span> pkt</span></b><small>uznana odpowiedź</small></div>${aw(os(o.a), 48)}</div>
          <div class="sp-uk"><span><b>${pytajacy}</b> uznaje odpowiedź</span><span><b>${o.a}</b> dostaje punkty</span></div></div>
          <div class="sp-odp">${aw(os(o.a), 40)}<div><div class="kto"><b>${o.a}</b><span>· ${o.d}</span><span class="sp-st ok">${I('seal-check')}Uznana przez autora</span></div>${o.t.map((p) => `<p>${p}</p>`).join('')}<div class="akcje">${przyciski}</div></div></div></article>`;
      return `<article class="sp-odp">${aw(os(o.a), 40)}<div><div class="kto"><b>${o.a}</b><span>· ${o.d}</span></div>${o.t.map((p) => `<p>${p}</p>`).join('')}<div class="akcje">${przyciski}</div></div></article>`;
    };
    let dol = '';
    if (zamk) dol = bramka('lock-simple', 'Wątek zamknięty', 'Nie można już dodać odpowiedzi ani uznać żadnej z nich.', `<a class="btn obrys" href="${link('pytania', 'czekaja')}">Otwarte pytania</a>`);
    else if (autor) dol = bramka('seal-check', 'To twoje pytanie', STAN === 'autor-uznal' ? 'Odpowiedź uznana. Jeśli inna okaże się lepsza, możesz uznać ją zamiast tej.' : 'Uznaj odpowiedź, która rozwiązała problem. Jej autor dostanie do +50 pkt. Tobie pytanie punktów nie daje.', '');
    else if (STAN === 'nie-czlonek') dol = bramka('users-three', 'Odpowiadają członkowie grupy', '„Formalności i odbiory” to grupa otwarta — dołączysz jednym przyciskiem.', `<button class="btn glowny" type="button">Dołącz do grupy</button>`);
    else if (zal) {
      const err = STAN === 'blad-odpowiedzi';
      dol = `<form class="sp-form" onsubmit="return false">${pole('odp', 'Twoja odpowiedź', `<textarea id="odp" rows="5" placeholder="Napisz, co sprawdziło się u ciebie"${err ? ' aria-invalid="true" aria-describedby="odp-e"' : ''}>${err ? 'Tak' : ''}</textarea>`, { licz: 'od 10 do 10 000 znaków', err: err ? 'Odpowiedź: min. 10 znaków' : '', pom: 'Punkty pojawią się dopiero, gdy autor uzna odpowiedź.' })}<div class="d"><button class="btn glowny" type="button">Odpowiedz</button></div></form>`;
    } else dol = bramka('chats-circle', 'Znasz odpowiedź?', 'Zaloguj się i dołącz do grupy. Punkt dostaniesz, jeśli autor ją uzna.', `<a class="btn glowny" href="logowanie.html">Zaloguj się</a>`);
    const odpow = pusty
      ? komunikat('chat-teardrop-text', 'Jeszcze bez odpowiedzi', 'Pierwsza dobra odpowiedź ma największą szansę na uznanie.', '')
      : ODP.map(odpowiedz).join('');
    strona('pytania', `<div class="sp-det"><div class="sp-gl">${wstecz('Pytania grupy', link('grupa', 'pytania'))}
        <article class="sp-pytanie"><a class="sp-grupa" href="${link('grupa', 'pytania')}">${grupaZnak(G.form, 28)}${G.form.n}</a>
          <h1>Co musi być w protokole pomiarów, żeby odbiór przeszedł za pierwszym razem?</h1>
          <div class="sp-autor">${aw(os(pytajacy), 40)}<div><b>${pytajacy}</b><small>zadane 01.12</small></div>${uznana ? status({ st: 'ANSWERED' }) : pusty ? `<span class="sp-st czeka">${I('hourglass-medium')}Bez odpowiedzi</span>` : status({ st: zamk ? 'CLOSED' : 'OPEN' })}</div>
          <p>Wymiana instalacji w lokalu usługowym po poprzednim najemcy, odbiór z zarządcą budynku w przyszłym tygodniu. Poprzednio zarządca odrzucił protokół i nie napisał dlaczego.</p>
          ${zal && !autor ? `<div class="akcje">${akcja('flag', 'Zgłoś', { on: null })}</div>` : ''}</article>
        ${uznana ? '' : pasekPunktu(zamk ? 'Wątek zamknięty bez uznanej odpowiedzi — nikt nie dostał punktów.' : `Uznaje autor pytania. Odpowiadający dostaje <b>do +50 pkt</b>.`)}</div>
      <section class="sp-odpowiedzi" aria-labelledby="odpn"><h2 id="odpn">${pusty ? 'Odpowiedzi' : `${ODP.length} odpowiedzi`}<small>${uznana ? 'uznana na górze, potem od najstarszej' : 'od najstarszej'}</small></h2>${odpow}${dol}</section></div>`,
      { zal, kl: 'sp-watek', bok: `${skadPunkt()}${tematy('Formalności')}`, lista });
  }

  // ═════════ /wpisy/[id] i /grupy/[id]/post/[postId] ═════════
  const komentarz = (o, czas, t, { odp = [], zal, wlasny = false, usuniety = false, poziom = true } = {}) =>
    `<div class="sp-kom">${aw(poziom ? o : os(o.n), 36, poziom)}<div><div class="kto"><b>${o.n}</b>${poziom && o.lv ? odz(o.lv) : ''}<span>· ${czas}</span></div>
      <p${usuniety ? ' class="usun"' : ''}>${usuniety ? '[treść usunięta]' : t}</p>${!usuniety && zal ? `<div class="akcje">${akcja('arrow-bend-up-left', 'Odpowiedz', { on: null })}${wlasny ? akcja('trash', 'Usuń', { on: null }) : ''}</div>` : ''}
      ${odp.length ? `<div class="sp-odpk">${odp.join('')}</div>` : ''}</div></div>`;
  function wpis() {
    const grupowy = STAN.startsWith('grupowy') || STAN === 'moderator';
    const wlasny = STAN.startsWith('wlasny') || STAN === 'grupowy-wlasny';
    const zal = grupowy || wlasny || STAN === 'zalogowany' || STAN === 'blad-komentarza', pusty = STAN === 'pusty';
    const czlonek = zal && STAN !== 'grupowy-nieczlonek'; // w grupie komentują i doceniają tylko członkowie
    const moze = grupowy ? czlonek : zal;
    const akt = grupowy ? 'pytania' : 'feed';
    const lista = listaStanow('wlasny', 'wlasny-edycja', 'wlasny-usun', 'blad-komentarza', 'grupowy', 'grupowy-wlasny', 'grupowy-nieczlonek', 'moderator');
    if (STAN === 'blad') return strona('feed', `${wstecz('Strumień', 'feed.html')}${bladEkranu('Nie udało się wczytać wpisu')}`, { bok: tematy(), lista });
    const au = wlasny ? ja : P.bartek;
    const poziom = !grupowy; // post w grupie: API niesie tylko nazwę autora
    const koms = pusty
      ? komunikat('chat-teardrop-text', 'Nikt jeszcze nie skomentował', moze ? 'Napisz pierwszy komentarz.' : 'Zaloguj się, żeby zacząć rozmowę.', '')
      : [
          komentarz(P.iga, '2 godz.', 'Okna czasowe to u nas to samo. Jak ustaliliście z piekarnią, kto otwiera zaplecze o piątej?', { zal: moze, poziom, odp: [komentarz(au, '1 godz.', 'Kierownik zmiany, z imienia i nazwiska w harmonogramie. Bez tego pierwszy dzień by przepadł.', { zal: moze, poziom, wlasny })] }),
          komentarz(P.tomek, '1 godz.', '', { usuniety: true, poziom }),
          komentarz(P.kuba, '40 min', 'Dobry opis. #HVAC', { zal: moze, poziom }),
        ].join('');
    const glowa = grupowy
      ? `<a class="sp-grupa" href="${link('grupa', 'zalogowany')}">${grupaZnak(G.hvac, 28)}${G.hvac.n}</a><div class="sp-etyk"><span class="temat">Case study</span>${STAN === 'moderator' ? `<span class="sp-st">${I('push-pin')}Przypięty</span>` : ''}</div><h1>Wentylacja piekarni bez zatrzymania produkcji</h1>
         <div class="sp-autor">${aw(os(au.n), 40)}<div><b>${au.n}</b><small>01.12</small></div></div>`
      : `<div class="sp-autor">${aw(au, 48, true)}<div><b><a class="cel" href="profil.html">${au.n}</a></b><small>${odz(au.lv)} <span>· 3 godz. temu${wlasny ? ' · edytowano' : ''}</span></small></div></div>`;
    const akcje = `<div class="akcje sp-akcje-w">${moze ? akcja('hands-clapping', STAN === 'zalogowany' ? 'Doceniono' : 'Doceniam', { on: STAN === 'zalogowany' }) : ''}${grupowy || !zal ? '' : akcjaL('quotes', 'Podaj dalej', 'feed.html')}${zal ? akcja('bookmark-simple', 'Zapisz', { etykieta: false }) : ''}${grupowy ? '' : akcja('share-network', 'Udostępnij', { on: null, etykieta: !zal })}${zal && !wlasny ? akcja('flag', 'Zgłoś', { on: null, etykieta: false }) : ''}</div>`;
    const wlasne = !wlasny ? '' : STAN === 'wlasny-edycja'
      ? `<form class="sp-wlasne sp-edycja" onsubmit="return false">${pole('ed', 'Treść wpisu', '<textarea id="ed" rows="5">Skończyliśmy wentylację piekarni bez jednego dnia przerwy w wypieku. #HVAC</textarea>')}<a class="btn tekst" href="${link('wpis', 'wlasny')}">Anuluj</a><button class="btn glowny maly" type="button">Zapisz zmiany</button></form>`
      : STAN === 'wlasny-usun'
        ? `<div class="sp-wlasne sp-potw" role="alert"><span>Usunąć wpis? Tej operacji nie można cofnąć.</span><a class="btn obrys maly" href="${link('wpis', 'wlasny')}">Zostaw</a><button class="btn obrys maly sp-groz" type="button">${I('trash')}Usuń na stałe</button></div>`
        : `<div class="sp-wlasne"><a class="btn obrys maly" href="${link('wpis', 'wlasny-edycja')}">${I('pencil-simple')}Edytuj</a><a class="btn obrys maly" href="${link('wpis', 'wlasny-usun')}">${I('trash')}Usuń wpis</a></div>`;
    const mod = STAN === 'moderator' ? `<div class="sp-wlasne" aria-label="Narzędzia moderatora grupy"><span>Moderator grupy</span><button class="btn obrys maly" type="button">${I('push-pin')}Odepnij</button><button class="btn obrys maly" type="button">${I('eye-slash')}Ukryj wpis</button></div>` : '';
    const formKom = grupowy && !czlonek
      ? bramka('users-three', 'Komentują członkowie grupy', '„HVAC i chłodnictwo” to grupa otwarta. Komentarz nie daje punktów.', `<button class="btn glowny" type="button">Dołącz do grupy</button>`)
      : zal
      ? `<form class="sp-kompoz" onsubmit="return false">${aw(grupowy ? os(ja.n) : ja, 36, !grupowy)}<label class="sr" for="kom">Komentarz</label><textarea id="kom" rows="1" placeholder="Dodaj komentarz"></textarea><button class="btn glowny maly" type="button">Wyślij</button>${STAN === 'blad-komentarza' ? `<span class="sp-err" role="alert">${I('warning-circle')}Nie udało się wysłać. Treść została w polu.</span>` : ''}</form>`
      : bramka('chat-teardrop-text', 'Dołącz do rozmowy', grupowy ? 'Komentują członkowie grupy. Zaloguj się i dołącz.' : 'Komentują zalogowani. Komentarz nie daje punktów.', `<a class="btn glowny" href="logowanie.html">Zaloguj się</a>`);
    const bokAutor = grupowy ? '' : `<section class="karta sp-kautor"><div class="wnetrze">${aw(au, 88, true)}<b>${au.n}</b>${odz(au.lv, true)}<a class="btn obrys" href="profil.html">Zobacz profil</a></div></section>`;
    strona(akt, `<div class="sp-det"><div class="sp-gl">${grupowy ? wstecz('Wpisy grupy', link('grupa', 'zalogowany')) : wstecz('Strumień', 'feed.html')}
        <article class="sp-wpis">${grupowy ? '' : `<h1 class="sr">Wpis: ${au.n}</h1>`}${glowa}
          <p>${grupowy ? 'Zlecenie na wentylację zaplecza w działającej piekarni. Najtrudniejsze były okna czasowe, nie sama instalacja: pracowaliśmy między 5:00 a 7:00 i po zamknięciu.' : 'Skończyliśmy wentylację piekarni bez jednego dnia przerwy w wypieku. Trzy rzeczy, które to umożliwiły: harmonogram z godzinami pieców, osobne wejście dla ekipy i odbiór etapami. #HVAC'}</p>
          <div class="sp-foto">${okl('hvac', 2, false)}</div>
          ${grupowy ? '' : `<a class="sp-cytat" href="#">${aw(P.marta, 28, false)}<span><b>${P.marta.n}</b> <small>· 28.11</small><br>Odbiór etapami uratował nam termin na hotelu. Warto to wpisać do umowy.</span></a>`}
          ${akcje}${wlasne}${mod}</article></div>
      <section class="sp-odpowiedzi" aria-labelledby="komn"><h2 id="komn">${pusty ? 'Komentarze' : '4 komentarze'}<small>od najstarszego</small></h2>${formKom}${koms}</section></div>`,
      { zal, kl: 'sp-watek', bok: `${bokAutor}${tematy('HVAC')}`, lista });
  }

  // ═════════ /grupy ═════════
  const typG = (g) => (g.typ === 'OPEN' ? `<span class="sp-st">${I('door-open')}Otwarta</span>` : `<span class="sp-st">${I('lock-key')}Moderowana</span>`);
  const wierszGrupy = (g) =>
    `<a class="sp-gr" href="${link('grupa')}">${grupaZnak(g, 48)}<div class="s"><div class="tyt">${g.n}</div><p>${g.opis}</p><div class="pod">${typG(g)}${g.branza ? `<span>${g.branza}</span>` : '<span>Przekrojowa</span>'}<span>${g.czl} ${odm(g.czl, 'członek', 'członków', 'członków')}</span><span>${g.wp} ${odm(g.wp, 'wpis', 'wpisy', 'wpisów')}</span></div></div>${I('caret-right', 'dalej')}</a>`;
  function grupy() {
    const zal = STAN === 'zalogowany', pusty = STAN === 'pusty';
    let srodek;
    if (STAN === 'ladowanie') srodek = `<div role="status" aria-busy="true" aria-label="Wczytywanie grup">${Array.from({ length: 5 }, szPyt).join('')}</div>`;
    else if (STAN === 'blad') srodek = komunikat('cloud-slash', 'Nie udało się wczytać grup', 'To po naszej stronie. Wpisane filtry zostają.', `<button class="btn glowny" type="button" data-ponow>${I('arrow-clockwise')}Spróbuj ponownie</button>`);
    else if (pusty) srodek = komunikat('magnifying-glass', 'Brak grup dla „spawanie”', 'Zmień frazę albo branżę. Nową grupę może założyć Lider od poziomu 2 (Praktyk).', `<a class="btn obrys" href="${link('grupy')}">Wyczyść filtry</a>`);
    else srodek = `<div class="sp-lista">${Object.values(G).map(wierszGrupy).join('')}</div>${wiecej()}`;
    strona('pytania', `<div class="naglowek"><div class="sp-h"><h1>Grupy branżowe</h1></div></div>
      <div class="sp-wstep"><p>Pytania, case study i pomysły w grupach. Punkty biorą się tylko z odpowiedzi: uznanej (do +50) albo docenionej przez członka grupy (do +10).</p><a class="btn ${zal ? 'glowny' : 'obrys'}" href="${link('grupa-nowa', zal ? '' : 'gosc')}">${I('plus')}Załóż grupę</a></div>
      <form class="sp-szukaj" onsubmit="return false" role="search"><label class="sr" for="gq">Szukaj grupy</label><input id="gq" type="search" placeholder="Nazwa grupy" value="${pusty ? 'spawanie' : ''}"><label class="sr" for="gb">Branża</label><select id="gb" class="rn-sel"><option>Wszystkie branże</option><option>Instalacje HVAC</option><option>Fotowoltaika</option><option>Elektryka</option></select><button class="btn obrys" type="submit" aria-label="Filtruj">${I('magnifying-glass')}<span>Filtruj</span></button></form>
      ${srodek}`, { zal, kl: 'sp-dwie', bok: `<section class="karta"><header><h2>Własna grupa</h2></header><div class="wnetrze sp-info"><p>Zakłada ją Lider od poziomu <b>2 · Praktyk</b> (300 pkt). Założyciel zostaje moderatorem.</p></div></section>${skadPunkt()}${tematy()}`, lista: ['zalogowany', 'pusty', 'ladowanie', 'blad'] });
  }

  // ═════════ /grupy/[id] (+ zakładka Pytania = /grupy/[id]/pytania) ═════════
  function grupa() {
    const pyt = STAN.startsWith('pytania') || STAN === 'zadaj';
    const g = STAN === 'oczekuje' ? G.pv : G.hvac;
    const czlonek = ['zalogowany', 'pisze', 'blad-publikacji', 'moderator', 'moderator-wypros', 'zadaj', 'pytania-czlonek', 'pytania-pusty', 'pusty-czlonek'].includes(STAN);
    const zal = czlonek || ['oczekuje', 'wyproszony', 'pytania-nieczlonek', 'blad-dolaczenia'].includes(STAN);
    const pusty = STAN === 'pusty' || STAN === 'pusty-czlonek', mod = STAN.startsWith('moderator');
    const lista = listaStanow('pisze', 'blad-publikacji', 'moderator', 'moderator-wypros', 'oczekuje', 'wyproszony', 'blad-dolaczenia', 'pytania', 'pytania-czlonek', 'pytania-nieczlonek', 'pytania-pusty', 'zadaj', 'pusty-czlonek');
    if (STAN === 'blad') return strona('pytania', `${wstecz('Grupy', link('grupy'))}${bladEkranu('Nie udało się wczytać grupy')}`, { bok: tematy(), lista });
    const btn = czlonek ? `<button class="btn obrys" type="button">${I('sign-out')}Opuść grupę</button>`
      : STAN === 'oczekuje' ? `<span class="sp-st czeka sp-duzy">${I('hourglass-medium')}Prośba czeka na akceptację</span>`
      : STAN === 'wyproszony' ? `<span class="sp-st sp-duzy">${I('prohibit')}Moderator zakończył twoje członkostwo</span>`
      : zal ? `<button class="btn glowny" type="button">Dołącz do grupy</button>` : `<a class="btn glowny" href="logowanie.html">Zaloguj się, żeby dołączyć</a>`;
    const post = (typ, tyt, a, d, tresc, kom, { przy = false, foto = '' } = {}) =>
      `<article class="sp-post">${aw(os(a), 40)}<div><div class="kto"><b>${a}</b><span>· ${d}</span></div><div class="sp-etyk">${przy ? `<span class="sp-st">${I('push-pin')}Przypięty</span>` : ''}<span class="temat">${typ}</span></div>
        <h3><a href="${link('wpis', 'grupowy')}">${tyt}</a></h3><p>${tresc}</p>${foto ? `<div class="sp-foto">${okl(foto, 3, false)}</div>` : ''}
        <div class="akcje">${czlonek ? akcja('hands-clapping', przy ? 'Doceniono' : 'Doceniam', { on: przy }) : ''}<a class="akcja" href="${link('wpis', 'grupowy')}">${I('chat-teardrop')}<span>${kom} ${odm(kom, 'komentarz', 'komentarze', 'komentarzy')}</span></a>${zal ? akcja('bookmark-simple', 'Zapisz', { etykieta: false }) : ''}</div></div></article>`;
    const kompozytor = !czlonek || pyt ? '' : STAN === 'pisze' || STAN === 'blad-publikacji'
      ? `<form class="sp-form sp-blok" onsubmit="return false">${STAN === 'blad-publikacji' ? `<span class="sp-err" role="alert">${I('warning-circle')}Nie udało się opublikować. Treść została w formularzu.</span>` : ''}${pole('typ', 'Rodzaj', '<select id="typ"><option>Dyskusja</option><option>Case study</option><option>Pomysł</option></select>')}${pole('tyt', 'Tytuł', '<input id="tyt" type="text" placeholder="O czym chcesz porozmawiać?">', { licz: 'od 5 do 140 znaków' })}${pole('tr', 'Treść', '<textarea id="tr" rows="5"></textarea>', { licz: 'min. 10 znaków', pom: '#temat dodaje wpis do strony tematu, @uchwyt powiadamia osobę.' })}<div class="d"><button class="btn obrys" type="button">${I('image')}Dodaj zdjęcie</button><span class="sp"></span><a class="btn tekst" href="${link('grupa', 'zalogowany')}">Anuluj</a><button class="btn glowny" type="button">Opublikuj</button></div></form>`
      : `<div class="sp-kompoz sp-blok">${aw(os(ja.n), 40)}<a class="wpisz" href="${link('grupa', 'pisze')}">Napisz w grupie…</a><a class="btn glowny maly" href="${link('grupa', 'pisze')}">Napisz</a></div>`;
    const moderacja = !mod ? '' : `<section class="sp-mod" aria-labelledby="md"><h2 id="md">Prośby o dołączenie <small>widzi tylko moderator</small></h2>
      <div class="w">${aw(os('Paweł Klon'), 36)}<b>Paweł Klon</b><button class="btn obrys maly" type="button">Zatwierdź</button></div>
      <details${STAN === 'moderator-wypros' ? ' open' : ''}><summary>Skład grupy (34)${I('caret-down')}</summary><div class="w">${aw(os('Ewa Cis'), 36)}<b>Ewa Cis<small>Moderator</small></b><button class="btn obrys maly" type="button">Odbierz rolę</button></div><div class="w">${aw(os('Kuba Grab'), 36)}<b>Kuba Grab</b><button class="btn obrys maly" type="button">Mianuj moderatorem</button><button class="btn tekst maly" type="button">Wyproś</button></div>${STAN === 'moderator-wypros' ? `<div class="sp-wlasne sp-potw" role="alert"><span>Wyprosić Kubę Graba? Nie dołączy ponownie sam.</span><button class="btn obrys maly" type="button">Zostaw</button><button class="btn obrys maly sp-groz" type="button">Wyproś z grupy</button></div>` : ''}</details></section>`;
    let tresc;
    if (pyt) {
      const zadaj = STAN === 'zadaj'
        ? `<form class="sp-form sp-blok" onsubmit="return false">${pole('pt', 'Pytanie', '<input id="pt" type="text" placeholder="Jedno konkretne pytanie">', { licz: 'od 5 do 200 znaków' })}${pole('po', 'Szczegóły', '<textarea id="po" rows="4" placeholder="Jaki to obiekt, co masz już sprawdzone, na kiedy"></textarea>', { licz: 'min. 10 znaków', pom: 'Pytanie nie daje punktów. Punkty dostanie osoba, której odpowiedź uznasz.' })}<div class="d"><span class="sp"></span><a class="btn tekst" href="${link('grupa', 'pytania')}">Anuluj</a><button class="btn glowny" type="button">Zadaj pytanie</button></div></form>`
        : czlonek ? '' : bramka('chats-circle', 'Chcesz zadać pytanie?', 'Pytania i odpowiedzi są dla członków grupy. Dołączenie do grupy otwartej to jedno kliknięcie.', zal ? '' : `<a class="btn obrys" href="logowanie.html">Zaloguj się</a>`);
      const lista2 = [W[2], { ...W[0], g: G.hvac, t: 'Jak liczycie strumień powietrza dla kuchni z jednym okapem?' }, { ...W[5], g: G.hvac, t: 'Czy robicie próbę szczelności po każdym otwarciu układu?' }];
      tresc = `${zadaj}${pasekPunktu('Uznana odpowiedź: <b>do +50 pkt</b> dla odpowiadającego.')}${STAN === 'pytania-pusty' ? komunikat('chats-circle', 'W tej grupie nie ma jeszcze pytań', 'Zadaj pierwsze — odpowiadają członkowie grupy.', '') : `<div class="sp-lista">${[lista2[1], lista2[0], lista2[2]].map((w) => wierszPytania(w, false)).join('')}</div>`}`;
    } else if (pusty) tresc = kompozytor + komunikat('chat-teardrop-text', 'W tej grupie nie ma jeszcze wpisów', czlonek ? 'Napisz pierwszy wpis.' : 'Pierwszy wpis mogą dodać członkowie grupy.', '');
    else tresc = `${moderacja}${post('Dyskusja', 'Zacznij tutaj: jak pytać, żeby dostać odpowiedź', 'Ewa Cis', '02.11', 'Podaj obiekt, urządzenie i to, co masz już sprawdzone. Pytania zadawaj w zakładce „Pytania” — tam odpowiedź można uznać.', 3, { przy: true })}${kompozytor}
      <div class="sp-lista">${post('Case study', 'Wentylacja piekarni bez zatrzymania produkcji', 'Bartek Lis', '3 godz. temu', 'Zlecenie na wentylację zaplecza w działającej piekarni. Najtrudniejsze były okna czasowe, nie sama instalacja.', 4, { foto: 'hvac' })}${post('Pomysł', 'Wspólna lista kontrolna przeglądu przed sezonem', 'Kuba Grab', 'wczoraj', 'Zbierzmy w jednym wpisie punkty, które każdy z nas sprawdza przed zimą. Zacznę od odpływu skroplin i filtrów.', 7)}${post('Dyskusja', 'Ile czasu rezerwujecie na pierwszy przegląd nowego obiektu?', 'Iga Sosna', '28.11', 'U nas pierwszy przegląd trwa dwa razy dłużej niż kolejne. Czy wpisujecie to w ofertę osobno?', 2)}</div>${wiecej()}`;
    const blad = STAN === 'blad-dolaczenia' ? `<span class="sp-err" role="alert">${I('warning-circle')}Nie udało się dołączyć. Spróbuj ponownie.</span>` : '';
    strona('pytania', `<div class="sp-kol"><div class="sp-kol-l"><div class="sp-ggl">${wstecz('Grupy', link('grupy'))}<div class="w">${grupaZnak(g, 64)}<div><h1>${g.n}</h1><div class="pod">${typG(g)}<span>${g.branza}</span><span>${g.czl} ${odm(g.czl, 'członek', 'członków', 'członków')}</span><span>${g.wp} wpisów</span></div></div></div><p>${g.opis}</p><div class="ak">${btn}${blad}${pyt && czlonek && STAN !== 'zadaj' ? `<a class="btn glowny" href="${link('grupa', 'zadaj')}">Zadaj pytanie</a>` : ''}</div></div>
      <nav class="zakladki sp-zakl" data-przesuw aria-label="Zakładki grupy"><a href="${link('grupa', czlonek ? 'zalogowany' : '')}"${pyt ? '' : ' aria-current="page"'}>Wpisy</a><a href="${link('grupa', czlonek ? 'pytania-czlonek' : zal ? 'pytania-nieczlonek' : 'pytania')}"${pyt ? ' aria-current="page"' : ''}>Pytania</a></nav></div>
      <div class="sp-kol-p">${tresc}</div></div>`, { zal, kl: 'sp-dwie', bok: `${skadPunkt()}${tematy('HVAC')}`, lista });
  }

  // ═════════ /grupy/nowa ═════════
  function grupaNowa() {
    const err = STAN === 'bledy' || STAN === 'blad', gosc = STAN === 'gosc', nisko = STAN === 'za-nisko';
    const lista = ['bledy', 'blad', 'za-nisko', 'gosc'];
    if (gosc || nisko)
      return strona('pytania', `<div class="st">${wstecz('Grupy', link('grupy'))}${gosc
        ? komunikat('users-three', 'Zaloguj się, żeby założyć grupę', 'Grupę zakłada Lider od poziomu 2 (Praktyk). Poziom bierze się z ocen po zleceniach i uznanych odpowiedzi.', `<a class="btn glowny" href="logowanie.html">Zaloguj się</a><a class="btn obrys" href="${link('grupy')}">Przeglądaj grupy</a>`)
        : komunikat('lock-simple', 'Zakładanie grup od poziomu 2', 'Twój poziom: 1 · Adept. Do poziomu 2 (Praktyk, 300 pkt) brakuje 180 pkt. Punkty dają oceny po zleceniach i uznane odpowiedzi.', `<a class="btn glowny" href="${link('pytania', 'czekaja')}">Otwarte pytania</a><a class="btn obrys" href="${link('grupy', 'zalogowany')}">Dołącz do istniejącej grupy</a>`)}</div>`, { zal: nisko, szeroka: true, lista });
    strona('pytania', `<div class="fm"><div class="fm-gl">${wstecz('Grupy', link('grupy', 'zalogowany'))}<h1>Załóż grupę</h1><p>Zostaniesz jej moderatorem: przypinasz wpis powitalny, ukrywasz treści i decydujesz o składzie.</p></div>
      <div class="fm-t">${err ? `<div class="sp-blad" role="alert">${I('warning-circle')}<span><b>Nie założyliśmy grupy.</b> ${STAN === 'blad' ? 'To po naszej stronie — wpisane dane zostają w formularzu.' : 'Popraw zaznaczone pole.'}</span></div>` : ''}<form onsubmit="return false"><div class="fs">
        ${pole('n', 'Nazwa grupy', `<input id="n" type="text" value="${err ? (STAN === 'bledy' ? 'PV' : 'Pompy ciepła w modernizacjach') : ''}" placeholder="np. Pompy ciepła w modernizacjach"${STAN === 'bledy' ? ' aria-invalid="true" aria-describedby="n-e"' : ''}>`, { licz: 'od 3 do 120 znaków', err: STAN === 'bledy' ? 'Nazwa: min. 3 znaki' : '' })}
        ${pole('o', 'Opis', '<textarea id="o" rows="4" placeholder="Dla kogo jest grupa i o czym się w niej rozmawia"></textarea>', { licz: 'opcjonalnie, do 2000 znaków' })}
        ${pole('b', 'Branża', '<select id="b"><option>Przekrojowa</option><option>Instalacje HVAC</option><option>Fotowoltaika</option><option>Elektryka</option></select>', { licz: 'opcjonalnie' })}
        <div class="pf"><span class="et" id="kto">Kto może dołączyć</span><div class="wyb-l" role="radiogroup" aria-labelledby="kto"><label><input data-cel-ok type="radio" name="t" checked>Otwarta<small>każdy dołącza od razu</small></label><label><input data-cel-ok type="radio" name="t">Moderowana<small>zatwierdzasz zgłoszenia</small></label></div></div></div>
        <div class="fm-pasek"><a class="btn tekst" href="${link('grupy', 'zalogowany')}">Anuluj</a><span class="sp"></span><button class="btn glowny" type="button">Załóż grupę</button></div></form></div>
      <aside class="fm-bok"><section class="fm-karta"><h2>Twój poziom</h2><div class="kto-k">${aw(ja, 56, true)}<div><b>${ja.n}</b>${odz(ja.lv)}</div></div><p style="margin-top:10px">Wymagany <b>poziom 2 · Praktyk</b> — spełniony.</p></section><section class="fm-karta"><h2>Punkty</h2><p><b>Założenie i prowadzenie grupy nie daje punktów.</b> W grupie punkt bierze się tylko z odpowiedzi na pytanie: uznanej (do +50) albo docenionej (do +10).</p></section></aside></div>`, { zal: true, szeroka: true, lista });
  }

  // ═════════ /tematy/[slug] ═════════
  function temat() {
    const zal = STAN === 'zalogowany', pusty = STAN === 'pusty', lista = listaStanow();
    const spolecz = (o, d, t) => `<article class="sp-post">${aw(o, 40, true)}<div><div class="kto"><b>${o.n}</b>${odz(o.lv)}<span>· ${d}</span></div><p class="duza">${t}</p><div class="akcje">${akcjaL('arrow-square-out', 'Otwórz wpis', link('wpis'))}</div></div></article>`;
    const grup = (o, d, tyt, t, g) => `<article class="sp-post">${aw(o, 40, true)}<div><div class="kto"><b>${o.n}</b>${odz(o.lv)}<span>· ${d}</span></div><a class="sp-grupa" href="${link('grupa')}">${grupaZnak(g, 24)}${g.n}</a><h3><a href="${link('wpis', 'grupowy')}">${tyt}</a></h3><p>${t}</p><div class="akcje">${akcjaL('arrow-square-out', 'Otwórz dyskusję', link('wpis', 'grupowy'))}</div></div></article>`;
    let srodek;
    if (STAN === 'blad') srodek = bladEkranu('Nie udało się wczytać tematu');
    else if (pusty) srodek = komunikat('hash', 'Nikt jeszcze nie użył tego tematu', 'Dodaj #Formalności we wpisie, a pojawi się tutaj.', `<a class="btn obrys" href="feed.html">Wróć do strumienia</a>`);
    else srodek = `<div class="sp-lista">${spolecz(P.tomek, '5 godz. temu', 'Po trzecim odrzuconym protokole mam swoją listę załączników. Najczęściej brakowało świadectwa wzorcowania miernika. #Formalności')}${grup(P.iga, 'wczoraj', 'Odbiór częściowy: co wpisujecie w protokole?', 'Przy etapach rozliczanych osobno warto mieć jeden wzór. #Formalności', G.form)}${spolecz(P.marta, '28.11', 'Zgłoszenie przyłączenia mikroinstalacji: sprawdźcie moc umowną, zanim wyślecie dokumenty. #Formalności')}${grup(P.bartek, '24.11', 'Umowa serwisowa — zapis o dostępie do rozdzielni', 'Bez tego zapisu dwa razy czekaliśmy pod zamkniętymi drzwiami. #Formalności', G.hvac)}</div>`;
    strona('feed', `<div class="naglowek"><div class="sp-h"><h1># Formalności</h1></div></div>
      <div class="sp-wstep sp-temat"><p>Wpisy i dyskusje w grupach z tym tematem, od najnowszych.</p></div>
      <div class="filtry sp-tematy-tel" data-przesuw aria-label="Inne tematy">${['Formalności', 'HVAC', 'Pompy ciepła', 'Fotowoltaika', 'Rozliczenia'].map((t, i) => `<a class="filtr" href="${link('temat')}"${i === 0 ? ' aria-current="page"' : ''}># ${t}</a>`).join('')}</div>
      ${srodek}`, { zal, kl: 'sp-dwie', bok: `${zal ? kartaDrabinki() : ''}${tematy('Formalności')}`, lista });
  }

  // ═════════ Strumień: dwa brakujące wiersze (POST_PUBLISHED, ANSWER_ACCEPTED) ═════════
  const glowaF = (o, czas, ik, t, c) => `<div class="glowa"><a href="profil.html" class="imie">${o.n}</a>${odz(o.lv)}<span class="czas">· ${czas}</span></div><div class="meta"><span class="typ" style="--c:${c}">${I(ik)}<span>${t}</span></span><span class="sep" aria-hidden="true">·</span>${o.branza}</div>`;
  // Dane: actor (z poziomem i branżą), meta {title, groupId, groupName}.
  const wierszWpisGrupy = (o, czas, tyt, g) =>
    `<article class="wpis sp-w">${aw(o, 40, true)}<div>${glowaF(o, czas, 'users-three', 'Wpis w grupie', 'var(--text-muted)')}
      <a class="sp-wg" href="${link('wpis', 'grupowy')}"><span class="gr">${grupaZnak(g, 24)}${g.n}</span><span class="tyt">${tyt}</span><span class="dalej">Otwórz dyskusję${I('arrow-right')}</span></a>
      <div class="akcje"><button class="akcja" type="button" aria-label="Udostępnij" title="Udostępnij">${I('share-network')}</button></div></div></article>`;
  // Dane: actor, meta {threadId, threadTitle}. Autora pytania i przyznanych punktów feed nie niesie → „do +50 pkt”.
  const wierszUznana = (o, czas, tyt) =>
    `<article class="wpis sp-w">${aw(o, 40, true)}<div>${glowaF(o, czas, 'seal-check', 'Uznana odpowiedź', 'var(--t-realizacja)')}
      <div class="swiatlo sp-sw"><div class="scena"><span class="sp-autorp" aria-label="Autor pytania">${I('chats-circle')}</span><div class="promien"><b>do +50<span> pkt</span></b><small>od autora pytania</small></div>${aw(o, 48, true)}</div>
        <a class="dol" href="${link('watek')}"><span class="t"><span class="pod">Odpowiedź uznana w pytaniu</span><span class="tyt">${tyt}</span></span>${I('arrow-right')}</a></div>
      <div class="akcje"><button class="akcja" type="button" aria-label="Udostępnij" title="Udostępnij">${I('share-network')}</button></div></div></article>`;
  function strumienP2() {
    Pro.feed();
    const k = document.querySelector('.kolumna');
    const wpisy = k.querySelectorAll(':scope > .wpis:not([aria-hidden])');
    if (!wpisy.length) return;
    wpisy[0].insertAdjacentHTML('beforebegin', wierszUznana(P.bartek, '5 min', 'Jaki czynnik do starszych jednostek kasetonowych przy wymianie sprężarki?') + wierszWpisGrupy(P.kuba, '9 min', 'Wspólna lista kontrolna przeglądu przed sezonem', G.hvac));
  }

  Object.assign(window.Pro, { pytania, watek, wpis, grupy, grupa, grupaNowa, temat, strumienP2 });
})();
