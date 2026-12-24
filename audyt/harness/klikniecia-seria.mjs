// Seria kliknięć w „Pokaż więcej”: ile przeszło, ile zginęło i co wtedy robiła sieć (24.12.2026).
//   node audyt/harness/klikniecia-seria.mjs <baza> <ścieżka> [ile=30] [równolegle=3] [budżet_s=50]
// Tylko czyta (GET). Zgubione = adres nie zmienił się w 4 s od kliknięcia.
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
const wymagaj = createRequire(new URL('../../apps/web/package.json', import.meta.url));
const { chromium } = wymagaj('@playwright/test');

const [baza, sciezka = '/feed', ile = '30', rownolegle = '3', budzet = '50'] =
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
const zapisz = (w) => {
  wyniki.push(w);
  console.log(JSON.stringify(w));
};

async function proba(nr) {
  const s = await ctx.newPage();
  s.setDefaultTimeout(8000);
  const start = Date.now();
  const siec = [];
  s.on('request', (r) => {
    if (r.url().includes('_rsc=') && r.url().includes('pokaz='))
      siec.push(`${Date.now() - start}${r.headers()['next-router-prefetch'] ? 'P' : 'N'}`);
  });
  s.on('response', (r) => {
    if (r.url().includes('_rsc=') && r.url().includes('pokaz='))
      siec.push(`${Date.now() - start}<${r.status()}`);
  });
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
    zapisz({
      nr,
      zwloka,
      klik,
      wynik: ok ? 'ok' : 'ZGUBIONE',
      po: Date.now() - start - klik,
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
  `WYNIK ${sciezka} (${wyniki.length} prób): ok ${n('ok')} · zgubione ${n('ZGUBIONE')} · błędy ${n('BŁĄD')} · bez przycisku ${n('BRAK PRZYCISKU')}`,
);
