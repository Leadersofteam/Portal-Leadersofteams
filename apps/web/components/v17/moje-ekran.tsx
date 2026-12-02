// Rama ekranu panelu P3 (moje.js → strona()): nagłówek, zakładki, treść, prawa kolumna.
import type { ReactNode } from 'react';

import type { loadPanel } from '@/lib/v17-panel';

import { ZakladkiPanelu } from './moje';
import { BokPanelu } from './moje-bok';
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
      reszta
      ja={
        panelFirmy && firma
          ? { ...jaRamy(ja), firma: { nazwa: firma.name, branza: '' } }
          : jaRamy(ja)
      }
      boczna={
        <aside className="bok">
          <div className="bok-lepki">
            <BokPanelu
              ja={ja}
              firma={firma}
              panelFirmy={panelFirmy}
              social={d.social}
              moja={d.moja}
              nowy={d.nowy}
              rules={d.rules}
            />
            <Stopka />
          </div>
        </aside>
      }
    >
      <div className="naglowek">
        <h1>{tytul}</h1>
      </div>
      <ZakladkiPanelu akt={akt} firma={panelFirmy} />
      {children}
    </Rama>
  );
}
