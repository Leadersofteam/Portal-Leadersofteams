// P3 „moje” — wspólne klocki panelu. Port z docs/redesign-propozycje/v17/pro/moje.js (w, sek, zakladki).
import Link from 'next/link';
import type { ReactNode } from 'react';

import { Ico } from './ico';
import type { IcoName } from './ico';

const ZAKLADKI_LIDERA: Array<[string, string]> = [
  ['/panel', 'Dziś'],
  ['/panel/profil', 'Profil'],
  ['/panel/uslugi', 'Usługi'],
  ['/panel/oferty', 'Oferty'],
  // Poradniki (24.12) — obok usług i ofert, bo to też rzecz, którą Lider pokazuje na zewnątrz.
  ['/panel/wiedza', 'Poradniki'],
  ['/panel/zapisane', 'Zapisane'],
  ['/panel/punkty', 'Punkty'],
  ['/panel/konto', 'Konto i dane'],
];
const ZAKLADKI_FIRMY: Array<[string, string]> = [
  ['/panel', 'Dziś'],
  ['/panel/zlecenia', 'Zlecenia firmy'],
  ['/panel/zapisane', 'Zapisane'],
  ['/panel/konto', 'Konto i dane'],
];

export function ZakladkiPanelu({ akt, firma = false }: { akt: string; firma?: boolean }) {
  return (
    <nav className="zakladki mj-zak" data-przesuw aria-label="Panel">
      {(firma ? ZAKLADKI_FIRMY : ZAKLADKI_LIDERA).map(([href, t]) => (
        <Link key={href} href={href} aria-current={href === akt ? 'page' : undefined}>
          {t}
        </Link>
      ))}
    </nav>
  );
}

export interface Dzialanie {
  ikona: IcoName;
  tytul: string;
  opis: ReactNode;
  czas?: string;
  cta: string;
  href: string;
  nowe?: boolean;
  pilne?: boolean;
  glowny?: boolean;
  /** Działanie obok głównego (np. „Wycofaj”), gdy makieta go nie ma, a stary ekran tak — bez niego funkcja by zniknęła. */
  dodatek?: ReactNode;
}

export function Wiersz({
  ikona,
  tytul,
  opis,
  czas,
  cta,
  href,
  nowe,
  pilne,
  glowny,
  dodatek,
}: Dzialanie) {
  return (
    <li className={`mj-w${pilne ? ' pilne' : ''}`}>
      <span className="mj-ik">
        <Ico n={ikona} />
      </span>
      <div className="mj-t">
        <b>
          {nowe ? <span className="mj-nowe">nowe</span> : null}
          {tytul}
        </b>
        <small>{opis}</small>
      </div>
      <div className="mj-p">
        {czas ? <time>{czas}</time> : null}
        {dodatek}
        <Link className={`vbtn ${glowny ? 'glowny' : 'obrys'}`} href={href}>
          {cta}
        </Link>
      </div>
    </li>
  );
}

export function Sekcja({
  id,
  tytul,
  prawy,
  pusta,
  children,
}: {
  id: string;
  tytul: string;
  prawy?: ReactNode;
  /** Zdanie zamiast listy, gdy nie ma wierszy. */
  pusta?: string;
  children?: ReactNode;
}) {
  return (
    <section aria-labelledby={id}>
      <h2 className="mj-h" id={id}>
        {tytul}
        {prawy}
      </h2>
      {pusta ? <p className="mj-pusta">{pusta}</p> : <ul className="mj-lista">{children}</ul>}
    </section>
  );
}

export const SzkieletPanelu = () => (
  <div aria-busy="true" aria-label="Wczytywanie">
    {[0, 1, 2, 3].map((i) => (
      <div className="mj-w" aria-hidden="true" key={i}>
        <span className="sz kolo" style={{ width: 40, height: 40 }} />
        <div style={{ display: 'grid', gap: 8 }}>
          <span className="sz" style={{ width: '62%', height: 14 }} />
          <span className="sz m" style={{ width: '84%', height: 11 }} />
        </div>
      </div>
    ))}
  </div>
);
