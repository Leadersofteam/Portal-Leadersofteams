// /powiadomienia (P3, moje.js → powiadomienia). Te same wywołania co stary ekran: /me/notifications i /me/notifications/read.
import Link from 'next/link';

import { Komunikat } from '@/components/v17/karty';
import { ListaPowiadomien } from '@/components/v17/moje-powiadomienia';
import type { Powiadomienie } from '@/components/v17/moje-powiadomienia';
import { Rama, Stopka } from '@/components/v17/rama';
import { jaRamy } from '@/components/v17/reszta-formularze';
import { kiedy } from '@/components/v17/spolecznosc';
import { serverApi } from '@/lib/server-api';
import { loadPanel } from '@/lib/v17-panel';

export const metadata = { title: 'Powiadomienia — Leaders of Teams' };

export default async function PowiadomieniaV17() {
  const [d, dane, licznik] = await Promise.all([
    loadPanel(),
    serverApi<{ notifications: Powiadomienie[]; nextCursor: string | null }>('/me/notifications'),
    serverApi<{ count: number }>('/me/notifications/unread-count'),
  ]);
  // Pusta lista przy błędzie API mówiłaby „nic się nie wydarzyło” — wolimy stan błędu.
  if (!dane) throw new Error('Powiadomienia: API nie odpowiada');
  const lista = dane.notifications.map((n) => ({ ...n, czas: kiedy(n.createdAt) }));
  return (
    <Rama
      aktywny="powiadomienia"
      szeroka
      reszta
      ja={
        d.panelFirmy && d.firma
          ? { ...jaRamy(d.ja), firma: { nazwa: d.firma.name, branza: '' } }
          : jaRamy(d.ja)
      }
    >
      <div className="naglowek">
        <h1>Powiadomienia</h1>
      </div>
      {lista.length ? (
        <ListaPowiadomien
          start={lista}
          dalej={dane.nextCursor}
          nieprzeczytane={licznik?.count ?? lista.filter((n) => !n.readAt).length}
        />
      ) : (
        <Komunikat
          ikona="bell"
          tytul="Nie masz jeszcze powiadomień"
          opis="Gdy ktoś odpowie na Twoje zlecenie, zapyta o usługę albo oceni pracę, dowiesz się tutaj."
        >
          <Link className="vbtn obrys" href="/panel">
            Wróć do panelu
          </Link>
        </Komunikat>
      )}
      <div className="mj-stopka-tel">
        <Stopka />
      </div>
    </Rama>
  );
}
