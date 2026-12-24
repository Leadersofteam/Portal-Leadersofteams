import { expect, test } from '@playwright/test';

import { jsonLdTekst } from '../lib/jsonld';
import { bloki, minutyCzytania } from '../lib/poradniki';
import { kodyZnaczka, tekstyZnaczka, znaczekSvg, type Znaczek } from '../lib/znaczek';

// 24.12: Lider na zewnątrz. Znaczek i poradnik mają pokazywać tylko to, co przyznały firmy, i nie dawać punktów.

const stamp = Date.now();
const HASLO = 'super-tajne-haslo-1';
const Z: Znaczek = {
  handle: 'jan-x',
  nazwa: 'Jan X',
  level: 3,
  srednia: 4.75,
  oceny: 4,
  zlecenia: 5,
};

test.describe('czyste funkcje', () => {
  test('tekst poradnika: akapity i listy, bez interpretowania HTML', () => {
    expect(bloki('Raz\ndwa\n\n- a\n- b\n\n1. x\n2) y')).toEqual([
      { typ: 'akapit', tekst: 'Raz\ndwa' },
      { typ: 'lista', numery: false, punkty: ['a', 'b'] },
      { typ: 'lista', numery: true, punkty: ['x', 'y'] },
    ]);
    // Lista zaraz pod zdaniem, bez pustej linii — tak piszą ludzie.
    expect(bloki('Zbierz:\n- rok\nI tyle.')).toEqual([
      { typ: 'akapit', tekst: 'Zbierz:' },
      { typ: 'lista', numery: false, punkty: ['rok'] },
      { typ: 'akapit', tekst: 'I tyle.' },
    ]);
    // Rok na początku zdania to nie numer punktu.
    expect(bloki('2024. rok był dobry')).toEqual([{ typ: 'akapit', tekst: '2024. rok był dobry' }]);
    expect(bloki('<b>x</b>')).toEqual([{ typ: 'akapit', tekst: '<b>x</b>' }]);
    expect(minutyCzytania([{ body: 'słowo '.repeat(401) }])).toBe(3);
  });

  test('dane dla Google: tytuł z </script> nie zamyka znacznika', () => {
    const headline = 'Rury </script><script>alert(1)</script> <!-- x';
    const tekst = jsonLdTekst({ headline });
    expect(tekst).not.toContain('<');
    expect(JSON.parse(tekst)).toEqual({ headline });
  });

  test('znaczek: bez ocen nie ma liczb, nazwa nie wychodzi poza tekst SVG', () => {
    expect(tekstyZnaczka(Z).dowod).toContain('4,8');
    const nowy = tekstyZnaczka({ ...Z, level: 0, srednia: null, oceny: 0, zlecenia: 0 });
    expect(`${nowy.szczebel} ${nowy.dowod}`).not.toMatch(/\d/);
    const svg = znaczekSvg({ ...Z, nazwa: '"><script>alert(1)</script>\u0007' }, 'jasny');
    expect(svg).not.toContain('<script');
    expect(svg).not.toContain('\u0007');
    const kody = kodyZnaczka({ ...Z, nazwa: 'A"onerror="x' }, 'jasny');
    expect(kody.strona).not.toContain('"onerror="');
    // Google traktuje linki ze znaczków jak kupowanie pozycji, jeśli nie mają nofollow.
    expect(kody.strona).toContain('nofollow');
    expect(kody.strona).toContain('utm_source=znaczek');
  });
});

