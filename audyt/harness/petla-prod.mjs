// Pętla „Lider spotyka Firmę” na żywo (24.12.2026): gość opisuje zlecenie z profilu Lidera → konto i firma → publikacja →
// zaproszenie u Lidera → oferta → firma ją widzi. Zakłada dwa konta `test-*@test.invalid` i ZAWSZE sprząta: anuluje zlecenie, DELETE /me.
//   /root/scripts/vps-kolejka.sh zrzuty -- node audyt/harness/petla-prod.mjs [--base URL] [--baza <kontener mysql>] [--zrzuty <katalog>]
// Publikacja wymaga potwierdzonego adresu, a konto testowe nie ma skrzynki: skrypt potwierdza SQL-em wyłącznie własne konto testowe.
// Zlecenie idzie w branżę „Budownictwo i instalacje”. Jeśli są w niej prawdziwi Liderzy, dostaną powiadomienie o teście — sprawdź przed startem.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { otworz } from '../../wyprawa/harness/harness.mjs';

const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const BASE = arg('--base', 'https://leadersofteams.pl');
const ZRZUTY = arg('--zrzuty', '');
const BAZA = arg('--baza', 'portal-prod-mysql-1');
if (ZRZUTY) mkdirSync(ZRZUTY, { recursive: true });
const st = Date.now();
const haslo = randomBytes(18).toString('base64url') + 'a1!';
const API = `${BASE}/api/v1`;
let zle = 0;
const krok = (nazwa, ok, info = '') => {
  if (!ok) zle++;
  console.log(ok ? 'OK ' : 'ŹLE', nazwa, info);
};
const zrzut = (p, n) =>
  ZRZUTY && p.screenshot({ path: `${ZRZUTY}/${n}.png`, fullPage: true }).catch(() => {});

const s = await otworz({ mobile: false });
const nowa = async () => {
  const c = await s.browser.newContext({ locale: 'pl-PL', viewport: { width: 1440, height: 950 } });
  await c.addInitScript(() => localStorage.setItem('lot_theme', 'light'));
  const p = await c.newPage();
  p.setDefaultTimeout(20_000);
  p.on('pageerror', (e) => krok('błąd JS', false, `${p.url()} ${e.message.slice(0, 120)}`));
  return p;
};
const wyslij = (p, sciezka, method = 'POST', data = {}) =>
  p.request.fetch(API + sciezka, { method, data, headers: { origin: BASE } });
/** Klik do skutku: przed hydracją przycisk bywa jeszcze martwy. */
async function klikaj(p, nazwa, slad) {
  for (let i = 0; i < 8; i++) {
    await p
      .getByRole('button', { name: nazwa, exact: true })
      .click({ timeout: 3000 })
      .catch(() => {});
    if (await slad().catch(() => false)) return true;
  }
  return false;
}
const adres = (p, re) => () => p.waitForURL(re, { timeout: 4000 }).then(() => true);
const widac = (l) => () => l.waitFor({ timeout: 4000 }).then(() => true);

