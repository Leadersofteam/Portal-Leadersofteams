import { readdirSync } from 'node:fs';
import { join } from 'node:path';

import { expect, test, type APIRequestContext } from '@playwright/test';

import { adresKanoniczny } from '../lib/adres-kanoniczny';
import { bezPytan, bezWpisow } from '../lib/indeksowanie';
import { leaderProfileJsonLd } from '../lib/jsonld';
import { SITE_URL } from '../lib/site';

// Co widzi wyszukiwarka. Błąd „strona wskazuje jako oryginał stronę główną” wracał w pojedynczych widokach
// (26.11 grupy, 28.12 /liderzy), dlatego lista tras jest czytana Z DYSKU: nowa strona bez decyzji = czerwony test.

const canonicale = (html: string) =>
  [...html.matchAll(/<link rel="canonical" href="([^"]*)"/g)].map((m) => m[1]);
const roboty = (html: string) =>
  [...html.matchAll(/<meta name="robots" content="([^"]*)"/g)].map((m) => m[1]).join(',');
/** Strona główna: Next pisze `https://host`, sitemapa `https://host/` — to ten sam adres. */
const norm = (u: string | undefined) => (u ? new URL(u).href : u);

async function strona(request: APIRequestContext, adres: string) {
  const res = await request.get(adres, { maxRedirects: 0 });
  return { status: res.status(), html: await res.text() };
}

async function wlasnyAdres(request: APIRequestContext, sciezka: string) {
  const { status, html } = await strona(request, sciezka);
  expect.soft(status, sciezka).toBe(200);
  expect.soft(canonicale(html).map(norm), sciezka).toEqual([norm(`${SITE_URL}${sciezka}`)]);
  expect.soft(roboty(html), sciezka).not.toContain('noindex');
}

/** Publiczne adresy bez parametrów: canonical na siebie i zgoda na indeks. */
const PUBLICZNE = [
  '/',
  '/dla-firm',
  '/drabinka',
  '/droga',
  '/feed',
  '/grupy',
  '/liderzy',
  '/prywatnosc',
  '/pytania',
  '/regulamin',
  '/uslugi',
  '/wiedza',
  '/zlecenia',
  '/zlecenia/nowe',
];
/** Otwarte dla gościa, ale poza indeksem. */
const NOINDEX = [
  '/firma/nowa',
  '/grupy/nowa',
  '/logowanie',
  '/nie-pamietam-hasla',
  '/offline',
  '/rejestracja',
  '/reset-hasla',
  '/szukaj',
  '/weryfikacja',
  '/wypis-digest',
];
/** Gość dostaje przekierowanie na /logowanie. */
const ZA_LOGOWANIEM = ['/powiadomienia', '/start', '/uslugi/nowa'];

/** Adresy publiczne tras bez parametrów: bez grup „(x)” i bez zaplecza rewrite'u `/v17`, `/v17p6`. */
function trasyStatyczne(): string[] {
  const app = join(__dirname, '../app');
  const adresy = readdirSync(app, { recursive: true, encoding: 'utf8' })
    .filter((p) => /(^|\/)page\.tsx$/.test(p))
    .map((p) => p.split('/').slice(0, -1))
    .map((s) => s.filter((x) => !x.startsWith('(')))
    .map((s) => `/${(/^v17(p6)?$/.test(s[0] ?? '') ? s.slice(1) : s).join('/')}`)
    .filter((p) => !p.includes('['));
  return [...new Set(adresy)].sort();
}

