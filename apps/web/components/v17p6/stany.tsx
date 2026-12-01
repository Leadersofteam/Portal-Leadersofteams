'use client';

// 404 i błąd w V17 P6 — jeden wygląd dla wszystkich (od 01.12). Pliki not-found/error nie przechodzą przez rewrite,
// a wcześniejszy wybór w przeglądarce przez chwilę pokazywał stary ekran, więc go nie ma (także przy `?wyglad=off`).
import Link from 'next/link';
import { useEffect } from 'react';

import { przywrocMotyw } from '@/components/v17/error-ekranu';
import { Ico } from '@/components/v17/ico';

import { DrabinaArt, StanIkona } from './czesci';
import { RamaPubliczna } from './rama';

export function Stan404() {
  useEffect(przywrocMotyw, []);
  return (
    <RamaPubliczna>
      <div className="pelny-stan">
        <DrabinaArt przerywane />
        <h1>404 — ta strona nie istnieje</h1>
        <p>Rekord mógł zostać usunięty albo adres jest niepełny.</p>
        <Link className="vbtn glowny" href="/">
          Wróć na stronę główną
        </Link>
      </div>
    </RamaPubliczna>
  );
}

export function StanBledu({ reset }: { reset: () => void }) {
  useEffect(przywrocMotyw, []);
  return (
    <RamaPubliczna>
      <div className="pelny-stan" role="alert">
        <StanIkona ikona="warning" rodzaj="zle" />
        <h1>Coś poszło nie tak</h1>
        <p>
          Nie udało się wczytać tej strony. Spróbuj ponownie — jeśli problem wraca, wróć za kilka
          minut.
        </p>
        <button className="vbtn glowny" type="button" onClick={reset}>
          <Ico n="arrow-clockwise" />
          Spróbuj ponownie
        </button>
      </div>
    </RamaPubliczna>
  );
}
