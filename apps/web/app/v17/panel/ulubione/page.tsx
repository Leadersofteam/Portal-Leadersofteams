// /panel/ulubione (P3, moje.js → panelZapisane(true)). To samo wywołanie co stary ekran: /me/favorites.
// Zakładka panelu „Zapisane” zostaje podświetlona — ulubione są jej drugim filtrem, nie osobną pozycją menu.
import { Sekcja, Wiersz } from '@/components/v17/moje';
import { EkranPanelu } from '@/components/v17/moje-ekran';
import { FiltryZapisanych, ZdejmijUlubiona } from '@/components/v17/moje-zapisane';
import { serverApi } from '@/lib/server-api';
import { nf4 } from '@/lib/v17';
import { loadPanel } from '@/lib/v17-panel';

export const metadata = { title: 'Ulubione usługi — Leaders of Teams' };

interface Ulubiona {
  id: string;
  slug: string;
  title: string;
  priceFrom: number;
  leader: { displayName: string };
}

export default async function UlubioneV17() {
  const d = await loadPanel();
  const dane = await serverApi<{ listings: Ulubiona[] }>('/me/favorites');
  if (!dane) throw new Error('Ulubione: API nie odpowiada');
  return (
    <EkranPanelu d={d} akt="/panel/zapisane" tytul="Zapisane">
      <FiltryZapisanych ulubione />
      <Sekcja
        id="s1"
        tytul="Ulubione usługi"
        pusta={
          dane.listings.length
            ? undefined
            : 'Nic tu jeszcze nie leży. Serduszko przy usłudze dodaje ją do tej listy.'
        }
      >
        {dane.listings.map((u) => (
          <Wiersz
            key={u.id}
            ikona="heart"
            tytul={u.title}
            opis={`${u.leader.displayName} · od ${nf4(u.priceFrom)} zł`}
            cta="Zobacz"
            href={`/uslugi/${u.slug}`}
            dodatek={<ZdejmijUlubiona id={u.id} tytul={u.title} />}
          />
        ))}
      </Sekcja>
    </EkranPanelu>
  );
}