test.describe('canonical i noindex', () => {
  test('każda trasa statyczna ma decyzję: indeks, noindex albo logowanie', () => {
    const bezPanelu = trasyStatyczne().filter((p) => !/^\/panel(\/|$)/.test(p));
    expect(bezPanelu).toEqual([...PUBLICZNE, ...NOINDEX, ...ZA_LOGOWANIEM].sort());
  });

  test('publiczne trasy statyczne: canonical == własny adres, bez noindex', async ({ request }) => {
    for (const p of PUBLICZNE) await wlasnyAdres(request, p);
  });

  test('strony kont i formularze: noindex, bez canonical na inną stronę', async ({ request }) => {
    for (const p of NOINDEX) {
      const { html } = await strona(request, p);
      expect.soft(roboty(html), p).toContain('noindex');
      for (const c of canonicale(html)) expect.soft(c, p).toBe(`${SITE_URL}${p}`);
    }
  });

  test('każdy adres sitemapy: 200, canonical == własny adres, bez noindex', async ({ request }) => {
    const xml = await (await request.get('/sitemap.xml')).text();
    const adresy = [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]!);
    // Seed daje 11 branż × 3 huby; mniej znaczy, że API nie odpowiedziało i test niczego nie sprawdził.
    expect(adresy.length).toBeGreaterThan(40);
    expect(new Set(adresy).size).toBe(adresy.length);
    for (const a of adresy) {
      expect(a.startsWith(SITE_URL), a).toBe(true);
      await wlasnyAdres(request, a.slice(SITE_URL.length) || '/');
    }
  });

  test('lista z filtrem: canonical na listę i noindex, follow', async ({ request }) => {
    for (const lista of ['/liderzy', '/uslugi', '/zlecenia']) {
      for (const q of ['?industryId=x', '?industryId=x&industryId=y', '?q=audyt']) {
        const { html } = await strona(request, `${lista}${q}`);
        expect.soft(canonicale(html), lista + q).toEqual([`${SITE_URL}${lista}`]);
        expect.soft(roboty(html), lista + q).toBe('noindex, follow');
      }
    }
    for (const [adres, lista] of [
      ['/feed?filtr=pytania', '/feed'],
      ['/pytania?status=otwarte', '/pytania'],
    ] as const) {
      const { html } = await strona(request, adres);
      expect.soft(canonicale(html), adres).toEqual([`${SITE_URL}${lista}`]);
    }
  });

  test('nieistniejący adres: 404 bez canonical', async ({ request }) => {
    for (const p of [
      '/nie-ma-takiej-strony',
      '/firmy/nie-ma',
      '/grupy/nie-ma',
      '/liderzy/nie-ma',
    ]) {
      const { status, html } = await strona(request, p);
      expect.soft(status, p).toBe(404);
      expect.soft(canonicale(html), p).toEqual([]);
    }
  });

  test('robot szanujący nofollow nie wejdzie z list w filtry', async ({ request }) => {
    for (const lista of ['/liderzy', '/uslugi', '/zlecenia', '/wiedza']) {
      const { html } = await strona(request, lista);
      const zFiltrem = [...html.matchAll(/<a [^>]*>/g)]
        .map((m) => m[0])
        .filter((a) => /href="[^"]*\?[^"]*(industryId|branza|cena|poziom|budzet|tryb|q)=/.test(a));
      // Bez tego zmiana kształtu linku zostawiłaby test zielony i pusty. /liderzy filtruje formularzem, nie linkami.
      if (lista !== '/liderzy' && lista !== '/wiedza')
        expect(zFiltrem.length, lista).toBeGreaterThan(5);
      for (const a of zFiltrem) expect.soft(a, lista).toMatch(/rel="[^"]*nofollow/);
    }
  });

  test('robots.txt: strony z noindex są dostępne dla robota, panel i token wypisu nie', async ({
    request,
  }) => {
    const wiersze = (await (await request.get('/robots.txt')).text()).split('\n');
    const zakazy = wiersze.filter((w) => w.startsWith('Disallow: ')).map((w) => w.slice(10));
    for (const p of NOINDEX.filter((x) => x !== '/wypis-digest')) {
      expect(
        zakazy.some((z) => p.startsWith(z)),
        p,
      ).toBe(false);
    }
    for (const p of ['/panel', '/powiadomienia', '/wypis-digest', '/v17/', '/v17p6']) {
      expect(zakazy).toContain(p);
    }
  });
});

