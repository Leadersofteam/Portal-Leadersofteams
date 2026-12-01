// Audyt P2 na produkcji: zrzuty + sondy DOM (rozlanie, cele < 44 px na 390, tekst < 12 px, nagłówki, błędy JS) dla gościa
// i zalogowanego. Konto testowe powstaje przez bramkę anty-bot, dołącza do jednej grupy, na końcu ją opuszcza i usuwa się
// (DELETE /me z ponowieniem przy 429). Tempo celowo wolne: limit API 300/min na klienta.
//   node audyt/harness/audyt-p2-prod.mjs <katalog> <watek> <wpis> <grupa> <temat> [--flaga v17p2|-]
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { KONTA, otworz, zaloguj, zarejestruj, api } from '../../wyprawa/harness/harness.mjs';

const [out, T, W, G, S, ...reszta] = process.argv.slice(2);
const flaga = reszta[reszta.indexOf('--flaga') + 1] ?? 'v17p2';
const BASE = 'https://leadersofteams.pl';
mkdirSync(out, { recursive: true });
const g = `/grupy/${G}`;
const TRASY = [
  ['pytania', '/pytania'],
  ['pytania-otwarte', '/pytania?status=otwarte'],
  ['watek', `/watki/${T}`],
  ['wpis', `/wpisy/${W}`],
  ['grupy', '/grupy'],
  ['grupa-nowa', '/grupy/nowa'],
  ['grupa', g],
  ['grupa-pytania', `${g}/pytania`],
  ['temat', `/tematy/${S}`],
  ['feed', '/feed?zakres=wszyscy'],
];
const KADRY = [
  [390, 844, 'light'],
  [390, 844, 'dark'],
  [1512, 982, 'light'],
  [1512, 982, 'dark'],
  [2560, 1440, 'light'],
  [2560, 1440, 'dark'],
  [3440, 1440, 'light'],
  [3440, 1440, 'dark'],
];
const wyniki = [];
const czekaj = (ms) => new Promise((r) => setTimeout(r, ms));

async function przejdz(s, kto, trasy) {
  const bledy = [];
  const naBlad = (e) => bledy.push(e.message.slice(0, 80));
  s.page.on('pageerror', naBlad);
  for (const [w, h, motyw] of KADRY) {
    await s.page.setViewportSize({ width: w, height: h });
    await s.page.addInitScript((m) => localStorage.setItem('lot_theme', m), motyw);
    for (const [nazwa, sciezka] of trasy) {
      bledy.length = 0;
      const r = await s.page
        .goto(BASE + sciezka, { waitUntil: 'load', timeout: 60000 })
        .catch(() => null);
      await s.page.waitForTimeout(900);
      const baza = `${out}/${kto}-${nazwa}-${motyw}-${w}`;
      await s.page.screenshot({ path: `${baza}.png` });
      const m = await s.page.evaluate(() => {
        const widoczny = (e) => {
          const q = e.getBoundingClientRect();
          return q.width > 1 && q.height > 1 && getComputedStyle(e).visibility !== 'hidden';
        };
        const root = document.querySelector('.v17');
        const el = [
          ...(root?.querySelectorAll('a,button,input,select,textarea,summary') ?? []),
        ].filter(widoczny);
        return {
          v17: Boolean(root),
          temat: document.documentElement.dataset.theme ?? 'dark',
          sw: document.documentElement.scrollWidth,
          male: el
            .filter((e) => {
              if (e.closest('.nav,.sr,[data-cel-ok],.stopka,p')) return false;
              const q = e.getBoundingClientRect();
              const a = getComputedStyle(e, '::after');
              const dod =
                a.content !== 'none' && a.position === 'absolute' ? parseFloat(a.height) || 0 : 0;
              return Math.max(q.height, dod) < 43.5;
            })
            .map((e) =>
              (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 24),
            ),
          drobne: [...(root?.querySelectorAll('p,span,b,small,a,li,dt,dd,label') ?? [])].filter(
            (e) =>
              widoczny(e) &&
              e.childElementCount === 0 &&
              e.textContent.trim() &&
              parseFloat(getComputedStyle(e).fontSize) < 11.5,
          ).length,
          h1: [...document.querySelectorAll('h1')].map((e) => e.textContent.trim().slice(0, 40)),
          bezEtykiety: el.filter(
            (e) =>
              ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.tagName) &&
              !e.labels?.length &&
              !e.getAttribute('aria-label'),
          ).length,
          bezNazwy: el.filter(
            (e) =>
              ['A', 'BUTTON'].includes(e.tagName) &&
              !(e.getAttribute('aria-label') || e.textContent.trim() || e.title),
          ).length,
        };
      });
      if (w === 390) await s.page.screenshot({ path: `${baza}-cala.png`, fullPage: true });
      wyniki.push({ kto, nazwa, w, motyw, kod: r?.status() ?? 0, ...m, bledy: [...bledy] });
      await czekaj(kto === 'zal' ? 2200 : 900);
    }
  }
  s.page.off('pageerror', naBlad);
}

