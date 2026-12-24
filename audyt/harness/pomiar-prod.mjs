// Pomiar ekranów Portalu na żywo (01.12.2026) — zastępuje doraźne skrypty Lidera (szer*.mjs, formy*.mjs).
// Dla każdej trasy i szerokości: kod, czy V17, zoom (od 2400 px ma być 1.4), przewijanie w bok, błędy JS.
//   node audyt/harness/pomiar-prod.mjs [--trasy /,/feed] [--wyglad off] [--zalogowany] [--zrzuty <katalog>] [--base URL]
// --zalogowany: zakłada konto testowe przez bramkę anty-bot, mierzy, potem DELETE /me (konto anonimizowane, 0 śladów `test-*`).
// Uruchamiaj pod kolejką: /root/scripts/vps-kolejka.sh zrzuty -- node audyt/harness/pomiar-prod.mjs …
import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { KONTA, otworz, zaloguj, zarejestruj, api } from '../../wyprawa/harness/harness.mjs';

const arg = (k, d) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const BASE = arg('--base', 'https://leadersofteams.pl');
const TRASY = arg(
  '--trasy',
  '/,/feed,/drabinka,/zlecenia,/uslugi,/dla-firm,/logowanie,/regulamin,/nie-ma-takiej',
).split(',');
const WYGLAD = arg('--wyglad', '');
const ZRZUTY = arg('--zrzuty', '');
const ZALOGOWANY = process.argv.includes('--zalogowany');
if (ZRZUTY) mkdirSync(ZRZUTY, { recursive: true });

const s = await otworz({ mobile: false });
await s.context.addInitScript(() => localStorage.setItem('lot_theme', 'light'));
let konto = null;
try {
  if (ZALOGOWANY) {
    konto = {
      email: `test-pomiar-${Date.now()}@test.invalid`,
      haslo: randomBytes(18).toString('base64url') + 'a1!',
      nazwa: 'Test Pomiar (konto techniczne)',
    };
    KONTA.pomiar = konto;
    s.konto = 'pomiar';
    await zarejestruj('pomiar');
    await zaloguj(s);
  }
  const bledy = [];
  s.page.on('pageerror', (e) => bledy.push(e.message.slice(0, 100)));
  console.log('szer  trasa                         kod  v17  zoom  bok  błędy');
  for (const [w, h] of [
    [390, 844],
    [1512, 982],
    [2560, 1440],
    [3440, 1440],
  ]) {
    await s.page.setViewportSize({ width: w, height: h });
    for (const t of TRASY) {
      bledy.length = 0;
      const url = BASE + t + (WYGLAD ? `${t.includes('?') ? '&' : '?'}wyglad=${WYGLAD}` : '');
      const r = await s.page.goto(url, { waitUntil: 'load', timeout: 45000 }).catch((e) => {
        // Powód do kolumny „błędy”: samo ERR nie mówi, czy padła strona, czy przeglądarka przerwała przejście.
        bledy.push(e.message.split('\n')[0].slice(0, 110));
        return null;
      });
      await s.page.waitForTimeout(900);
      const m = await s.page.evaluate(() => ({
        v17: Boolean(document.querySelector('.v17, .v17p')),
        zoom: getComputedStyle(document.documentElement).zoom,
        bok: document.documentElement.scrollWidth - innerWidth,
      }));
      console.log(
        `${String(w).padEnd(5)} ${t.padEnd(29)} ${String(r?.status() ?? 'ERR').padEnd(4)} ${m.v17 ? 'tak' : 'nie'}  ${m.zoom.padEnd(4)}  ${m.bok > 0 ? m.bok : 0}    ${bledy.join(' | ')}`,
      );
      if (ZRZUTY && (w === 390 || w === 3440))
        await s.page.screenshot({
          path: `${ZRZUTY}/${t.replace(/\W+/g, '_') || 'glowna'}-${w}.png`,
        });
    }
  }
} finally {
  if (konto) console.log('usunięcie konta testowego:', (await api(s, 'DELETE', '/me')).status);
  await s.browser.close();
}
