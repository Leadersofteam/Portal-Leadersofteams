import { expect, test } from '@playwright/test';

import { czyOdslona } from '../lib/odslona';
import { decydujWyglad } from '../lib/v17-routing';

// Decyzja flagi wyglądu V17 (middleware). Web nie ma vitesta, a to czysta funkcja — Playwright
// uruchamia ją bez przeglądarki i bez stacku. Pilnuje obietnicy: zaakceptowane ekrany są jedynym widokiem swoich
// tras (także z „off” — stare usunięto), trasy bez wersji V17 nie są przepisywane.

test.describe('flaga wyglądu V17', () => {
  test('P0: /feed bez flagi → v17', () => {
    expect(decydujWyglad('/feed', null, undefined).rewrite).toBe(true);
    expect(decydujWyglad('/drabinka', null, undefined).rewrite).toBe(true);
    expect(decydujWyglad('/profil/ola', null, undefined).rewrite).toBe(true);
  });

  test('P0: „off” nie wyłącza — parametr tylko zapisuje ciasteczko', () => {
    expect(decydujWyglad('/feed', 'off', undefined)).toEqual({ rewrite: true, set: 'off' });
    expect(decydujWyglad('/feed', null, 'off').rewrite).toBe(true);
  });

  test('P1: /zlecenia i /uslugi bez flagi → v17', () => {
    for (const p of ['/zlecenia', '/zlecenia/abc123', '/uslugi', '/uslugi/przeglad-klimatyzacji']) {
      expect(decydujWyglad(p, null, undefined).rewrite, p).toBe(true);
    }
  });

  test('P1: „off” nie wyłącza', () => {
    expect(decydujWyglad('/zlecenia', 'off', 'v17')).toEqual({ rewrite: true, set: 'off' });
    expect(decydujWyglad('/uslugi/x', null, 'off').rewrite).toBe(true);
  });

  test('P2: „off” nie wyłącza, końcowy ukośnik obcinany', () => {
    expect(decydujWyglad('/pytania/', null, undefined).cel).toBe('/v17/pytania');
    expect(decydujWyglad('/pytania', 'off', undefined)).toEqual({ rewrite: true, set: 'off' });
    expect(decydujWyglad('/pytania', null, 'off')).toEqual({ rewrite: true });
  });

  test('końcowy ukośnik prowadzi tam, gdzie adres bez niego', () => {
    expect(decydujWyglad('/zlecenia/', null, undefined)).toEqual({
      rewrite: true,
      cel: '/v17/zlecenia',
    });
    expect(decydujWyglad('/zlecenia/abc123/', null, 'off').cel).toBe('/v17/zlecenia/abc123');
    expect(decydujWyglad('/regulamin/', null, undefined).cel).toBe('/v17p6/regulamin');
    expect(decydujWyglad('/', null, undefined).cel).toBe('/v17p6');
    expect(decydujWyglad('/pytania/', null, 'off').cel).toBe('/v17/pytania');
  });

  test('P3 „moje”: dla wszystkich, „off” przywraca stary widok', () => {
    for (const p of [
      '/panel',
      '/panel/konto',
      '/panel/profil',
      '/panel/uslugi',
      '/panel/oferty',
      '/panel/zlecenia',
      '/panel/zapisane',
      '/panel/ulubione',
      '/panel/punkty',
      '/panel/zapros',
      '/powiadomienia',
      '/weryfikacja',
    ]) {
      expect(decydujWyglad(p, null, undefined), p).toEqual({ rewrite: true });
      expect(decydujWyglad(p, null, 'v17'), p).toEqual({ rewrite: true });
      expect(decydujWyglad(p, null, 'off'), p).toEqual({ rewrite: false });
      expect(decydujWyglad(p, 'v17', 'off'), p).toEqual({ rewrite: true, set: 'v17' });
      expect(decydujWyglad(p, 'v17p3', undefined), p).toEqual({ rewrite: true, set: 'v17p3' });
      expect(decydujWyglad(p, null, 'v17p3'), p).toEqual({ rewrite: true });
      expect(decydujWyglad(p, 'off', 'v17p3'), p).toEqual({ rewrite: false, set: 'off' });
    }
    expect(decydujWyglad('/panel/', null, undefined).cel).toBe('/v17/panel');
    for (const p of ['/panel/moderacja', '/panel/analityka', '/panel/uzytkownicy']) {
      expect(decydujWyglad(p, null, undefined).rewrite, p).toBe(false);
    }
  });

  test('ekrany z 24.12 (poradniki, wizytówka): V17 bez żadnej flagi', () => {
    for (const p of [
      '/wiedza',
      '/wiedza/jak-przygotowac-dom-a1b2c3',
      '/panel/wizytowka',
      '/panel/wiedza',
      '/panel/wiedza/nowy',
    ]) {
      for (const cookie of [undefined, 'v17p3', 'off']) {
        expect(decydujWyglad(p, null, cookie).rewrite, `${p} ${cookie}`).toBe(true);
      }
    }
  });

  const OPTIN = [
    '/zlecenia/nowe',
    '/zlecenia/abc/edytuj',
    '/zlecenia/branza/hvac',
    '/uslugi/nowa',
    '/uslugi/branza/hvac',
    '/uslugi/x/edytuj',
    '/oferty/abc',
    '/zapytania/abc',
    '/porownanie/oferteo',
    '/firmy/abc',
    '/firma/nowa',
    '/dla-firm',
  ];

  test('reszta P1: V17 przy każdym ciasteczku i parametrze', () => {
    for (const p of OPTIN) {
      for (const cookie of [undefined, 'v17', 'v17p6', 'off']) {
        expect(decydujWyglad(p, null, cookie).rewrite, `${p} ${cookie}`).toBe(true);
      }
      expect(decydujWyglad(p, 'off', 'v17').rewrite, p).toBe(true);
    }
  });

  test('reszta P1: trasy bez makiety zostają w starym wyglądzie', () => {
    for (const p of ['/zlecenia/branza', '/uslugi/branza', '/porownanie', '/firma', '/oferty']) {
      expect(decydujWyglad(p, 'v17', 'v17').rewrite, p).toBe(false);
    }
  });
});

