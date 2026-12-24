// Wgrywa szkice z docs/szkice/poradniki przez zwykłe API, jako podana osoba. Bez --publikuj zostają szkicami.
// Użycie: PORADNIKI_HASLO=… node audyt/harness/poradniki-wgraj.mjs <baza> <email> [--publikuj] [plik…]
import { readFileSync, readdirSync } from 'node:fs';

const args = process.argv.slice(2);
const publikuj = args.includes('--publikuj');
const [baza, email, ...pliki] = args.filter((a) => a !== '--publikuj');
const haslo = process.env.PORADNIKI_HASLO;
if (!baza || !email || !haslo) throw new Error('Użycie: PORADNIKI_HASLO=… node … <baza> <email>');
const kat = new URL('../../docs/szkice/poradniki/', import.meta.url);
const lista = pliki.length
  ? pliki
  : readdirSync(kat)
      .filter((f) => /^\d/.test(f))
      .sort();

const api = `${baza}/api/v1`;
const log = await fetch(`${api}/auth/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email, password: haslo }),
});
if (!log.ok) throw new Error(`logowanie: ${log.status}`);
const cookie = log.headers
  .getSetCookie()
  .map((c) => c.split(';')[0])
  .join('; ');
const wyslij = async (sciezka, body) => {
  const r = await fetch(api + sciezka, {
    method: 'POST',
    headers: { cookie, ...(body ? { 'content-type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!r.ok) throw new Error(`${sciezka}: ${r.status} ${await r.text()}`);
  return r.json();
};
const { industries } = await (await fetch(`${api}/industries`)).json();
for (const plik of lista) {
  const [glowa, ...czesci] = readFileSync(new URL(plik, kat), 'utf8').split(/^## /m);
  const pole = (n) => new RegExp(`^${n}: (.+)$`, 'm').exec(glowa)?.[1].trim();
  const slug = pole('branza');
  const branza = industries.find((i) => i.slug === slug);
  if (slug && !branza)
    console.warn(`${plik}: brak branży „${slug}” w tej bazie — zapisuję bez branży`);
  const g = await wyslij('/guides', {
    title: /^# (.+)$/m.exec(glowa)[1].trim(),
    summary: pole('wstep'),
    industryId: branza?.id ?? null,
    lessons: czesci.map((c) => {
      const [tytul, ...reszta] = c.split('\n');
      return { title: tytul.trim(), body: reszta.join('\n').trim() };
    }),
  });
  const stan = publikuj ? (await wyslij(`/guides/${g.id}/submit`)).status : g.status;
  console.log(`${plik}: ${stan} /wiedza/${g.slug}`);
}
