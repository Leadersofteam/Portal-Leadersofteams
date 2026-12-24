'use client';

import { useLayoutEffect } from 'react';

import { odtworzMotyw } from '@/lib/theme';

// Jasny motyw ustawia skrypt w <body> przed pierwszym obrazem. Gdy ożywianie strony się nie uda (React #418), React rysuje
// cały <html> od nowa i kasuje ten atrybut: strona robiła się nagle ciemna. Zdarza się to rzadko, na wolnym łączu i na stronach
// bez loading.tsx (zmierzone 24.12: zalogowany 1 z 12, pod obciążeniem 5 z 74; opis w MINY).
// useLayoutEffect, bo działa przed odmalowaniem — bez mignięcia. Przy zwykłym wejściu nic nie zmienia.
export function OdtworzMotyw() {
  useLayoutEffect(odtworzMotyw, []);
  return null;
}