// Od 25.11 do 26.11 ekrany V17 pod zwykłymi adresami miały „noindex” z v17/layout — żaden test tego nie widział.
test.describe('indeksowanie ekranów V17', () => {
  test('adresy z końcowym ukośnikiem prowadzą na ekran V17 (308 → 200)', async ({ request }) => {
    for (const p of [
      '/feed/',
      '/zlecenia/',
      '/uslugi/',
      '/regulamin/',
      '/logowanie/',
      '/dla-firm/',
    ]) {
      const res = await request.get(p);
      expect(res.status(), p).toBe(200);
      expect(await res.text(), p).toContain('/chunks/app/v17');
    }
  });

  test('publiczne adresy są indeksowalne, /v17/* poza robotami', async ({ request }) => {
    for (const p of ['/feed', '/drabinka', '/zlecenia', '/uslugi']) {
      const res = await request.get(p);
      expect(res.headers()['x-robots-tag'], p).toBeUndefined();
      const html = await res.text();
      expect(html, p).not.toContain('noindex');
      expect(html, p).toMatch(new RegExp(`rel="canonical" href="[^"]*${p}"`));
    }
    expect(await (await request.get('/robots.txt')).text()).toContain('Disallow: /v17/');
  });
});

// P6 + P5 (strona główna, dokumenty, logowanie) — domyślnie ON od 01.12.
const P6 = [
  '/',
  '/start',
  '/regulamin',
  '/prywatnosc',
  '/wypis-digest',
  '/logowanie',
  '/rejestracja',
  '/nie-pamietam-hasla',
  '/reset-hasla',
];

