// /panel/oferty (P3, moje.js → panelOferty). To samo wywołanie co stary ekran: /me/offers (+ POST /offers/:id/withdraw).
import { EkranPanelu } from '@/components/v17/moje-ekran';
import { ListaOfert } from '@/components/v17/moje-uslugi';
import type { OfertaWiersz } from '@/components/v17/moje-uslugi';
import { OFFER_STATUS_LABELS } from '@/lib/labels';
import { serverApi } from '@/lib/server-api';
import { nf4 } from '@/lib/v17';
import { loadPanel } from '@/lib/v17-panel';

export const metadata = { title: 'Oferty — Leaders of Teams' };

interface MojaOferta {
  id: string;
  status: string;
  proposedBudget: number | null;
  proposedDays?: number | null;
  order: { id: string; title: string; status: string; company?: { name: string } };
}

const CTA: Record<string, string> = { ACCEPTED: 'Rozmowa', SUBMITTED: 'Otwórz' };

export default async function OfertyV17() {
  const d = await loadPanel();
  const dane = await serverApi<{ offers: MojaOferta[] }>('/me/offers');
  if (!dane) throw new Error('Oferty: API nie odpowiada');
  const oferty: OfertaWiersz[] = dane.offers.map((o) => ({
    id: o.id,
    tytul: o.order.title,
    firma: o.order.company?.name ?? 'Firma',
    status: o.status,
    etykieta: OFFER_STATUS_LABELS[o.status] ?? o.status,
    ok: o.status === 'ACCEPTED',
    kwota: [
      o.proposedBudget != null ? `${nf4(o.proposedBudget)} zł` : 'kwota do ustalenia',
      o.proposedDays ? `${o.proposedDays} ${o.proposedDays === 1 ? 'dzień' : 'dni'}` : '',
    ]
      .filter(Boolean)
      .join(', '),
    cta: CTA[o.status] ?? 'Zobacz',
  }));
  return (
    <EkranPanelu d={d} akt="/panel/oferty" tytul="Oferty">
      <p className="mj-wstep">
        Oferty składasz na stronie zlecenia. Tu śledzisz, co z nimi dalej; złożoną ofertę możesz
        wycofać.
      </p>
      <ListaOfert oferty={oferty} />
    </EkranPanelu>
  );
}