test('Lider: znaczek → szkic poradnika → wysłany do sprawdzenia, niewidoczny publicznie', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const ctx = await browser.newContext();
  const lider = await ctx.newPage();
  await lider.goto('/rejestracja');
  await lider.getByLabel('Imię i nazwisko (lub nazwa)').fill('Wanda Wiedząca');
  await lider.getByLabel('E-mail', { exact: true }).fill(`wiedza-${stamp}@e2e.local`);
  await lider.getByLabel(/^Hasło/).fill(HASLO);
  await lider.getByRole('button', { name: 'Utwórz konto' }).click();
  await lider.waitForURL('**/start', { timeout: 30_000 });

  // Bez profilu Lidera ekrany mówią, od czego zacząć, zamiast pokazywać pusty formularz.
  await lider.goto('/panel/wizytowka');
  await expect(lider.getByText('Najpierw utwórz profil Lidera')).toBeVisible();

  const api = lider.request;
  const { industries } = (await (await api.get('/api/v1/industries')).json()) as {
    industries: Array<{ id: string }>;
  };
  const profil = await api.post('/api/v1/me/leader-profile', {
    data: { industryId: industries[0]!.id, headline: 'Prowadzę ekipę od dziesięciu lat' },
  });
  expect(profil.ok(), await profil.text()).toBe(true);
  const { handle } = (await (await api.get('/api/v1/me/social')).json()) as { handle: string };

  // Znaczek: prawdziwy obraz, w obu motywach i jako PNG do maila; nieistniejący uchwyt to 404, nie pusty obraz.
  for (const p of ['znaczek.svg', 'znaczek.svg?motyw=ciemny', 'znaczek.png']) {
    const r = await api.get(`/profil/${handle}/${p}`);
    expect(r.status(), p).toBe(200);
    expect(r.headers()['content-type'], p).toContain(p.includes('png') ? 'image/png' : 'image/svg');
  }
  expect((await api.get(`/profil/nie-ma-takiego-${stamp}/znaczek.svg`)).status()).toBe(404);
  await lider.goto('/panel/wizytowka');
  await expect(lider.getByTestId('kod-strona')).toContainText(`/profil/${handle}`);
  await lider.getByText('Ciemne', { exact: true }).click();
  await expect(lider.getByTestId('kod-strona')).toContainText('motyw=ciemny');

  // Poradnik: publikacja za krótkiego tekstu zatrzymana w formularzu, zapis szkicu zmienia adres bez przeładowania.
  await lider.goto('/panel/wiedza/nowy');
  const tytul = `Jak sprawdzić instalację ${stamp}`;
  await lider.getByLabel('Tytuł', { exact: false }).first().fill(tytul);
  await lider.getByLabel(/Tytuł części/).fill('Od czego zacząć');
  await lider.getByRole('button', { name: 'Wyślij do sprawdzenia' }).click();
  await expect(lider.getByText(/znakach, komu i w czym pomoże/)).toBeVisible();
  await lider.getByRole('button', { name: 'Zapisz szkic' }).click();
  await expect(lider).toHaveURL(/\/panel\/wiedza\/c[a-z0-9]{20,}$/);
  // Bez czekania na „Zapisano”: tekst dopisany tuż po zapisie nie może zniknąć, gdy strona zmienia adres (24.12 znikał).
  await lider
    .getByLabel(/^Wstęp/)
    .fill('Dla właściciela lokalu, który nie wie, czy instalacja jest szczelna.');
  await expect(lider.getByLabel(/^Wstęp/)).toHaveValue(/Dla właściciela lokalu/);
  // Niezapisany tekst przeżywa też zamknięcie karty: kopia powstaje po 0,8 s ciszy.
  await lider.waitForTimeout(1_500);
  await lider.reload();
  await lider.getByRole('button', { name: 'Przywróć' }).click();
  await expect(lider.getByLabel(/^Wstęp/)).toHaveValue(/Dla właściciela lokalu/);
  await lider.getByLabel(/^Treść/).fill('Zakręć zawór główny i zapisz stan licznika. '.repeat(6));
  await lider.getByRole('button', { name: 'Wyślij do sprawdzenia' }).click();
  await lider.waitForURL(/wynik=wyslany/);
  await expect(lider.getByText('Czeka na sprawdzenie przez moderatora')).toBeVisible();

  // Czekający poradnik nie jest publiczny pod żadnym adresem.
  const moje = (await (await api.get('/api/v1/me/guides')).json()) as {
    guides: Array<{ slug: string }>;
  };
  const gosc = await (await browser.newContext()).newPage();
  expect((await gosc.goto(`/wiedza/${moje.guides[0]!.slug}`))?.status()).toBe(404);
  await gosc.goto('/wiedza');
  await expect(gosc.getByRole('heading', { level: 1 })).toContainText('Poradniki');
  await expect(gosc.getByText(tytul)).toHaveCount(0);

  // Napisanie poradnika i znaczek: zero punktów (ADR-004).
  const drabinka = (await (await api.get('/api/v1/me/ladder')).json()) as {
    state: { totalPoints: number };
  };
  expect(drabinka.state.totalPoints).toBe(0);
  await ctx.close();
});