test.describe('strony publiczne P6', () => {
  test('adresy P6 prowadzą na /v17p6 także z „off”', () => {
    expect(decydujWyglad('/', null, undefined)).toEqual({ rewrite: true, cel: '/v17p6' });
    for (const p of P6.slice(1)) {
      for (const cookie of [undefined, 'v17', 'v17p6', 'off']) {
        expect(decydujWyglad(p, null, cookie).cel, `${p} ${cookie}`).toBe(`/v17p6${p}`);
      }
    }
    expect(decydujWyglad('/logowanie', 'off', 'v17p6')).toEqual({
      rewrite: true,
      cel: '/v17p6/logowanie',
      set: 'off',
    });
    expect(decydujWyglad('/liderzy', null, undefined).rewrite).toBe(false);
  });

  test('nowe ekrany bez flagi i z „off”; /pytania z „off” też V17', async ({
    page: bezFlagi,
    browser,
  }) => {
    for (const p of ['/', '/logowanie', '/rejestracja', '/regulamin', '/nie-ma-takiej-strony']) {
      await bezFlagi.goto(p);
      await expect(bezFlagi.locator('.v17p'), p).toBeVisible();
      await expect(bezFlagi.locator('.site-header'), p).toBeHidden();
    }
    // Świeży kontekst: strony ISR mają stale-while-revalidate, więc przeglądarka raz pokazałaby kopię sprzed „off”.
    const page = await (await browser.newContext()).newPage();
    await page.goto('/?wyglad=off');
    await expect(page.locator('.v17p')).toBeVisible();
    // Ciasteczko „off” zostało — usunięte trasy dalej mają V17,
    expect((await page.goto('/feed'))?.status()).toBe(200);
    await expect(page.locator('.v17').first()).toBeVisible();
    // P2 też nie ma już starego widoku: „off” daje V17.
    expect((await page.goto('/pytania?wyglad=off'))?.status()).toBe(200);
    await expect(page.locator('.v17').first()).toBeVisible();
  });

  test('telefon: menu i arkusz „Utwórz” mają styl i dają się zamknąć', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    // Prerender widzi ścieżkę /v17p6/…, przeglądarka publiczną — aktywny slot nie może zginąć.
    await page.goto('/logowanie');
    await expect(
      page
        .getByRole('navigation', { name: 'Nawigacja dolna' })
        .getByRole('link', { name: 'Zaloguj' }),
    ).toHaveAttribute('aria-current', 'page');
    await page.goto('/');
    const menu = page.getByRole('navigation', { name: 'Menu', exact: true });
    await expect(async () => {
      await page.getByRole('button', { name: 'Menu', exact: true }).click();
      await expect(menu).toBeVisible({ timeout: 1000 });
    }).toPass();
    await expect(menu).toHaveCSS('position', 'fixed');
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await page.getByRole('button', { name: 'Utwórz' }).click();
    const arkusz = page.getByRole('dialog', { name: 'Co dziś tworzysz?' });
    await expect(arkusz).toHaveCSS('position', 'fixed');
    await page.keyboard.press('Escape');
    await expect(arkusz).toBeHidden();
  });

  test('strona główna P6: bez noindex, canonical na /', async ({ request }) => {
    const res = await request.get('/');
    const html = await res.text();
    expect(html).toContain('v17p-landing');
    expect(html).not.toContain('noindex');
    expect(html).toMatch(/rel="canonical" href="[^"/]*\/\/[^"/]+\/?"/);
    expect(await (await request.get('/robots.txt')).text()).toContain('Disallow: /v17p6');
  });

  test('3440: strona główna ma własne rozmiary, pozostałe ekrany P6 skalę 1,3', async ({
    page,
  }) => {
    // Ogólny zoom ram V17 (v17-szerokie.css) nie może dołożyć się do rozmiarów strony głównej.
    await page.setViewportSize({ width: 3440, height: 1440 });
    for (const [adres, zoom] of [
      ['/', '1'],
      ['/logowanie', '1.3'],
    ] as const) {
      await page.goto(adres);
      await expect(page.locator('.v17p')).toBeVisible();
      await expect(page.locator('html'), adres).toHaveCSS('zoom', zoom);
    }
  });
});