test.describe('jeden adres na stronę (308)', () => {
  const apex = new URL(SITE_URL);
  const dla = (host: string | null, pathname: string, search = '', proto = 'https') =>
    adresKanoniczny({ host, proto, pathname, search });

  test('www, ukośnik i query w jednym skoku', () => {
    expect(dla(`www.${apex.host}`, '/uslugi/', '?q=a&q=b')).toBe(`${SITE_URL}/uslugi?q=a&q=b`);
    expect(dla(`WWW.${apex.host}`, '/')).toBe(`${SITE_URL}/`);
    expect(dla(`www.${apex.host}:443`, '/feed')).toBe(`${SITE_URL}/feed`);
    expect(dla(apex.host, '/uslugi//')).toBe(`${SITE_URL}/uslugi`);
    expect(dla(`staging.${apex.host}`, '/uslugi/')).toBe(`https://staging.${apex.host}/uslugi`);
  });

  test('właściwy adres zostaje nietknięty', () => {
    expect(dla(apex.host, '/')).toBeNull();
    expect(dla(apex.host, '/uslugi', '?q=a/')).toBeNull();
    expect(dla('localhost:3000', '/feed', '', 'http')).toBeNull();
  });

  test('nie da się przekierować na obcy host', () => {
    for (const p of ['//obcy.host', '//obcy.host/', '///obcy.host/', '/\\obcy.host/']) {
      expect(new URL(dla(apex.host, p)!).host, p).toBe(apex.host);
      expect(dla(apex.host, p), p).toBe(`${SITE_URL}/obcy.host`);
    }
    for (const h of ['obcy.host', `obcy${apex.host}`, `${apex.host}.obcy.host`, null]) {
      expect(dla(h, '/uslugi/'), String(h)).toBe(`${SITE_URL}/uslugi`);
    }
  });

  test('na działającym serwerze: jeden skok, `/` i /api bez zmian', async ({
    request,
    baseURL,
  }) => {
    const skok = async (p: string, headers: Record<string, string> = {}) => {
      const res = await request.get(p, { maxRedirects: 0, headers });
      return `${res.status()} ${res.headers()['location'] ?? ''}`.trim();
    };
    const www = { 'x-forwarded-host': `www.${apex.host}`, 'x-forwarded-proto': 'https' };
    expect(await skok('/uslugi/?q=a&industryId=x&industryId=y')).toBe(
      `308 ${baseURL}/uslugi?q=a&industryId=x&industryId=y`,
    );
    expect(await skok('/uslugi/?q=a', www)).toBe(`308 ${SITE_URL}/uslugi?q=a`);
    expect(await skok('/', www)).toBe(`308 ${SITE_URL}/`);
    // Zalogowany na www: najpierw właściwy host, nie /panel na www.
    expect(await skok('/', { ...www, cookie: 'lot_sid=x' })).toBe(`308 ${SITE_URL}/`);
    // Zdwojony ukośnik zwija sam Next, zanim żądanie dojdzie do middleware — byle nie wyszło z tego `//obcy.host`.
    expect(await skok(`${baseURL}//obcy.host/`)).toBe('308 /obcy.host/');
    expect(await skok('/')).toBe('200');
    expect(await skok('/uslugi')).toBe('200');
    // Handshake Socket.IO: ukośnik zostaje i odpowiada API, nie przekierowanie.
    expect(await skok('/api/socket.io/?EIO=4&transport=polling')).toBe('200');
  });
});

