import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { ImageResponse } from 'next/og';

import {
  KOLORY_ZNACZKA,
  SLUPKI,
  ZNACZEK_CACHE,
  ZNACZEK_ADRES,
  ZNACZEK_ROZMIAR,
  tekstyZnaczka,
  type MotywZnaczka,
  type Znaczek,
} from './znaczek';

/**
 * Wspólny szablon obrazów OG — „credential card" Leaders of Teams.
 * Jedno tło, jeden układ: eyebrow z marką (drabinka z bursztynowym szczeblem),
 * tytuł, podtytuł i rząd plakietek. Używany przez root OG i wszystkie
 * opengraph-image.tsx encji (lider/zlecenie/grupa/wątek). Renderuje next/og — 0 zł.
 */
export const OG_SIZE = { width: 1200, height: 630 };

// Fonty z dysku, nie z sieci (ADR-009). Bez nich next/og przy KAŻDEJ polskiej literze pobiera krój z fonts.googleapis.com,
// a przy emoji obrazek z CDN — zmierzone 24.12: trzy żądania na jeden obraz. To były jedyne wywołania wychodzące Portalu
// poza pocztą. Pliki: @fontsource (OFL, licencje obok), `public/` jest kopiowane do obrazu kontenera.
const FONTY = [
  ['Bricolage', 'bricolage-grotesque-latin-700-normal', 700],
  ['Bricolage ext', 'bricolage-grotesque-latin-ext-700-normal', 700],
  ...([500, 700] as const).flatMap((w) => [
    ['Inter', `inter-latin-${w}-normal`, w] as const,
    ['Inter ext', `inter-latin-ext-${w}-normal`, w] as const,
    ['Inter cyr', `inter-cyrillic-${w}-normal`, w] as const,
  ]),
] as const;
const TEKST = 'Inter, "Inter ext", "Inter cyr"';
const NAGLOWEK = `Bricolage, "Bricolage ext", ${TEKST}`;

let fonty: Promise<Array<{ name: string; data: Buffer; weight: 500 | 700; style: 'normal' }>>;
function wczytajFonty() {
  fonty ??= Promise.all(
    FONTY.map(async ([name, plik, weight]) => ({
      name,
      data: await readFile(join(process.cwd(), 'public/fonty', `${plik}.woff`)),
      weight,
      style: 'normal' as const,
    })),
  );
  return fonty;
}

/** Zostawia tylko znaki, które mamy w fontach. Każdy inny (emoji, gwiazdka) next/og próbowałby pobrać z sieci. */
export function czystyTekst(t: string): string {
  return t
    .replace(/[^\u0020-\u007e\u00a0-\u024f\u0400-\u045f\u0490\u0491\u2010-\u2026\u20ac]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const LEVEL_COLORS: Record<number, string> = {
  1: '#94a3b8',
  2: '#60a5fa',
  3: '#818cf8',
  4: '#a78bfa',
  5: '#c084fc',
  6: '#f472b6',
  7: '#fbbf24',
};

export function levelColor(level: number): string {
  return LEVEL_COLORS[Math.min(Math.max(level, 1), 7)] ?? '#94a3b8';
}

export interface OgChip {
  label: string;
  color?: string;
}

export async function credentialCard({
  kicker,
  title,
  subtitle,
  chips = [],
}: {
  kicker: string;
  title: string;
  subtitle?: string;
  chips?: OgChip[];
}) {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '72px',
        background: 'linear-gradient(135deg, #0a0b12 0%, #1e1b4b 55%, #4f46e5 130%)',
        color: '#ffffff',
        fontFamily: TEKST,
        fontWeight: 500,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
        {/* Znak marki — te same liczby co components/ui/logo.tsx (siatka 32). */}
        <svg width="44" height="44" viewBox="0 0 32 32">
          <defs>
            <linearGradient
              id="og-mark"
              x1="0"
              y1="32"
              x2="32"
              y2="0"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#5b21b6" />
              <stop offset="1" stopColor="#7c3aed" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" rx="7" fill="url(#og-mark)" />
          <path d="M9.2 26.5 11.4 5.5h1.9l-1.9 21z" fill="#fff" />
          <path d="M22.8 26.5 20.6 5.5h-1.9l1.9 21z" fill="#fff" />
          <rect x="9.78" y="19.7" width="12.45" height="2.6" fill="#fff" />
          <rect x="10.4" y="13.7" width="11.19" height="2.6" fill="#fff" />
          <rect x="9.43" y="7.7" width="13.13" height="2.6" fill="#fbbf24" />
        </svg>
        <div style={{ display: 'flex', fontSize: 30, opacity: 0.9, letterSpacing: 1 }}>
          {czystyTekst(kicker)}
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div
          style={{
            display: 'flex',
            fontSize: title.length > 60 ? 52 : 66,
            fontFamily: NAGLOWEK,
            fontWeight: 700,
            lineHeight: 1.05,
          }}
        >
          {czystyTekst(title)}
        </div>
        {subtitle ? (
          <div style={{ display: 'flex', fontSize: 32, opacity: 0.85, marginTop: 16 }}>
            {czystyTekst(subtitle)}
          </div>
        ) : null}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
        {chips.map((chip, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              background: chip.color ? `${chip.color}2e` : 'rgba(255,255,255,0.14)',
              border: chip.color ? `2px solid ${chip.color}` : '2px solid rgba(255,255,255,0.25)',
              color: chip.color ?? '#ffffff',
              borderRadius: 16,
              padding: '14px 26px',
              fontSize: 30,
              fontWeight: 700,
            }}
          >
            {czystyTekst(chip.label)}
          </div>
        ))}
      </div>
    </div>,
    { ...OG_SIZE, fonts: await wczytajFonty() },
  );
}

/** Znaczek Lidera jako PNG (stopka maila: Gmail i Outlook nie pokazują SVG). Dwukrotny rozmiar — ostry na telefonie. */
export async function znaczekPng(z: Znaczek, motyw: MotywZnaczka) {
  const k = KOLORY_ZNACZKA[motyw];
  const { nazwa, szczebel, dowod } = tekstyZnaczka(z);
  const s = 2;
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        gap: 14 * s,
        padding: `0 ${16 * s}px`,
        background: k.tlo,
        border: `${s}px solid ${k.linia}`,
        borderRadius: 12 * s,
        fontFamily: TEKST,
        fontWeight: 500,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2 * s, height: 40 * s }}>
        {SLUPKI.map((h, i) => (
          <div
            key={i}
            style={{
              width: 5 * s,
              height: h * s,
              borderRadius: 2 * s,
              background: i < z.level ? k.poziomy[z.level - 1] : k.pusty,
            }}
          />
        ))}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 * s }}>
        <div style={{ fontSize: 15 * s, fontWeight: 700, color: k.tekst }}>
          {czystyTekst(nazwa)}
        </div>
        <div
          style={{ fontSize: 12 * s, fontWeight: 700, color: k.poziomy[z.level - 1] ?? k.cichy }}
        >
          {szczebel}
        </div>
        <div style={{ fontSize: 12 * s, color: k.cichy }}>{dowod}</div>
        <div style={{ fontSize: 11 * s, color: k.cichy }}>{ZNACZEK_ADRES}</div>
      </div>
    </div>,
    {
      width: ZNACZEK_ROZMIAR.width * s,
      height: ZNACZEK_ROZMIAR.height * s,
      fonts: await wczytajFonty(),
      headers: { 'cache-control': ZNACZEK_CACHE, 'cross-origin-resource-policy': 'cross-origin' },
    },
  );
}
