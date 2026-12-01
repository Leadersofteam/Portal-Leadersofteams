'use client';

// Stan błędu ekranów P2 (makieta spolecznosc.js `?stan=blad`).
import Link from 'next/link';
import { useEffect } from 'react';

import { przywrocMotyw } from './error-ekranu';
import { Ico } from './ico';
import { Komunikat } from './karty';
import { Rama } from './rama';
import type { MenuKlucz } from './rama';

export function ErrorP2({
  aktywny,
  tytul,
  opis = 'To po naszej stronie. Twoje punkty i wpisy są bezpieczne.',
  wstecz,
  naglowek,
  drugi = true,
  klasa = 'sp-dwie',
  reset,
}: {
  aktywny: MenuKlucz;
  tytul: string;
  opis?: string;
  wstecz?: { href: string; tekst: string };
  naglowek?: string;
  /** Link „Wróć do strumienia” obok ponowienia. */
  drugi?: boolean;
  klasa?: string;
  reset: () => void;
}) {
  useEffect(przywrocMotyw, []);
  return (
    <Rama aktywny={aktywny} sp={klasa}>
      {naglowek ? (
        <div className="naglowek">
          <div className="sp-h">
            <h1>{naglowek}</h1>
          </div>
        </div>
      ) : null}
      {wstecz ? (
        <Link className="rn-wstecz" href={wstecz.href}>
          <Ico n="arrow-left" />
          {wstecz.tekst}
        </Link>
      ) : null}
      <Komunikat ikona="cloud-slash" tytul={tytul} opis={opis}>
        <button className="vbtn glowny" type="button" onClick={reset}>
          <Ico n="arrow-clockwise" />
          Spróbuj ponownie
        </button>
        {drugi ? (
          <Link className="vbtn obrys" href="/feed">
            Wróć do strumienia
          </Link>
        ) : null}
      </Komunikat>
    </Rama>
  );
}
