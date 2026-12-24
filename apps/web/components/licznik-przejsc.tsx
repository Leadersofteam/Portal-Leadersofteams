'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

// Odsłony po przejściu wewnątrz portalu. Pełne wejście liczy middleware, ale przejścia routera nie odróżni tam od linku
// podczytanego w tle (patrz `lib/odslona.ts`), więc liczy je przeglądarka: raz na zmianę adresu, bez ciasteczka i identyfikatora.
export function LicznikPrzejsc() {
  const sciezka = usePathname();
  const poprzednia = useRef(sciezka);
  useEffect(() => {
    if (poprzednia.current === sciezka) return;
    poprzednia.current = sciezka;
    // Nasze skrypty zrzutów i testy na żywo to nie odwiedziny.
    if (navigator.webdriver) return;
    fetch('/api/v1/analytics/hit', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ path: sciezka }),
      keepalive: true,
    }).catch(() => {
      /* statystyka nie jest funkcją portalu — jak w middleware */
    });
  }, [sciezka]);
  return null;
}