// P2 „Społeczność” — stały V17 od 01.12; stare widoki usunięte, więc „off” nie wraca do nich.
test.describe('P2 domyślnie włączone', () => {
  const P2 = [
    '/pytania',
    '/watki/abc',
    '/wpisy/abc',
    '/grupy',
    '/grupy/nowa',
    '/grupy/abc',
    '/grupy/abc/pytania',
    '/grupy/abc/post/xyz',
    '/tematy/hvac',
  ];

  test('bez flagi i z dawnymi opt-inami (także v17p2) → V17', () => {
    for (const p of P2) {
      for (const cookie of [undefined, 'v17', 'v17p6', 'v17p2']) {
        expect(decydujWyglad(p, null, cookie), `${p} ${cookie}`).toEqual({ rewrite: true });
      }
    }
  });

  test('„off” (parametr i ciasteczko) dalej daje V17, nie 404, a ukośnik na końcu jest obcinany', () => {
    for (const p of P2) {
      expect(decydujWyglad(p, 'off', 'v17p2'), p).toEqual({ rewrite: true, set: 'off' });
      expect(decydujWyglad(p, null, 'off'), p).toEqual({ rewrite: true });
      expect(decydujWyglad(p, 'v17', 'off'), p).toEqual({ rewrite: true, set: 'v17' });
      expect(decydujWyglad(`${p}/`, null, undefined), p).toEqual({
        rewrite: true,
        cel: `/v17${p}`,
      });
    }
  });

  test('?wyglad=v17p2 dalej zapisuje ciasteczko', () => {
    expect(decydujWyglad('/pytania', 'v17p2', undefined)).toEqual({ rewrite: true, set: 'v17p2' });
  });

  test('trasy poza paczką nie są przepisywane', () => {
    for (const p of ['/grupy/a/b', '/watki', '/wpisy', '/tematy', '/watki/a/opengraph-image']) {
      expect(decydujWyglad(p, null, undefined).rewrite, p).toBe(false);
    }
  });
});

test.describe('licznik odsłon', () => {
  const przegladarka = {
    accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
    'accept-language': 'pl',
    'sec-fetch-mode': 'navigate',
  };

  test('liczy wejście człowieka, a nie robota ani link podczytany w tle', () => {
    expect(czyOdslona(new Headers(przegladarka))).toBe(true);
    // Podczytywanie i przejście routera: Next usuwa `next-router-prefetch` przed middleware, więc rozstrzyga `accept`.
    expect(
      czyOdslona(new Headers({ ...przegladarka, accept: '*/*', 'sec-fetch-mode': 'cors' })),
    ).toBe(false);
    expect(czyOdslona(new Headers({ ...przegladarka, 'sec-purpose': 'prefetch;prerender' }))).toBe(
      false,
    );
    expect(czyOdslona(new Headers({ accept: 'text/html' }))).toBe(false);
  });

  test('przejście wewnątrz portalu to jedna odsłona, samo wejście liczy serwer', async ({
    page,
  }) => {
    // Playwright przedstawia się jako automat, a licznik automaty pomija.
    await page.addInitScript(() =>
      Object.defineProperty(navigator, 'webdriver', { get: () => false }),
    );
    const trafienia: string[] = [];
    page.on('response', (r) => {
      if (r.url().endsWith('/api/v1/analytics/hit'))
        trafienia.push(`${r.status()} ${r.request().postData()}`);
    });
    await page.goto('/zlecenia');
    await page.waitForLoadState('networkidle');
    expect(trafienia).toEqual([]);
    await page.getByRole('navigation').first().getByRole('link', { name: 'Pytania' }).click();
    await page.waitForURL('**/pytania');
    await expect.poll(() => trafienia.length).toBe(1);
    expect(trafienia[0]).toBe('204 {"path":"/pytania"}');
  });
});
