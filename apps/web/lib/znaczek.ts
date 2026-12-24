import { LEVEL_NAMES } from './levels';
import { publicApi } from './server-api';
import { SITE_URL } from './site';
import { plural } from './v17';

// Wizytówka Lidera na zewnątrz (24.12): znaczek na stronę firmową i do stopki maila.
// Pokazuje WYŁĄCZNIE to, co przyznał drugi człowiek: szczebel, średnią i liczbę ocen. Bez ocen — bez liczb, bo „0,0”
// wygląda jak zła opinia. Wstawienie znaczka i wejścia z niego nie dają punktów (ADR-004).

export interface Znaczek {
  handle: string;
  nazwa: string;
  level: number;
  srednia: number | null;
  oceny: number;
  zlecenia: number;
}
export type MotywZnaczka = 'jasny' | 'ciemny';

export const ZNACZEK_ROZMIAR = { width: 300, height: 100 };
/** Ostatnia linia: ktoś, kto widzi znaczek na obcej stronie, musi wiedzieć, czego to szczebel. */
export const ZNACZEK_ADRES = 'leadersofteams.pl';
// Godzina w przeglądarce, doba „nieświeżego” podczas odświeżania: znaczek żyje na cudzych stronach i nie może ich spowalniać.
export const ZNACZEK_CACHE = 'public, max-age=3600, stale-while-revalidate=86400';
/** Wysokości siedmiu słupków — ten sam znak co `Szczebelki` w Portalu. */
export const SLUPKI = [10, 15, 20, 25, 30, 35, 40];

// Obraz na obcej stronie nie widzi naszych zmiennych CSS — wartości są kopią `--level-*` i tła kart z globals.css.
export const KOLORY_ZNACZKA = {
  jasny: {
    tlo: '#ffffff',
    linia: '#dfe3ea',
    tekst: '#12141c',
    cichy: '#565f70',
    pusty: '#dfe3ea',
    poziomy: ['#5d6b80', '#2563eb', '#6c51e7', '#7c3aed', '#9333ea', '#c92069', '#b45309'],
  },
  ciemny: {
    tlo: '#0f111a',
    linia: '#2a2e3d',
    tekst: '#f4f5f9',
    cichy: '#a7aec0',
    pusty: '#2a2e3d',
    poziomy: ['#94a3b8', '#60a5fa', '#a59cfe', '#a78bfa', '#c084fc', '#f472b6', '#fbbf24'],
  },
} as const;

export const ocena = (n: number | null) => (n ?? 0).toFixed(1).replace('.', ',');

export function tekstyZnaczka(z: Znaczek) {
  const nazwa = z.nazwa.length > 24 ? `${z.nazwa.slice(0, 23).trimEnd()}…` : z.nazwa;
  return {
    nazwa,
    szczebel:
      z.level > 0 ? `${LEVEL_NAMES[z.level - 1]} · szczebel ${z.level} z 7` : 'Leaders of Teams',
    dowod:
      z.oceny > 0
        ? `${ocena(z.srednia)} z 5 · ${z.oceny} ${plural(z.oceny, 'ocena', 'oceny', 'ocen')} od firm`
        : 'Zobacz profil w Portalu',
  };
}

/** null = nie ma takiego Lidera albo ukrył profil. `undefined` = API nie odpowiada (nie wolno tego zapamiętać jako „brak”). */
export async function wczytajZnaczek(handle: string): Promise<Znaczek | null | undefined> {
  const p = await publicApi<{
    user: { displayName: string; handle: string | null; level: number };
    leaderProfile: { id: string } | null;
  }>(`/profiles/${encodeURIComponent(handle)}`, 600);
  if (!p) {
    const zyje = await publicApi<{ levels: unknown[] }>('/ladder/levels', 600);
    return zyje ? null : undefined;
  }
  if (!p.leaderProfile) return null;
  const l = await publicApi<{
    profile: {
      level: number;
      averageRating: number | null;
      reviewCount: number;
      completedOrders: number;
    };
  }>(`/leaders/${p.leaderProfile.id}`, 600);
  if (!l) return null;
  return {
    handle,
    nazwa: p.user.displayName,
    level: l.profile.level,
    srednia: l.profile.averageRating,
    oceny: l.profile.reviewCount,
    zlecenia: l.profile.completedOrders,
  };
}

// Nazwa pochodzi od użytkownika: znaki specjalne kodujemy, a sterujące pomijamy (w XML są niedozwolone nawet zakodowane).
const xml = (t: string) =>
  [...t]
    .filter((c) => c >= ' ')
    .join('')
    .replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function znaczekSvg(z: Znaczek, motyw: MotywZnaczka): string {
  const k = KOLORY_ZNACZKA[motyw];
  const { nazwa, szczebel, dowod } = tekstyZnaczka(z);
  const { width: w, height: h } = ZNACZEK_ROZMIAR;
  const kolor = k.poziomy[z.level - 1] ?? k.cichy;
  const slupki = SLUPKI.map(
    (wys, i) =>
      `<rect x="${16 + i * 7}" y="${70 - wys}" width="5" height="${wys}" rx="2" fill="${i < z.level ? kolor : k.pusty}"/>`,
  ).join('');
  // Font systemowy: obraz wstawiony przez <img> nie może pobrać kroju, a osadzony ważyłby 30 razy więcej.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${xml(`${z.nazwa} — ${szczebel}, ${dowod}`)}"><rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="12" fill="${k.tlo}" stroke="${k.linia}"/>${slupki}<g font-family="Inter,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"><text x="78" y="30" font-size="15" font-weight="700" fill="${k.tekst}">${xml(nazwa)}</text><text x="78" y="48" font-size="12" font-weight="700" fill="${kolor}">${xml(szczebel)}</text><text x="78" y="65" font-size="12" font-weight="500" fill="${k.cichy}">${xml(dowod)}</text><text x="78" y="85" font-size="11" font-weight="500" fill="${k.cichy}">${ZNACZEK_ADRES}</text></g></svg>`;
}

const atrybut = (t: string) =>
  t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Trzy gotowe formy. `utm_source` liczy istniejąca statystyka wejść; `nofollow`, żeby Google nie uznał znaczka za kupiony link. */
export function kodyZnaczka({ handle, nazwa, oceny }: Znaczek, motyw: MotywZnaczka) {
  const profil = (skad: string) => `${SITE_URL}/profil/${handle}?utm_source=${skad}`;
  const obraz = (typ: 'svg' | 'png') =>
    `${SITE_URL}/profil/${handle}/znaczek.${typ}${motyw === 'ciemny' ? '?motyw=ciemny' : ''}`;
  const { width, height } = ZNACZEK_ROZMIAR;
  const html = (skad: string, typ: 'svg' | 'png') =>
    `<a href="${profil(skad)}" rel="nofollow"><img src="${obraz(typ)}" width="${width}" height="${height}" alt="${atrybut(nazwa)} — profil Lidera w Leaders of Teams" style="border:0"></a>`;
  return {
    strona: html('znaczek', 'svg'),
    stopka: html('stopka', 'png'),
    stopkaTekst: `${nazwa} — moje realizacje i oceny od firm: ${profil('stopka')}`,
    linkedin:
      oceny > 0
        ? `Moje realizacje i oceny od firm są na profilu w Leaders of Teams. Poziomu nie da się tam kupić — przyznają go firmy po skończonej pracy: ${profil('linkedin')}`
        : `Przyjmuję zlecenia w Leaders of Teams. Zakres i termin ustalamy na piśmie, a ocenę wystawia firma po skończonej pracy: ${profil('linkedin')}`,
  };
}
