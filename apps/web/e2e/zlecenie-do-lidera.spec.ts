import { expect, test, type Page } from '@playwright/test';

// Obietnica z profilu Lidera: „Zaproponuj zlecenie" ma do niego DOTRZEĆ. Do 24.12 nie docierało — formularz tylko
// o nim wspominał, a szkic gościa gubił go po drodze przez rejestrację. Dlatego test idzie najdłuższą drogą:
// gość bez konta → konto i firma → publikacja → zaproszenie u Lidera → oferta → firma ją widzi.

const stamp = Date.now();
const HASLO = 'super-tajne-haslo-1';
const TYTUL = `Wymiana kotła ${stamp}`;

/** Klik odporny na wyścig hydracji; sukcesem jest ślad na stronie, nie samo kliknięcie. */
async function klikaj(page: Page, nazwa: string, slad: () => Promise<void>) {
  await expect(async () => {
    const btn = page.getByRole('button', { name: nazwa, exact: true });
    if (await btn.isVisible().catch(() => false))
      await btn.click({ timeout: 1_500 }).catch(() => {});
    await slad();
  }).toPass({ timeout: 40_000 });
}

test('zlecenie z profilu Lidera: gość → konto → publikacja → zaproszenie → oferta', async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const lider = await (await browser.newContext()).newPage();
  const firma = await (await browser.newContext()).newPage();

  // 1) Lider z widocznym profilem. Rejestracja przez ekran (bramka człowieka), profil przez API — formularz profilu ma swój test.
  await lider.goto('/rejestracja');
  await lider.getByLabel('Imię i nazwisko (lub nazwa)').fill('Zofia Zaproszona');
  await lider.getByLabel('E-mail', { exact: true }).fill(`zapr-lider-${stamp}@e2e.local`);
  await lider.getByLabel(/^Hasło/).fill(HASLO);
  await lider.getByRole('button', { name: 'Utwórz konto' }).click();
  await lider.waitForURL('**/start', { timeout: 30_000 });
  const { industries } = (await (await lider.request.get('/api/v1/industries')).json()) as {
    industries: Array<{ id: string; slug: string }>;
  };
  const industryId = industries.find((i) => i.slug === 'budownictwo-instalacje')!.id;
  const profil = await lider.request.post('/api/v1/me/leader-profile', {
    data: { industryId, headline: 'Instalacje grzewcze z ekipą' },
  });
  expect(profil.ok(), await profil.text()).toBe(true);
  const liderId = (
    (await (await lider.request.get('/api/v1/me/leader-profile')).json()) as {
      profile: { id: string };
    }
  ).profile.id;

  // 2) Gość wchodzi z profilu Lidera: branża podpowiedziana, pytania pod branżę, warunki pracy.
  await firma.goto(`/zlecenia/nowe?lider=${liderId}`);
  await expect(firma.getByTestId('for-leader')).toContainText('Zofia Zaproszona');
  await expect(firma.getByTestId('podpowiedzi')).toContainText('Kto kupuje materiał');
  await firma.getByLabel(/^Tytuł/).fill(TYTUL);
  await firma.getByLabel(/Opis potrzeby/).fill('Kocioł gaśnie co kilka dni, budynek ma 24 pokoje.');
  await firma.getByLabel(/^Budżet od/).fill('25000');
  await firma.getByLabel(/^Budżet do/).fill('38000');
  await firma.getByLabel(/Gdzie odbędzie się praca/).selectOption('ONSITE');
  await firma.getByLabel('Miejscowość').fill('Kielce');
  await firma.getByRole('button', { name: 'Dalej: konto i firma' }).click();

  // 3) Konto i firma jednym formularzem; Lider i warunki wracają razem ze szkicem.
  await firma.waitForURL(/\/rejestracja\?cel=firma/);
  await firma.getByLabel('Imię i nazwisko (lub nazwa)').fill('Hanna Hotelowa');
  await firma.getByLabel('Nazwa firmy', { exact: true }).fill(`Hotel E2E ${stamp}`);
  await firma.getByLabel('E-mail', { exact: true }).fill(`zapr-firma-${stamp}@e2e.local`);
  await firma.getByLabel(/^Hasło/).fill(HASLO);
  await firma.getByRole('button', { name: 'Utwórz konto' }).click();
  await firma.waitForURL('**/zlecenia/nowe', { timeout: 30_000 });
  await expect(firma.getByTestId('draft-restored')).toBeVisible();
  await expect(firma.getByTestId('for-leader')).toContainText('Zofia Zaproszona');

  await klikaj(firma, 'Dalej: budżet i warunki', async () =>
    expect(firma.getByLabel('Miejscowość')).toHaveValue('Kielce', { timeout: 2_000 }),
  );
  await klikaj(firma, 'Zapisz szkic zlecenia', async () =>
    expect(firma).toHaveURL(/\/zlecenia\/(?!nowe$)[a-z0-9]+$/, { timeout: 3_000 }),
  );
  const zaproszenia = firma.getByTestId('zaproszenia');
  await expect(zaproszenia).toContainText('Czeka na publikację');
  await expect(firma.getByText('Na miejscu · Kielce')).toBeVisible();

  // 4) Do publikacji Lider nie wie o niczym: szkicu nie widzi nikt poza firmą.
  const adres = new URL(firma.url()).pathname;
  expect((await lider.goto(adres))!.status()).toBe(404);
  await klikaj(firma, 'Opublikuj zlecenie', async () =>
    expect(zaproszenia).toContainText('Czeka na odpowiedź', { timeout: 2_500 }),
  );

  // 5) Lider: powiadomienie przez outbox i worker, baner na zleceniu, oferta.
  await expect(async () => {
    const r = await lider.request.get('/api/v1/me/notifications');
    expect(await r.text()).toContain('leader_invited');
  }).toPass({ timeout: 30_000 });
  await lider.goto(adres);
  await expect(lider.getByTestId('zaproszenie')).toContainText(`Hotel E2E ${stamp} zaprasza Cię`);
  await lider
    .getByLabel(/Wiadomość do firmy/)
    .fill('Wymienię kocioł w dwa dni, w cenie rozruch i odbiór.');
  await lider.getByLabel(/Proponowany budżet/).fill('31000');
  await lider.getByLabel(/Czas realizacji/).fill('4');
  await klikaj(lider, 'Wyślij ofertę', async () =>
    expect(lider).toHaveURL(/\/oferty\/[a-z0-9]+\?wyslana=1/, { timeout: 4_000 }),
  );

  // 6) Firma widzi, że to zaproszenie skończyło się ofertą.
  await firma.reload();
  await expect(zaproszenia.getByRole('link', { name: 'Zobacz ofertę' })).toBeVisible();
});

test('filtr miejsca: miejscowość wysyła Enter, a nie każda litera', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/zlecenia?tryb=miejsce');
  // Litery wpisane przed hydracją przepadają i Enter wysyła puste pole (28.12: 10 z 12 powtórek czerwonych na bazie).
  await page.waitForLoadState('networkidle');
  const pole = page.locator('.rn-filtr').getByLabel('Miejscowość', { exact: true });
  await pole.pressSequentially('Kielce', { delay: 40 });
  await expect(page).toHaveURL(/\/zlecenia\?tryb=miejsce$/);
  await pole.press('Enter');
  await page.waitForURL(/miasto=Kielce/);
  await expect(page.locator('.rn-aktywne')).toContainText('Kielce');
});
