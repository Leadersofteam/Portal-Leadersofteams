// /panel/zlecenia (P3, moje.js → panelZlecenia). To samo wywołanie co stary ekran: /me/orders.
import Link from 'next/link';

import { Ico } from '@/components/v17/ico';
import { Komunikat } from '@/components/v17/karty';
import { Sekcja, Wiersz } from '@/components/v17/moje';
import { BokPanelu } from '@/components/v17/moje-bok';
import { EkranPanelu } from '@/components/v17/moje-ekran';
import { ORDER_STATUS_LABELS } from '@/lib/labels';
import { serverApi } from '@/lib/server-api';
import { loadPanel } from '@/lib/v17-panel';

export const metadata = { title: 'Zlecenia firmy — Leaders of Teams' };

interface ZlecenieFirmy {
  id: string;
  title: string;
  status: string;
  offersCount: number;
  companyName: string;
}

const oferty = (n: number) => {
  if (n === 1) return '1 oferta';
  const j = n % 10;
  const d = n % 100;
  return `${n} ${j >= 2 && j <= 4 && (d < 12 || d > 14) ? 'oferty' : 'ofert'}`;
};

// Drugi człon opisu mówi, co się dzieje ze zleceniem, tylko tam, gdzie API to wie. Makieta przy „Zrealizowane”
// pisze „ocenione obustronnie” — /me/orders nie niesie ocen, więc tego zdania nie zmyślamy.
function dopisek(z: ZlecenieFirmy): string {
  if (z.status === 'PUBLISHED') return oferty(z.offersCount);
  if (z.status === 'DELIVERED') return 'czeka na Twoje potwierdzenie';
  return '';
}

export default async function ZleceniaV17() {
  const d = await loadPanel();
  const bok = d.panelFirmy ? (
    <BokPanelu
      ja={d.ja}
      firma={d.firma}
      panelFirmy={d.panelFirmy}
      social={d.social}
      moja={d.moja}
      nowy={d.nowy}
      rules={d.rules}
    />
  ) : undefined;
  if (!d.firma) {
    return (
      <EkranPanelu d={d} akt="/panel/zlecenia" tytul="Zlecenia firmy">
        <Komunikat
          ikona="buildings"
          tytul="Najpierw dodaj firmę"
          opis="Zlecenia publikuje się w imieniu firmy. Zajmie to minutę."
        >
          <Link className="vbtn glowny" href="/firma/nowa">
            <Ico n="plus" />
            Dodaj firmę
          </Link>
        </Komunikat>
      </EkranPanelu>
    );
  }
  const dane = await serverApi<{ orders: ZlecenieFirmy[] }>('/me/orders');
  // Pusta lista przy błędzie API mówiłaby „firma nie ma zleceń” — wolimy stan błędu.
  if (!dane) throw new Error('Zlecenia firmy: API nie odpowiada');
  // Konto może należeć do kilku firm; /me/orders zwraca zlecenia wszystkich. Makieta zna jedną — przy kilku
  // nazwa firmy wchodzi do opisu wiersza, a nagłówek przestaje wskazywać jedną z nich.
  const firmy = new Set(dane.orders.map((z) => z.companyName));
  const wiele = firmy.size > 1;
  return (
    <EkranPanelu d={d} akt="/panel/zlecenia" tytul="Zlecenia firmy" bok={bok}>
      <div className="mj-przyciski">
        <Link className="vbtn glowny" href="/zlecenia/nowe">
          <Ico n="plus" />
          Nowe zlecenie
        </Link>
      </div>
      <Sekcja
        id="z1"
        tytul={wiele ? 'Zlecenia Twoich firm' : `Zlecenia ${d.firma.name}`}
        pusta={
          dane.orders.length
            ? undefined
            : 'Firma nie ma jeszcze zleceń. Opisz potrzebę, a Liderzy odpowiedzą ofertami.'
        }
      >
        {dane.orders.map((z) => (
          <Wiersz
            key={z.id}
            ikona="clipboard-text"
            tytul={z.title}
            opis={[
              wiele ? z.companyName : '',
              ORDER_STATUS_LABELS[z.status] ?? z.status,
              dopisek(z),
            ]
              .filter(Boolean)
              .join(' · ')}
            cta="Otwórz"
            href={`/zlecenia/${z.id}`}
          />
        ))}
      </Sekcja>
    </EkranPanelu>
  );
}
