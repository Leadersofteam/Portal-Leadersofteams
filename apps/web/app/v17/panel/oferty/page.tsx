// /panel/oferty (P3, moje.js → panelOferty). To samo wywołanie co stary ekran: /me/offers (+ POST /offers/:id/withdraw).
// Spoza makiety (24.12): imienne zaproszenia od firm nad ofertami — to z nich powstaje oferta.
import Link from 'next/link';

import { ActionButton } from '@/components/action-button';
import { Ico } from '@/components/v17/ico';
import { EkranPanelu } from '@/components/v17/moje-ekran';
import { ListaOfert } from '@/components/v17/moje-uslugi';
import type { OfertaWiersz } from '@/components/v17/moje-uslugi';
import { OFFER_STATUS_LABELS, formatTermin, trybIMiejsce } from '@/lib/labels';
import { serverApi } from '@/lib/server-api';
import { budget, nf4 } from '@/lib/v17';
import { loadPanel } from '@/lib/v17-panel';

export const metadata = { title: 'Oferty — Leaders of Teams' };

interface MojaOferta {
  id: string;
  status: string;
  proposedBudget: number | null;
  proposedDays?: number | null;
  order: { id: string; title: string; status: string; company?: { name: string } };
}

interface MojeZaproszenie {
  id: string;
  order: {
    id: string;
    title: string;
    industry: string;
    budgetMin: number;
    budgetMax: number;
    workMode: string | null;
    city: string | null;
    deadlineAt: string | null;
    companyName: string;
  };
}

const CTA: Record<string, string> = { ACCEPTED: 'Rozmowa', SUBMITTED: 'Otwórz' };

export default async function OfertyV17() {
  const d = await loadPanel();
  const [dane, zapr] = await Promise.all([
    serverApi<{ offers: MojaOferta[] }>('/me/offers'),
    serverApi<{ invitations: MojeZaproszenie[] }>('/me/order-invitations'),
  ]);
  const zaproszenia = zapr?.invitations ?? [];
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
      {zaproszenia.length ? (
        <section aria-labelledby="zapr-h" data-testid="moje-zaproszenia">
          <h2 className="mj-h" id="zapr-h">
            Zaproszenia<small>firmy czekają na odpowiedź</small>
          </h2>
          <ul className="mj-lista">
            {zaproszenia.map(({ id, order: o }) => (
              <li className="mj-w" key={id}>
                <span className="mj-ik">
                  <Ico n="envelope-simple" />
                </span>
                <div className="mj-t">
                  <b>
                    <Link href={`/zlecenia/${o.id}`}>{o.title}</Link>
                  </b>
                  <small>
                    {[
                      o.companyName,
                      budget(o.budgetMin, o.budgetMax, nf4),
                      trybIMiejsce(o.workMode, o.city),
                      o.deadlineAt ? `do ${formatTermin(o.deadlineAt)}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                </div>
                <div className="mj-p">
                  <ActionButton
                    path={`/order-invitations/${id}/decline`}
                    label="Nie tym razem"
                    ariaLabel={`Nie tym razem: ${o.title}`}
                    className="vbtn obrys"
                  />
                  <Link className="vbtn glowny" href={`/zlecenia/${o.id}#oferta`}>
                    Złóż ofertę
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <ListaOfert oferty={oferty} />
    </EkranPanelu>
  );
}
