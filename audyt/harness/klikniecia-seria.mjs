// Seria kliknięć w „Pokaż więcej”: ile przeszło, ile zginęło i co wtedy robiła sieć (24.12.2026).
//   node audyt/harness/klikniecia-seria.mjs <baza> <ścieżka> [ile=30] [równolegle=3] [budżet_s=50] [bez-straznika]
// `bez-straznika` wyłącza ratunkową nawigację (components/straznik-nawigacji.tsx), żeby zobaczyć, co robi sam router Next.
// Tylko czyta (GET). Wolne = adres zmienił się po ponad 4 s; zgubione = nie zmienił się przez 19 s.
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
const wymagaj = createRequire(new URL('../../apps/web/package.json', import.meta.url));
const { chromium } = wymagaj('@playwright/test');

const [baza, sciezka = '/feed', ile = '30', rownolegle = '3', budzet = '50', straznik] =
  process.argv.slice(2);
if (!baza) throw new Error('podaj bazę, np. http://127.0.0.1:3000');
// Binarka z cache: wersja paczki bywa nowsza niż pobrana przeglądarka (jak w playwright.config.ts).
const cache = `${homedir()}/.cache/ms-playwright`;
const katalog = readdirSync(cache)
  .filter((d) => d.startsWith('chromium_headless_shell-'))
  .sort()
  .at(-1);
const przegladarka = await chromium.launch({
  executablePath: `${cache}/${katalog}/chrome-headless-shell-linux64/chrome-headless-shell`,
  args: ['--no-sandbox'],
});
const wyniki = [];
let nastepny = 0;
const koniec = Date.now() + Number(budzet) * 1000;
// Jeden kontekst na całą serię: JS i CSS z cache, więc próba kosztuje tylko HTML i kliknięcie. Obrazy i analityka odcięte.
const ctx = await przegladarka.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.route(/\.(png|jpe?g|webp|avif|woff2?)(\?|$)|\/_next\/image/, (r) => r.abort());
if (straznik === 'bez-straznika')
  await ctx.addInitScript(() => {
    // Strażnik szturcha Reacta po odpowiedzi routera (PerformanceObserver) i ma jedyny zegar 100 ms na stronie.
    const zegar = window.setInterval;
    window.setInterval = (fn, ms, ...a) => (ms === 100 ? 0 : zegar(fn, ms, ...a));
    delete window.PerformanceObserver;
  });
const zapisz = (w) => {
  wyniki.push(w);
  console.log(JSON.stringify(w));
};

async function proba(nr) {
  const s = await ctx.newPage();
  s.setDefaultTimeout(8000);
  const start = Date.now();
  const siec = [];
  let ratunek = false;
  s.on('request', (r) => {
    // Pełne wczytanie dokumentu z `pokaz=` = zadziałał strażnik nawigacji (components/straznik-nawigacji.tsx).
    if (r.resourceType() === 'document' && r.url().includes('pokaz=')) ratunek = true;
    if (r.url().includes('_rsc=') && r.url().includes('pokaz='))
      siec.push(`${Date.now() - start}${r.headers()['next-router-prefetch'] ? 'P' : 'N'}`);
  });
  s.on('response', (r) => {
    if (r.url().includes('_rsc=') && r.url().includes('pokaz='))
      siec.push(`${Date.now() - start}<${r.status()}`);
  });
  // Koniec treści, nie tylko nagłówki: odpowiedź 200 ze strumieniem, który się nie domknął, wygląda jak zgubione kliknięcie.
  s.on('requestfinished', (r) => {
    if (r.url().includes('_rsc=') && r.url().includes('pokaz='))
      siec.push(`${Date.now() - start}#koniec`);
  });
  s.on('requestfailed', (r) => {
    if (r.url().includes('_rsc=') && r.url().includes('pokaz='))
      siec.push(`${Date.now() - start}!${r.failure()?.errorText}`);
  });
  s.on('pageerror', (e) => siec.push(`${Date.now() - start}JS:${e.message.slice(0, 60)}`));
  try {
    await s.goto(baza + sciezka, { waitUntil: 'domcontentloaded' });
    const link = s.getByRole('link', { name: /Pokaż więcej/ }).first();
    // Strona dochodzi strumieniem (loading.tsx) — czekamy na przycisk, zamiast liczyć go od razu.
    if (
      !(await link.waitFor({ timeout: 8000 }).then(
        () => true,
        () => false,
      ))
    )
      return zapisz({ nr, wynik: 'BRAK PRZYCISKU' });
    await link.scrollIntoViewIfNeeded();
    // Różne opóźnienia: przed hydratacją, w trakcie prefetchu i po nim.
    const zwloka = [0, 300, 1500][nr % 3];
    await s.waitForTimeout(zwloka);
    const klik = Date.now() - start;
    await link.click();
    const ok = await s.waitForURL(/pokaz=/, { timeout: 4000 }).then(
      () => true,
      () => false,
    );
    const po = Date.now() - start - klik;
    // Zgubione czy tylko wolne? Po 4 s czekamy jeszcze 15 s i mówimy, czy adres jednak się zmienił.
    const pozniej =
      ok ||
      (await s.waitForURL(/pokaz=/, { timeout: 15_000 }).then(
        () => true,
        () => false,
      ));
    zapisz({
      nr,
      zwloka,
      klik,
      wynik: ok ? 'ok' : ratunek ? 'URATOWANE' : pozniej ? 'WOLNE' : 'ZGUBIONE',
      po,
      razem: Date.now() - start - klik,
      siec: siec.join(' '),
    });
  } catch (e) {
    zapisz({ nr, wynik: 'BŁĄD', siec: String(e.message).split('\n')[0] });
  } finally {
    await s.close();
  }
}

await Promise.all(
  Array.from({ length: Number(rownolegle) }, async () => {
    while (nastepny < Number(ile) && Date.now() < koniec) await proba(nastepny++);
  }),
);
await przegladarka.close();
const n = (x) => wyniki.filter((w) => w.wynik === x).length;
console.log(
  `WYNIK ${sciezka} (${wyniki.length} prób): ok ${n('ok')} · wolne ${n('WOLNE')} · uratowane ${n('URATOWANE')} · zgubione ${n('ZGUBIONE')} · błędy ${n('BŁĄD')} · bez przycisku ${n('BRAK PRZYCISKU')}`,
);
