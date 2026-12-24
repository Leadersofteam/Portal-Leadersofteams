'use client';

// „Pokaż więcej” dla listy, którą serwer i tak ma w całości (/me/ladder zwraca do 200 wpisów naraz).
// DLACZEGO nie link z `?ile=`: zmierzone 23.12 — miękka nawigacja Next na ten sam ekran z innym parametrem czasem
// gubi kliknięcie (odpowiedź 200 przychodzi, adres i lista stoją). Odsłonięcie gotowych wierszy nie ma czego zgubić.
import { useState } from 'react';
import type { ReactNode } from 'react';

export function ListaPorcjami({
  start,
  porcja,
  wiersze,
}: {
  start: number;
  porcja: number;
  wiersze: ReactNode[];
}) {
  const [ile, setIle] = useState(start);
  return (
    <>
      <ul className="mj-lista">{wiersze.slice(0, ile)}</ul>
      {/* ADR-010: kolejna porcja na kliknięcie, bez nieskończonego przewijania. */}
      {ile < wiersze.length ? (
        <div className="wiecej">
          <button className="vbtn obrys" type="button" onClick={() => setIle(ile + porcja)}>
            Pokaż więcej
          </button>
          <small className="num">
            {ile} z {wiersze.length} wpisów
          </small>
        </div>
      ) : null}
    </>
  );
}
