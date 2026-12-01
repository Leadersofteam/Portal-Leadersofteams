import type { Metadata } from 'next';
import Link from 'next/link';

import { JsonLd } from '@/components/json-ld';
import { Ico } from '@/components/v17/ico';
import { Komunikat } from '@/components/v17/karty';
import { Rama } from '@/components/v17/rama';
import {
  Bok,
  KartaMojej,
  KartaTematowP2,
  NaglowekP2,
  PasekDrabinki,
  SkadPunkt,
  Wiecej,
  WierszPytania,
  loadWidz,
  okienko,
} from '@/components/v17/spolecznosc';
import type { WatekWiersz } from '@/components/v17/spolecznosc';
import { hubBreadcrumbs, hubItemList } from '@/lib/hub';
import { FIRST_POINT } from '@/lib/levels';
import { publicApi } from '@/lib/server-api';
import { okno } from '@/lib/v17-data';

export const metadata: Metadata = {
  title: 'Pytania i odpowiedzi Liderów — rozwiązane wątki | Leaders of Teams',
  description:
    'Baza wiedzy z grup branżowych Leaders of Teams: pytania z zaakceptowaną odpowiedzią innego Lidera. Mentoring, który liczy się w Drabince tak samo jak praca.',
  alternates: { canonical: '/pytania' },
};

const ZAKLADKI = [
  { k: '', tekst: 'Wszystkie', status: '' },
  { k: 'otwarte', tekst: 'Otwarte', status: 'OPEN' },
  { k: 'rozwiazane', tekst: 'Rozwiązane', status: 'ANSWERED' },
];

export default async function PytaniaV17({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const zakladka = ZAKLADKI.find((z) => z.k === sp.status) ?? ZAKLADKI[0]!;
  const { pokaz, dalej } = okienko(sp.pokaz);
  const [widz, lista, rozwiazane] = await Promise.all([
    loadWidz(),
    okno<WatekWiersz>(
      zakladka.status ? `/threads?status=${zakladka.status}` : '/threads',
      'threads',
      pokaz,
    ),
    // Dane strukturalne zostają dla rozwiązanych, niezależnie od zakładki.
    publicApi<{ threads: WatekWiersz[] }>('/threads?status=ANSWERED&limit=50').catch(() => null),
  ]);
  if (lista.blad && lista.rows.length === 0) throw new Error('pytania: API nie odpowiada');
  const href = (k: string, p?: number) => {
    const q = new URLSearchParams({
      ...(k ? { status: k } : {}),
      ...(p ? { pokaz: String(p) } : {}),
    }).toString();
    return q ? `/pytania?${q}` : '/pytania';
  };
  const solved = rozwiazane?.threads ?? [];

  return (
    <Rama
      aktywny="pytania"
      ja={widz.rama}
      sp="sp-dwie"
      boczna={
        <Bok>
          <KartaMojej widz={widz} />
          <SkadPunkt />
          <KartaTematowP2 widz={widz} />
        </Bok>
      }
    >
      <JsonLd data={hubBreadcrumbs([{ name: 'Pytania i odpowiedzi', path: '/pytania' }])} />
      {solved.length > 0 ? (
        <JsonLd
          data={hubItemList(
            'Rozwiązane pytania Liderów',
            solved.map((t) => ({ name: t.title, path: `/watki/${t.id}` })),
          )}
        />
      ) : null}
      <NaglowekP2 tytul="Pytania i odpowiedzi" dopowiedzenie="Liderów">
        <nav className="zakladki" data-przesuw aria-label="Status pytań">
          {ZAKLADKI.map((z) => (
            <Link
              key={z.tekst}
              href={href(z.k)}
              aria-current={z.k === zakladka.k ? 'page' : undefined}
            >
              {z.tekst}
            </Link>
          ))}
        </nav>
      </NaglowekP2>
      <PasekDrabinki widz={widz} />
      <div className="sp-wstep">
        <p>
          Pytania z grup branżowych, od najnowszych. Gdy autor uzna odpowiedź, jej autor dostaje{' '}
          <b>do +{FIRST_POINT.answerAcceptedPoints} pkt</b>.
        </p>
        <Link className="vbtn glowny" href="/grupy">
          <Ico n="chats-circle" />
          Zadaj pytanie w grupie
        </Link>
      </div>
      {lista.rows.length > 0 ? (
        <>
          <div className="sp-lista">
            {lista.rows.map((w) => (
              <WierszPytania key={w.id} w={w} />
            ))}
          </div>
          {lista.wiecej ? <Wiecej href={dalej ? href(zakladka.k, dalej) : null} /> : null}
        </>
      ) : zakladka.status === 'ANSWERED' ? (
        <Komunikat
          ikona="seal-check"
          tytul="Jeszcze żadne pytanie nie ma uznanej odpowiedzi"
          opis="Wejdź w otwarte pytania i odpowiedz na pierwsze."
        >
          <Link className="vbtn obrys" href={href('otwarte')}>
            Otwarte pytania
          </Link>
        </Komunikat>
      ) : (
        <Komunikat
          ikona="chats-circle"
          tytul="Żadne pytanie nie czeka na odpowiedź"
          opis="Wszystkie otwarte wątki są rozwiązane albo zamknięte. Zajrzyj do rozwiązanych albo zadaj własne pytanie w swojej grupie."
        >
          <Link className="vbtn obrys" href={href('rozwiazane')}>
            Zobacz rozwiązane
          </Link>
        </Komunikat>
      )}
    </Rama>
  );
}