const lider = await nowa();
const firma = await nowa();
let zlecenie = null;
let zalozone = [];
try {
  await lider.goto(`${BASE}/rejestracja`);
  await lider.getByLabel('Imię i nazwisko (lub nazwa)').fill('Test Lider (konto techniczne)');
  await lider.getByLabel('E-mail', { exact: true }).fill(`test-petla-l-${st}@test.invalid`);
  await lider.getByLabel(/^Hasło/).fill(haslo);
  await lider.getByRole('button', { name: 'Utwórz konto' }).click();
  await lider.waitForURL('**/start', { timeout: 30_000 });
  zalozone.push(['lider', lider]);
  krok('konto Lidera', true);
  const { industries } = await (await lider.request.get(`${API}/industries`)).json();
  const branza = industries.find((i) => i.slug === 'budownictwo-instalacje');
  krok('nowa branża w API', Boolean(branza), `${industries.length} branż`);
  const pr = await wyslij(lider, '/me/leader-profile', 'POST', {
    industryId: branza.id,
    headline: 'TEST techniczny — konto zaraz zniknie',
  });
  krok('profil Lidera', pr.ok(), String(pr.status()));
  const liderId = (await (await lider.request.get(`${API}/me/leader-profile`)).json()).profile.id;

  await firma.goto(`${BASE}/zlecenia/nowe?lider=${liderId}`);
  await firma.getByTestId('for-leader').waitFor();
  await firma.getByLabel(/^Tytuł/).fill('TEST techniczny — proszę nie składać ofert');
  await firma
    .getByLabel(/Opis potrzeby/)
    .fill('Sprawdzenie działania Portalu po wdrożeniu. Zlecenie zaraz zostanie anulowane.');
  await firma.getByLabel(/^Budżet od/).fill('1000');
  await firma.getByLabel(/^Budżet do/).fill('2000');
  await firma.getByLabel(/Gdzie odbędzie się praca/).selectOption('ONSITE');
  await firma.getByLabel('Miejscowość').fill('Kielce');
  await zrzut(firma, '1-formularz');
  await firma.getByRole('button', { name: 'Dalej: konto i firma' }).click();
  await firma.waitForURL(/\/rejestracja\?cel=firma/);
  await firma.getByLabel('Imię i nazwisko (lub nazwa)').fill('Test Firma (konto techniczne)');
  await firma.getByLabel('Nazwa firmy', { exact: true }).fill('Test (konto techniczne)');
  await firma.getByLabel('E-mail', { exact: true }).fill(`test-petla-f-${st}@test.invalid`);
  await firma.getByLabel(/^Hasło/).fill(haslo);
  await firma.getByRole('button', { name: 'Utwórz konto' }).click();
  await firma.waitForURL('**/zlecenia/nowe', { timeout: 30_000 });
  zalozone.push(['firma', firma]);
  krok('konto i firma, szkic wrócił', await widac(firma.getByTestId('draft-restored'))());
  await klikaj(firma, 'Dalej: budżet i warunki', widac(firma.getByLabel('Miejscowość')));
  krok(
    'szkic zlecenia',
    await klikaj(firma, 'Zapisz szkic zlecenia', adres(firma, /\/zlecenia\/(?!nowe)[a-z0-9]+$/)),
  );
  zlecenie = new URL(firma.url()).pathname.split('/').pop();
  krok(
    'szkic niewidoczny dla Lidera',
    (await lider.goto(`${BASE}/zlecenia/${zlecenie}`)).status() === 404,
  );
  const bezPotwierdzenia = await wyslij(firma, `/orders/${zlecenie}/publish`);
  krok(
    'publikacja bez potwierdzonego adresu odrzucona',
    bezPotwierdzenia.status() >= 400,
    String(bezPotwierdzenia.status()),
  );
  execFileSync(
    'docker',
    [
      'exec',
      BAZA,
      'sh',
      '-c',
      `mysql -uroot -p"$MYSQL_ROOT_PASSWORD" portal -e "UPDATE users SET emailVerifiedAt=NOW(3) WHERE email='test-petla-f-${st}@test.invalid'"`,
    ],
    { stdio: 'pipe' },
  );
  await firma.reload();
  const zapr = firma.getByTestId('zaproszenia');
  krok(
    'publikacja i zaproszenie',
    await klikaj(firma, 'Opublikuj zlecenie', widac(zapr.getByText('Czeka na odpowiedź').first())),
  );
  let doszlo = false;
  for (let i = 0; i < 15 && !doszlo; i++) {
    doszlo = (await (await lider.request.get(`${API}/me/notifications`)).text()).includes(
      'leader_invited',
    );
    if (!doszlo) await lider.waitForTimeout(1500);
  }
  krok('powiadomienie u Lidera (worker)', doszlo);
  await lider.goto(`${BASE}/panel`);
  await zrzut(lider, '2-panel-lidera');
  krok('nowy panel bez parametru', (await lider.locator('.v17 .mj-zak').count()) > 0);
  await lider.goto(`${BASE}/zlecenia/${zlecenie}`);
  krok('baner zaproszenia', await widac(lider.getByTestId('zaproszenie'))());
  await zrzut(lider, '3-zaproszenie');
  await lider
    .getByLabel(/Wiadomość do firmy/)
    .fill('TEST techniczny. Oferta zniknie razem z kontem testowym.');
  await lider.getByLabel(/Proponowany budżet/).fill('1500');
  await lider.getByLabel(/Czas realizacji/).fill('4');
  krok('oferta', await klikaj(lider, 'Wyślij ofertę', adres(lider, /\/oferty\/[a-z0-9]+/)));
  await firma.reload();
  krok('firma widzi ofertę', await widac(zapr.getByRole('link', { name: 'Zobacz ofertę' }))());
  await zrzut(firma, '4-firma');
  const drabinka = await (await lider.request.get(`${API}/me/ladder`)).json();
  krok('0 punktów', drabinka.state.totalPoints === 0 && !drabinka.state.pendingPoints);
  for (const u of ['/panel/wiedza', '/panel/wizytowka', '/powiadomienia', '/panel/konto']) {
    const r = await lider.goto(BASE + u);
    krok(u, r.status() === 200, String(r.status()));
  }
} catch (e) {
  krok('przerwane', false, e.message.split('\n')[0]);
} finally {
  if (zlecenie)
    console.log(
      'anulowanie zlecenia:',
      (await wyslij(firma, `/orders/${zlecenie}/cancel`)).status(),
    );
  for (const [kto, p] of zalozone)
    console.log('usunięcie konta', kto, (await wyslij(p, '/me', 'DELETE')).status());
  await s.browser.close();
}
console.log(zle ? `WYNIK: ${zle} błędów` : 'WYNIK: wszystko działa');
process.exit(zle ? 1 : 0);
