'use client';

// Wizytówka Lidera na zewnątrz: podgląd znaczka i trzy gotowe formy do skopiowania.
import { useState } from 'react';

import type { kodyZnaczka } from '@/lib/znaczek';

import { Ico } from './ico';

type Kody = ReturnType<typeof kodyZnaczka>;
type Motyw = 'jasny' | 'ciemny';

function Kopiuj({
  tekst,
  html,
  etykieta,
  glowny = false,
}: {
  tekst: string;
  /** Wersja sformatowana: po wklejeniu do stopki Gmaila albo Outlooka jest od razu obrazkiem z linkiem, nie kodem. */
  html?: string;
  etykieta: string;
  glowny?: boolean;
}) {
  const [stan, setStan] = useState<'' | 'ok' | 'zle'>('');
  async function kopiuj() {
    try {
      if (html && typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/html': new Blob([html], { type: 'text/html' }),
            'text/plain': new Blob([tekst], { type: 'text/plain' }),
          }),
        ]);
      } else await navigator.clipboard.writeText(tekst);
      setStan('ok');
    } catch {
      // Schowek bywa zablokowany (http, ustawienia przeglądarki) — tekst obok da się zaznaczyć ręcznie.
      setStan('zle');
    }
    setTimeout(() => setStan(''), 4000);
  }
  return (
    <div className="wz-kopiuj">
      <button className={`vbtn ${glowny ? 'glowny' : 'obrys'}`} type="button" onClick={kopiuj}>
        <Ico n={stan === 'ok' ? 'check-circle' : 'copy'} />
        {stan === 'ok' ? 'Skopiowano' : etykieta}
      </button>
      <span role="status">
        {stan === 'zle' ? 'Przeglądarka nie pozwala kopiować. Zaznacz tekst i skopiuj go sam.' : ''}
      </span>
    </div>
  );
}

export function Wizytowka({
  handle,
  opis,
  kody,
}: {
  handle: string;
  /** Tekst zastępczy podglądu. */
  opis: string;
  kody: Record<Motyw, Kody>;
}) {
  const [motyw, setMotyw] = useState<Motyw>('jasny');
  const k = kody[motyw];
  return (
    <div className="mj-wf wz">
      <div className="wz-podglad" data-motyw={motyw}>
        {/* Zwykły <img>: podgląd ma być dokładnie tym, co zobaczy ktoś na stronie Lidera. */}
        <img
          src={`/profil/${handle}/znaczek.svg${motyw === 'ciemny' ? '?motyw=ciemny' : ''}`}
          width={300}
          height={100}
          alt={opis}
          data-testid="znaczek"
        />
      </div>
      <fieldset className="wz-motyw">
        <legend>Tło strony, na której stanie znaczek</legend>
        {(['jasny', 'ciemny'] as const).map((m) => (
          <label key={m}>
            <input
              type="radio"
              name="motyw"
              checked={motyw === m}
              onChange={() => setMotyw(m)}
              value={m}
            />
            <span>{m === 'jasny' ? 'Jasne' : 'Ciemne'}</span>
          </label>
        ))}
      </fieldset>

      <section className="wz-forma" aria-labelledby="wz1">
        <h2 id="wz1">Stopka maila</h2>
        <p>
          Skopiuj i wklej w ustawieniach podpisu w Gmailu albo Outlooku. Wklei się od razu znaczek z
          linkiem.
        </p>
        <Kopiuj tekst={k.stopkaTekst} html={k.stopka} etykieta="Kopiuj znaczek do stopki" glowny />
      </section>
      <section className="wz-forma" aria-labelledby="wz2">
        <h2 id="wz2">Twoja strona internetowa</h2>
        <p>Wklej ten kod tam, gdzie pokazujesz opinie albo kontakt. Znaczek sam się odświeża.</p>
        <pre tabIndex={0} data-testid="kod-strona">
          {k.strona}
        </pre>
        <Kopiuj tekst={k.strona} etykieta="Kopiuj kod" />
      </section>
      <section className="wz-forma" aria-labelledby="wz3">
        <h2 id="wz3">LinkedIn i oferty</h2>
        <p>Zdanie do sekcji „Informacje” albo na koniec oferty wysyłanej klientowi.</p>
        <pre className="proza" tabIndex={0}>
          {k.linkedin}
        </pre>
        <Kopiuj tekst={k.linkedin} etykieta="Kopiuj tekst" />
      </section>
    </div>
  );
}
