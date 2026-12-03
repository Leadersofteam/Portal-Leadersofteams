// Rama ekranu panelu P3 (moje.js → strona()): nagłówek, zakładki, treść. Makieta „Konta” i „Profilu” nie ma prawej kolumny.
import type { ReactNode } from 'react';

import type { loadPanel } from '@/lib/v17-panel';

import { ZakladkiPanelu } from './moje';
import { PrzewinZakladki } from './moje-akcje';
import { Rama, Stopka } from './rama';
import { jaRamy } from './reszta-formularze';

export function EkranPanelu({
  d,
  akt,
  tytul,
  children,
}: {
  d: Awaited<ReturnType<typeof loadPanel>>;
  akt: string;
  tytul: string;
  children: ReactNode;
}) {
  const { ja, firma, panelFirmy } = d;
  return (
    <Rama
      aktywny=""
      szeroka
      reszta
      ja={
        panelFirmy && firma
          ? { ...jaRamy(ja), firma: { nazwa: firma.name, branza: '' } }
          : jaRamy(ja)
      }
    >
      <div className="naglowek">
        <h1>{tytul}</h1>
      </div>
      <ZakladkiPanelu akt={akt} firma={panelFirmy} />
      <PrzewinZakladki />
      {children}
      <div className="mj-stopka-tel">
        <Stopka />
      </div>
    </Rama>
  );
}
