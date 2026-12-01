// Zrzuty ekranów P2 z LOKALNEGO stacku (opt-in ?wyglad=v17p2) — nazwy jak w makiecie: v17-p2-<ekran>[-stan]-<motyw>-<szer>.png.
// Uruchamia go audyt/harness/v17-p2-app-zrzuty.sh (stack + dane z makiety). Argumenty: <plik P2IDS.json> <katalog> [ekran…]
import { readFileSync, mkdirSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(`${process.cwd()}/apps/web/package.json`);
const { chromium } = require('@playwright/test');
const [plikIds, out, ...wybrane] = process.argv.slice(2);
const I = JSON.parse(readFileSync(plikIds, 'utf8'));
mkdirSync(out, { recursive: true });
const BASE = 'http://localhost:3110';
const cache = '/root/.cache/ms-playwright';
const dir = readdirSync(cache)
  .filter((d) => /^chromium-\d+$/.test(d))
  .sort()
  .pop();

// [nazwa, ścieżka, konto (null = gość), akcja po wejściu]
const g = `/grupy/${I.grupa}`;
const klik = (rola, nazwa) => async (p) => p.getByRole(rola, { name: nazwa }).first().click();
const WIDOKI = [
  ['pytania', '/pytania', null],
  ['pytania-zalogowany', '/pytania', 'ola'],
  ['pytania-czekaja', '/pytania?status=otwarte', null],
  ['pytania-rozwiazane', '/pytania?status=rozwiazane', null],
  ['watek', `/watki/${I.watek}`, null],
  ['watek-zalogowany', `/watki/${I.watek}`, 'ola'],
  ['watek-autor', `/watki/${I.watekAutor}`, 'ola'],
  ['watek-wlasna-odpowiedz', `/watki/${I.watek}`, 'iga'],
  ['watek-nie-czlonek', `/watki/${I.watek}`, 'adept'],
  ['watek-zamkniete', `/watki/${I.watekZamkniety}`, 'ola'],
  ['watek-pusty', `/watki/${I.watekPusty}`, null],
  ['wpis', `/wpisy/${I.wpis}`, null],
  ['wpis-zalogowany', `/wpisy/${I.wpis}`, 'ola'],
  ['wpis-wlasny', `/wpisy/${I.wpisWlasny}`, 'ola'],
  ['wpis-wlasny-usun', `/wpisy/${I.wpisWlasny}`, 'ola', klik('button', 'Usuń wpis')],
  ['wpis-wlasny-edycja', `/wpisy/${I.wpisWlasny}`, 'ola', klik('button', 'Edytuj')],
  ['wpis-pusty', `/wpisy/${I.wpisPusty}`, null],
  ['wpis-grupowy', `${g}/post/${I.post}`, 'ola'],
  ['wpis-grupowy-nieczlonek', `${g}/post/${I.post}`, 'adept'],
  ['wpis-moderator', `${g}/post/${I.post}`, 'ewa'],
  ['grupy', '/grupy', null],
  ['grupy-zalogowany', '/grupy', 'ola'],
  ['grupy-pusty', '/grupy?q=spawanie', null],
  ['grupa', g, null],
  ['grupa-zalogowany', g, 'ola'],
  ['grupa-pisze', g, 'ola', klik('button', 'Napisz')],
  ['grupa-moderator', g, 'ewa'],
  ['grupa-oczekuje', `/grupy/${I.grupaModerowana}`, 'ola'],
  ['grupa-wyproszony', `/grupy/${I.grupaWyproszony}`, 'adept'],
  ['grupa-pytania', `${g}/pytania`, null],
  ['grupa-pytania-czlonek', `${g}/pytania`, 'ola'],
  ['grupa-zadaj', `${g}/pytania?zadaj=1`, 'ola'],
  ['grupa-nowa', '/grupy/nowa', 'ola'],
  [
    'grupa-nowa-bledy',
    '/grupy/nowa',
    'ola',
    async (p) => {
      await p.fill('#n', 'PV');
      await p.getByRole('button', { name: 'Załóż grupę' }).click();
    },
  ],
  ['grupa-nowa-za-nisko', '/grupy/nowa', 'adept'],
  ['grupa-nowa-gosc', '/grupy/nowa', null],
  ['temat', '/tematy/formalnosci', null],
  ['temat-zalogowany', '/tematy/formalnosci', 'ola'],
  ['temat-pusty', `/tematy/${I.tematPusty}`, null],
  ['strumien-p2', '/feed?zakres=wszyscy', 'ola'],
  ['strumien-p2-gosc', '/feed', null],
];
const PARY = new Set([
  'pytania',
  'watek',
  'wpis',
  'grupy',
  'grupa',
  'grupa-nowa',
  'temat',
  'strumien-p2',
  'pytania-zalogowany',
  'watek-zalogowany',
  'wpis-zalogowany',
  'grupy-zalogowany',
  'grupa-zalogowany',
  'temat-zalogowany',
  'watek-autor',
]);

const b = await chromium.launch({ executablePath: `${cache}/${dir}/chrome-linux64/chrome` });
const sesje = {};
async function sesja(konto) {
  if (!konto) return undefined;
  if (!sesje[konto]) {
    const ctx = await b.newContext();
    const r = await ctx.request.post(`${BASE}/api/v1/auth/login`, {
      data: { email: `p2-${konto}@demo.leadersofteams.pl`, password: 'demo-portal-2026' },
    });
    if (!r.ok()) throw new Error(`logowanie ${konto}: ${r.status()} ${await r.text()}`);
    sesje[konto] = await ctx.storageState();
    await ctx.close();
  }
  return sesje[konto];
}
const raport = [];
// Rozgrzewka: pierwszy strzał w świeży serwer potrafił dać zrzut bez części arkuszy.
{
  const p = await b.newPage();
  await p.goto(`${BASE}/pytania?wyglad=v17p2`, { waitUntil: 'networkidle' }).catch(() => null);
  await p.close();
}
for (const [nazwa, sciezka, konto, akcja] of WIDOKI) {
  if (wybrane.length && !wybrane.includes(nazwa)) continue;
  const pary = PARY.has(nazwa);
  const kadry = [
    [390, 844, 2, 'jasny'],
    [1512, 982, 1, 'jasny'],
  ];
  if (pary) kadry.push([390, 844, 2, 'ciemny'], [1512, 982, 1, 'ciemny']);
  if (pary && !nazwa.includes('-zalogowany') && nazwa !== 'watek-autor')
    kadry.push([2560, 1440, 1, 'jasny'], [3440, 1440, 1, 'jasny']);
  for (const [w, h, dsf, motyw] of kadry) {
    const ctx = await b.newContext({
      viewport: { width: w, height: h },
      deviceScaleFactor: dsf,
      reducedMotion: 'reduce',
      hasTouch: w < 500,
      isMobile: w < 500,
      storageState: await sesja(konto),
    });
    await ctx.addCookies([{ name: 'lot_wyglad', value: 'v17p2', url: BASE }]);
    await ctx.addInitScript(
      (m) => localStorage.setItem('lot_theme', m),
      motyw === 'jasny' ? 'light' : 'dark',
    );
    const p = await ctx.newPage();
    const bledy = [];
    p.on('pageerror', (e) => bledy.push(e.message.slice(0, 80)));
    p.on('requestfailed', (q) => q.resourceType() === 'stylesheet' && bledy.push(`css ${q.url()}`));
    p.on(
      'response',
      (q) =>
        q.status() >= 400 && /\.(css|js)$/.test(q.url()) && bledy.push(`${q.status()} ${q.url()}`),
    );
    const r = await p.goto(BASE + sciezka, { waitUntil: 'load' });
    await p.waitForTimeout(700);
    if (akcja) {
      await akcja(p);
      await p.waitForTimeout(500);
    }
    const baza = `${out}/v17-p2-${nazwa}-${motyw}-${w}`;
    if (w < 500 || w > 3000) await p.screenshot({ path: `${baza}-ekran.png` });
    if (w < 500) await p.addStyleTag({ content: '.dolny,.fab{position:static!important}' });
    await p.screenshot({ path: `${baza}.png`, fullPage: w < 500 });
    const m = await p.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      szerokie: [...document.querySelectorAll('.v17 *')]
        .filter(
          (e) => e.getBoundingClientRect().right > innerWidth + 0.5 && !e.closest('[data-przesuw]'),
        )
        .slice(0, 4)
        .map((e) => `${e.tagName}.${e.getAttribute('class')}`),
      v17: Boolean(document.querySelector('.v17')),
      male: [...document.querySelectorAll('.v17 a, .v17 button, .v17 input, .v17 select')]
        .filter((e) => {
          const q = e.getBoundingClientRect();
          return (
            q.width &&
            q.height &&
            Math.min(q.width, q.height) < 43.5 &&
            !e.closest('.nav,.sr,[data-cel-ok],.stopka') &&
            !e.classList.contains('sr')
          );
        })
        .map((e) =>
          (e.getAttribute('aria-label') || e.textContent || e.className).trim().slice(0, 24),
        ),
    }));
    if (
      r.status() !== 200 ||
      !m.v17 ||
      m.sw > w ||
      bledy.length ||
      (w === 390 && motyw === 'jasny' && m.male.length)
    )
      raport.push(
        `${nazwa} ${motyw} ${w}: kod ${r.status()} v17=${m.v17} sw=${m.sw}${m.sw > w ? ` [${m.szerokie.join(' ')}]` : ''} ${bledy.join('|')}${w === 390 && m.male.length ? ` cele<44: ${m.male.slice(0, 8).join(' | ')}` : ''}`,
      );
    await ctx.close();
  }
}
// 404 i brak opt-inu — kryteria zadania.
for (const [sciezka, flaga] of [
  ['/watki/nie-ma', true],
  ['/wpisy/nie-ma', true],
  ['/grupy/nie-ma', true],
  ['/tematy/nie-ma', true],
  ['/grupy/nie-ma/pytania', true],
]) {
  const r = await fetch(BASE + sciezka, { headers: flaga ? { cookie: 'lot_wyglad=v17p2' } : {} });
  raport.push(`status ${sciezka}: ${r.status}`);
}
await b.close();
console.log(raport.join('\n'));