const ciastko = flaga === '-' ? [] : [{ name: 'lot_wyglad', value: flaga, url: BASE }];
const gosc = await otworz({ mobile: false });
await gosc.context.addCookies(ciastko);
await przejdz(gosc, 'gosc', TRASY);
await gosc.browser.close();

await czekaj(61000);
const s = await otworz({ mobile: false });
await s.context.addCookies(ciastko);
KONTA.audyt = {
  email: `test-audyt-${Date.now()}@test.invalid`,
  haslo: randomBytes(18).toString('base64url') + 'a1!',
  nazwa: 'Test Audyt (konto techniczne)',
};
s.konto = 'audyt';
try {
  await zarejestruj('audyt');
  await zaloguj(s);
  await przejdz(s, 'zal', TRASY);
  await czekaj(30000);
  console.log('dołączenie:', (await api(s, 'POST', `/groups/${G}/join`)).status);
  await przejdz(s, 'czlonek', [
    ['grupa', g],
    ['grupa-zadaj', `${g}/pytania?zadaj=1`],
    ['watek', `/watki/${T}`],
  ]);
} finally {
  await czekaj(61000);
  console.log('opuszczenie grupy:', (await api(s, 'POST', `/groups/${G}/leave`)).status);
  for (let i = 0; i < 4; i++) {
    const st = (await api(s, 'DELETE', '/me')).status;
    console.log('usunięcie konta testowego', KONTA.audyt.email, st);
    if (st !== 429) break;
    await czekaj(65000);
  }
  await s.browser.close();
  writeFileSync(`${out}/wyniki.json`, JSON.stringify(wyniki));
}
const zle = wyniki.filter(
  (x) =>
    x.kod !== 200 ||
    !x.v17 ||
    x.sw > x.w ||
    x.bledy.length ||
    x.bezEtykiety ||
    x.bezNazwy ||
    x.h1.length !== 1 ||
    (x.w === 390 && x.male.length) ||
    x.drobne ||
    x.temat !== x.motyw,
);
console.log(`widoków: ${wyniki.length}, z uwagami: ${zle.length}`);
for (const x of zle)
  console.log(
    `${x.kto} ${x.nazwa} ${x.motyw} ${x.w}: kod ${x.kod}${x.v17 ? '' : ' NIE-V17'} sw=${x.sw} h1=${JSON.stringify(x.h1)}${x.w === 390 && x.male.length ? ` cele=${x.male.slice(0, 6).join('|')}` : ''}${x.drobne ? ` drobne=${x.drobne}` : ''}${x.bezEtykiety ? ` bezEtykiety=${x.bezEtykiety}` : ''}${x.bezNazwy ? ` bezNazwy=${x.bezNazwy}` : ''} ${x.bledy.join(' | ')}`,
  );
