'use client';

import { useEffect, useReducer } from 'react';

// Zgubione przejścia routera (zastane na produkcji; rozpoznane 24.12, pomiar: audyt/harness/klikniecia-seria.mjs).
// OBJAW: klik w link, odpowiedź 200 w 0,2 s, a adres stoi w miejscu bez końca — na /feed nawet 3 z 4 kliknięć.
// PRZYCZYNA: React wbudowany w Next 15.5 (19.2.0-canary-20250818) czasem gubi sygnał „obietnica gotowa”. Korzeń ma wtedy
// `pendingLanes === suspendedLanes`, `pingedLanes = 0` i nikt już tego przejścia nie wznawia. Wersji Reacta nie podniesiemy
// bez zmiany Next, ale każda zmiana stanu w drzewie zdejmuje zawieszenie i React próbuje jeszcze raz (zmierzone: 48 ms).
// Dlatego po każdej odpowiedzi routera i po każdym kliknięciu linku „szturchamy” Reacta pustą zmianą stanu.
// Przerwy rosną, żeby na wolnym telefonie nie przerywać w kółko długiego renderu.
const SZTURCHNIECIA = [50, 400, 1_500, 4_000];
// Ostatnia deska: gdyby i to nie pomogło, idziemy pod adres zwykłą nawigacją przeglądarki.
const CZEKAJ = 10_000;
const PRZEWIN = 'lot_przewin';

export function StraznikNawigacji() {
  const [, szturchnij] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    let zegary: Array<ReturnType<typeof setTimeout>> = [];
    const budz = () => {
      zegary.forEach(clearTimeout);
      zegary = SZTURCHNIECIA.map((ms) => setTimeout(szturchnij, ms));
    };
    // `_rsc=` niosą wszystkie żądania routera: linki, `router.push` po zapisie formularza, `router.refresh`.
    const podglad =
      typeof PerformanceObserver === 'undefined'
        ? null
        : new PerformanceObserver((lista) => {
            if (lista.getEntries().some((w) => w.name.includes('_rsc='))) budz();
          });
    podglad?.observe({ type: 'resource' });
    return () => {
      podglad?.disconnect();
      zegary.forEach(clearTimeout);
    };
  }, []);

  useEffect(() => {
    // Powrót po ratunkowej nawigacji na ten sam ekran: czytelnik ma zostać tam, gdzie kliknął „Pokaż więcej”.
    try {
      const { url, y } = JSON.parse(sessionStorage.getItem(PRZEWIN) ?? '{}') as {
        url?: string;
        y?: number;
      };
      sessionStorage.removeItem(PRZEWIN);
      if (url === location.href && y) window.scrollTo(0, y);
    } catch {
      /* prywatny tryb — bez przywracania pozycji */
    }

    let zegar: ReturnType<typeof setInterval> | undefined;
    let czeka: HTMLAnchorElement | null = null;
    const zdejmij = () => {
      clearInterval(zegar);
      czeka?.removeAttribute('data-czeka');
      czeka = null;
    };

    function onClick(e: MouseEvent) {
      // `defaultPrevented` = klik przejął <Link>. Zwykły <a>, nową kartę i pobieranie obsługuje przeglądarka.
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || !e.defaultPrevented || a.target || a.origin !== location.origin) return;
      const cel = a.pathname + a.search;
      if (cel === location.pathname + location.search) return;
      zdejmij();
      const skad = location.href;
      const start = Date.now();
      czeka = a;
      // Klik od razu widać (style `a[data-czeka]` w v17-rynek-reszta.css).
      a.setAttribute('data-czeka', '');
      zegar = setInterval(() => {
        // Każda zmiana adresu kończy czekanie: cel mógł przekierować (np. na logowanie).
        if (location.href !== skad) return zdejmij();
        if (Date.now() - start < CZEKAJ) return;
        const adres = a.href;
        zdejmij();
        try {
          if (a.pathname === location.pathname)
            sessionStorage.setItem(PRZEWIN, JSON.stringify({ url: adres, y: window.scrollY }));
        } catch {
          /* prywatny tryb */
        }
        location.assign(adres);
      }, 100);
    }
    // Faza bąbelkowania na window: React zdążył już wywołać preventDefault w <Link>.
    window.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('click', onClick);
      zdejmij();
    };
  }, []);
  return null;
}
