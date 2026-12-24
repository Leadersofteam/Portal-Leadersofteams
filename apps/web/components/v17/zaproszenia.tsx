// Zaproszenia Liderów do zlecenia — strona Firmy (24.12). Kolejność pasujących Liderów jest taka jak w katalogu
// (najnowsze profile): Portal nikogo nie promuje, wybiera Firma (ADR-010). Zaproszenie nie daje punktów (ADR-004).
import Link from 'next/link';

import { MAX_ORDER_INVITATIONS } from '@lot/contracts';

import { ActionButton } from '@/components/action-button';
import { nf, plural } from '@/lib/v17';

import { Ico } from './ico';
import { Aw } from './znaki';

interface Lider {
  profileId: string;
  displayName: string;
  handle: string | null;
  avatarFileId: string | null;
  headline: string;
  level: number;
}
export interface Zaproszenie {
  id: string;
  state: 'PENDING' | 'DECLINED' | 'OFFER';
  offerId: string | null;
  leader: Lider;
}
export interface PasujacyLider extends Lider {
  averageRating: number | null;
  reviewCount: number;
  completedOrders: number;
}

const LiderWiersz = ({
  l,
  fakty,
  children,
}: {
  l: Lider;
  fakty?: string;
  children: React.ReactNode;
}) => (
  <li>
    <Aw
      name={l.displayName}
      size={40}
      level={l.level}
      src={l.avatarFileId ? `/api/v1/files/${l.avatarFileId}/thumb` : null}
    />
    <div className="zap-t">
      <b>
        <Link href={`/liderzy/${l.profileId}`}>{l.displayName}</Link>
      </b>
      <small>{[l.level ? `Poziom ${l.level}` : null, fakty].filter(Boolean).join(' · ')}</small>
      <span>{l.headline}</span>
    </div>
    <div className="zap-p">{children}</div>
  </li>
);

export function ZaprosLiderow({
  orderId,
  szkic,
  zaproszenia,
  pasujacy,
  ile,
  branza,
}: {
  orderId: string;
  szkic: boolean;
  zaproszenia: Zaproszenie[];
  pasujacy: PasujacyLider[];
  ile: number;
  branza: string;
}) {
  const czeka = zaproszenia.filter((z) => z.state === 'PENDING').length;
  const pelno = czeka >= MAX_ORDER_INVITATIONS;
  return (
    <section className="rn-oferty zap" aria-labelledby="zap-h" data-testid="zaproszenia">
      <header>
        <h2 id="zap-h">
          Zaproś Liderów
          {czeka ? (
            <small>
              {czeka} z {MAX_ORDER_INVITATIONS} czeka na {szkic ? 'publikację' : 'odpowiedź'}
            </small>
          ) : null}
        </h2>
      </header>
      <p className="zap-w">
        {szkic
          ? 'Zaproszenia wyślemy w chwili publikacji zlecenia — mailem i w Portalu.'
          : 'Zaproszony Lider dostaje wiadomość od razu. Składa ofertę albo odpowiada „nie tym razem”.'}
      </p>
      {zaproszenia.length ? (
        <ul className="zap-l">
          {zaproszenia.map((z) => (
            <LiderWiersz key={z.id} l={z.leader}>
              {z.state === 'OFFER' && z.offerId ? (
                <Link className="vbtn obrys" href={`/oferty/${z.offerId}`}>
                  Zobacz ofertę
                </Link>
              ) : (
                <span className="zap-st">
                  <Ico n={z.state === 'DECLINED' ? 'x' : 'hourglass-medium'} />
                  {z.state === 'DECLINED'
                    ? 'Nie tym razem'
                    : szkic
                      ? 'Czeka na publikację'
                      : 'Czeka na odpowiedź'}
                </span>
              )}
            </LiderWiersz>
          ))}
        </ul>
      ) : null}
      {pasujacy.length ? (
        <>
          <h3 className="zap-h3">
            Pasują do branży i poziomu
            <small>
              {ile > pasujacy.length ? `${pasujacy.length} z ${nf(ile)}` : nf(ile)}{' '}
              {plural(ile, 'Lider', 'Liderów', 'Liderów')}
            </small>
          </h3>
          {pelno ? (
            <p className="zap-w">
              Na odpowiedź czeka już {MAX_ORDER_INVITATIONS} Liderów. Kolejnego zaprosisz, gdy ktoś
              odpowie.
            </p>
          ) : null}
          <ul className="zap-l">
            {pasujacy.map((l) => (
              <LiderWiersz
                key={l.profileId}
                l={l}
                fakty={
                  l.reviewCount
                    ? `${l.averageRating?.toLocaleString('pl-PL')}/5 z ${l.reviewCount} ${plural(l.reviewCount, 'oceny', 'ocen', 'ocen')}`
                    : 'jeszcze bez ocen'
                }
              >
                {pelno ? null : (
                  <ActionButton
                    path={`/orders/${orderId}/invitations`}
                    body={{ leaderProfileId: l.profileId }}
                    label="Zaproś"
                    ariaLabel={`Zaproś ${l.displayName}`}
                    className="vbtn obrys"
                  />
                )}
              </LiderWiersz>
            ))}
          </ul>
        </>
      ) : (
        <p className="zap-w">
          {zaproszenia.length
            ? `Więcej Liderów z branży ${branza} na tym poziomie jeszcze nie ma. Nowi zobaczą zlecenie na liście.`
            : `Nie ma jeszcze Lidera z branży ${branza}, który spełnia wymagany poziom. Nowi zobaczą zlecenie na liście, a link możesz wysłać też komuś spoza Portalu.`}
        </p>
      )}
    </section>
  );
}