test.describe('grupy: do indeksu dopiero z treścią', () => {
  test('kryterium: awaria API i przypięty wpis to nie pustka', () => {
    const pusta = { rows: [], pierwsza: { pinned: null }, blad: false };
    expect(bezWpisow(pusta)).toBe(true);
    expect(bezPytan(pusta)).toBe(true);
    expect(bezWpisow({ ...pusta, blad: true })).toBe(false);
    expect(bezPytan({ ...pusta, blad: true })).toBe(false);
    expect(bezWpisow({ ...pusta, pierwsza: { pinned: { id: 'x' } } })).toBe(false);
    expect(bezWpisow({ ...pusta, rows: [{}] })).toBe(false);
  });

  test('pusta: noindex i poza sitemapą; po wpisie i pytaniu wraca, po usunięciu wpisu znika', async ({
    page,
  }) => {
    const stamp = Date.now();
    await page.goto('/rejestracja');
    await page.getByLabel('Imię i nazwisko (lub nazwa)').fill('Indeks E2E');
    await page.getByLabel('E-mail', { exact: true }).fill(`indeks-${stamp}@e2e.local`);
    await page.getByLabel(/^Hasło/).fill('super-tajne-haslo-1');
    await page.getByRole('button', { name: 'Utwórz konto' }).click();
    await page.waitForURL('**/start', { timeout: 30_000 });

    const api = page.request;
    const { groups } = (await (await api.get('/api/v1/groups?limit=50')).json()) as {
      groups: Array<{ id: string; postsCount: number }>;
    };
    // Grupa bez wpisów i bez pytań — inne testy mogły już coś dodać.
    let id = '';
    for (const g of groups.filter((x) => x.postsCount === 0)) {
      const t = await (await api.get(`/api/v1/groups/${g.id}/threads?limit=1`)).json();
      if ((t as { threads: unknown[] }).threads.length === 0) id = g.id;
    }
    expect(id).not.toBe('');

    const wpisy = `/grupy/${id}`;
    const pytania = `/grupy/${id}/pytania`;
    const stan = async (p: string) => {
      const { html } = await strona(api, p);
      expect(canonicale(html), p).toEqual([`${SITE_URL}${p}`]);
      return roboty(html);
    };
    expect(await stan(wpisy)).toBe('noindex, follow');
    expect(await stan(pytania)).toBe('noindex, follow');
    const sitemapa = await (await api.get('/sitemap.xml')).text();
    expect(sitemapa).toContain('/uslugi/branza/marketing');
    expect(sitemapa).not.toContain(wpisy);

    const wyslij = async (url: string, data?: unknown) => {
      const res = await api.post(`/api/v1${url}`, data === undefined ? {} : { data });
      expect(res.ok(), `${url} → ${res.status()} ${await res.text()}`).toBe(true);
      return res.json();
    };
    await wyslij(`/groups/${id}/join`);
    const tresc = { title: `Indeks e2e ${stamp}`, body: 'Treść, która wystarcza na wpis.' };
    const utworzony = (await wyslij(`/groups/${id}/posts`, tresc)) as Record<string, unknown>;
    expect(await stan(wpisy)).toBe('');
    expect(await stan(pytania)).toBe('noindex, follow');
    await wyslij(`/groups/${id}/threads`, tresc);
    expect(await stan(pytania)).toBe('');

    // Wpis: adres kanoniczny z danych, także gdy ktoś poda w adresie inną grupę.
    const postId = (utworzony.id ?? (utworzony.post as { id: string }).id) as string;
    for (const g of [id, groups.find((x) => x.id !== id)!.id]) {
      const { html } = await strona(api, `/grupy/${g}/post/${postId}`);
      expect(canonicale(html)).toEqual([`${SITE_URL}/grupy/${id}/post/${postId}`]);
    }
    // `postsCount` z API liczy też usunięte wpisy — kryterium nie może się na nim oprzeć.
    expect((await api.delete(`/api/v1/posts/${postId}`)).ok()).toBe(true);
    expect(await stan(wpisy)).toBe('noindex, follow');

    // Profil firmy: do 28.12 wskazywał stronę główną.
    const firma = (await wyslij('/companies', { name: `Firma indeks ${stamp}` })) as {
      id?: string;
      company?: { id: string };
    };
    const firmaId = firma.id ?? firma.company?.id;
    expect(await stan(`/firmy/${firmaId}`)).toBe('');
  });
});

test('JSON-LD Lidera bez oceny: Person nie jest dozwolonym typem dla fragmentów opinii', () => {
  const dane = leaderProfileJsonLd({
    id: 'x',
    displayName: 'Ola',
    headline: 'Automatyzacje',
    bio: null,
    level: 2,
    industryName: 'IT',
  });
  expect(dane['@type']).toBe('Person');
  expect(JSON.stringify(dane)).not.toMatch(/aggregateRating|"review"/);
});
