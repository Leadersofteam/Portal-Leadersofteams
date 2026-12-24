// Zrzuty ekranów P3 z LOKALNEGO stacku (opt-in ?wyglad=v17p3) — nazwy jak w makiecie: v17-p3-<ekran>[-stan]-<motyw>-<szer>.png.
// Uruchamia go audyt/harness/v17-p3-app-zrzuty.sh (stack + dane z makiety). Argumenty: <plik P3IDS.json> <katalog> [ekran…]
import { readFileSync, mkdirSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(`${process.cwd()}/apps/web/package.json`);
const { chromium } = require('@playwright/test');
const [out, ...wybrane] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const BASE = 'http://localhost:3110';
const cache = '/root/.cache/ms-playwright';
const dir = readdirSync(cache)
  .filter((d) => /^chromium-\d+$/.test(d))
  .sort()
  .pop();

// [nazwa, ścieżka, konto, akcja po wejściu]
const WIDOKI = [
  ['panel', '/panel', 'ola'],
  ['panel-firma', '/panel', 'jan'],
  ['panel-nowy', '/panel', 'nowy'],
  ['panel-moderator', '/panel', 'mod'],
  ['panel-pusty', '/panel', 'pusty'],
];
WIDOKI.push(
  ['panel-konto', '/panel/konto', 'ola'],
  ['panel-konto-firma', '/panel/konto', 'jan'],
  [
    'panel-konto-usun',
    '/panel/konto',
    'ola',
    async (p) => p.getByRole('button', { name: 'Usuń konto', exact: true }).click(),
  ],
  ['panel-profil', '/panel/profil', 'ola'],
  ['panel-uslugi', '/panel/uslugi', 'ola'],
  ['panel-uslugi-pusty', '/panel/uslugi', 'pusty'],
  ['panel-uslugi-brak-profilu', '/panel/uslugi', 'jan'],
  ['panel-oferty', '/panel/oferty', 'ola'],
  ['panel-oferty-pusty', '/panel/oferty', 'pusty'],
  [
    'panel-oferty-wycofanie',
    '/panel/oferty',
    'ola',
    async (p) => p.getByRole('button', { name: 'Wycofaj' }).last().click(),
  ],
  ['panel-zlecenia', '/panel/zlecenia', 'jan'],
  ['panel-zlecenia-pusty', '/panel/zlecenia', 'fp'],
  ['panel-zlecenia-brak-firmy', '/panel/zlecenia', 'nowy'],
  ['panel-zapisane', '/panel/zapisane', 'ola'],
  ['panel-zapisane-pusty', '/panel/zapisane', 'pusty'],
  ['panel-ulubione', '/panel/ulubione', 'ola'],
  ['panel-ulubione-pusty', '/panel/ulubione', 'pusty'],
  // Zawsze PO zrzutach półki: „Usuń” zmienia dane, więc każdy późniejszy widok zapisanych widziałby krótszą listę.
  [
    'panel-zapisane-po-usun',
    '/panel/zapisane',
    'ola',
    async (p) => {
      await p
        .getByRole('button', { name: /^Usuń z zapisanych/ })
        .last()
        .click();
      await p.waitForTimeout(1500);
    },
  ],
  ['panel-punkty', '/panel/punkty', 'ola'],
  ['panel-punkty-pusty', '/panel/punkty', 'pusty'],
  [
    'panel-punkty-wiecej',
    '/panel/punkty',
    'ola',
    async (p) => {
      await p.getByRole('button', { name: 'Pokaż więcej' }).click();
      await p.locator('.mj-hist').nth(22).waitFor({ timeout: 5000 });
    },
  ],
  ['panel-zapros', '/panel/zapros', 'ola'],
  [
    'panel-zapros-bledy',
    '/panel/zapros',
    'ola',
    async (p) => {
      await p.fill('#em', 'anna.kowalska');
      await p.getByRole('button', { name: 'Wyślij zaproszenie' }).click();
    },
  ],
  // Prawdziwa wysyłka na lokalnym stacku: mail idzie do logu API (brak SMTP), w bazie nie zostaje nic (ADR-004).
  [
    'panel-zapros-wyslano',
    '/panel/zapros',
    'ola',
    async (p) => {
      await p.fill('#em', 'anna.kowalska@example.com');
      await p.getByRole('button', { name: 'Wyślij zaproszenie' }).click();
      await p.getByTestId('invite-sent').waitFor({ timeout: 8000 });
    },
  ],
  ['panel-profil-nowy', '/panel/profil', 'nowy'],
  ['powiadomienia', '/powiadomienia', 'ola'],
  ['powiadomienia-pusty', '/powiadomienia', 'pusty'],
  ['weryfikacja-zly-token', '/weryfikacja?token=nieistniejacy-token-0123456789', 'ola'],
  ['weryfikacja-zly-token-gosc', '/weryfikacja?token=nieistniejacy-token-0123456789', null],
  ['weryfikacja-brak-tokenu', '/weryfikacja', 'ola'],
  [
    'panel-profil-bledy',
    '/panel/profil',
    'ola',
    async (p) => {
      await p.fill('#nagl', 'HVAC');
      await p.getByRole('button', { name: 'Zapisz profil' }).click();
    },
  ],
);
const PARY = new Set([
  'panel',
  'panel-konto',
  'panel-profil',
  'panel-uslugi',
  'panel-oferty',
  'panel-zlecenia',
  'panel-zapisane',
  'panel-ulubione',
  'panel-punkty',
  'panel-zapros',
  'powiadomienia',
  'weryfikacja-zly-token',
]);
const b = await chromium.launch({ executablePath: `${cache}/${dir}/chrome-linux64/chrome` });
const sesje = {};
async function sesja(konto) {
  if (!konto) return undefined;
  if (!sesje[konto]) {
    const ctx = await b.newContext();
    const r = await ctx.request.post(`${BASE}/api/v1/auth/login`, {
      data: { email: `p3-${konto}@demo.leadersofteams.pl`, password: 'demo-portal-2026' },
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
  await p.goto(`${BASE}/panel?wyglad=v17p3`, { waitUntil: 'networkidle' }).catch(() => null);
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
  if (pary) kadry.push([2560, 1440, 1, 'jasny'], [3440, 1440, 1, 'jasny']);
  for (const [w, h, dsf, motyw] of kadry) {
    const ctx = await b.newContext({
      viewport: { width: w, height: h },
      deviceScaleFactor: dsf,
      reducedMotion: 'reduce',
      hasTouch: w < 500,
      isMobile: w < 500,
      storageState: await sesja(konto),
    });
    await ctx.addCookies([{ name: 'lot_wyglad', value: 'v17p3', url: BASE }]);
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
    const baza = `${out}/v17-p3-${nazwa}-${motyw}-${w}`;
    if (w < 500 || w > 3000) await p.screenshot({ path: `${baza}-ekran.png` });
    if (w < 500) await p.addStyleTag({ content: '.dolny,.fab{position:static!important}' });
    await p.screenshot({ path: `${baza}.png`, fullPage: w < 500 });
    const m = await p.evaluate(
      (w) => ({
        sw: document.documentElement.scrollWidth,
        szerokie: [...document.querySelectorAll('.v17 *')]
          .filter((e) => e.getBoundingClientRect().right > w + 0.5 && !e.closest('[data-przesuw]'))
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
      }),
      w,
    );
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
await b.close();
console.log(raport.join('\n'));
