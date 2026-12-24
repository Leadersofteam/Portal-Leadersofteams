// /wiedza (24.12, ADR-012 — część darmowa). Czytanie bez konta, kolejność od najnowszych (ADR-010).
import type { Metadata } from 'next';
import Link from 'next/link';

import { JsonLd } from '@/components/json-ld';
import { Ico } from '@/components/v17/ico';
import { Komunikat } from '@/components/v17/karty';
import { Rama } from '@/components/v17/rama';
import {
  Bok,
  KartaMojej,
  NaglowekP2,
  PasekDrabinki,
  Wiecej,
  loadWidz,
  okienko,
} from '@/components/v17/spolecznosc';
import { JakPowstaje, WierszPoradnika } from '@/components/v17/wiedza';
import { hubBreadcrumbs, hubItemList, loadIndustries } from '@/lib/hub';
import type { PoradnikWiersz } from '@/lib/poradniki';
import { okno } from '@/lib/v17-data';

type Sp = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ searchParams }: { searchParams: Sp }): Promise<Metadata> {
  const { branza } = await searchParams;
  return {
    title: 'Poradniki Liderów — jak to robią praktycy | Leaders of Teams',
    description:
      'Poradniki pisane przez Liderów, których oceniły firmy. Krok po kroku, za darmo i bez zakładania konta.',
    alternates: { canonical: '/wiedza' },
    // Widok jednej branży to ta sama lista w węższym wyborze — do indeksu idzie strona główna i same poradniki.
    ...(branza ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function WiedzaV17({ searchParams }: { searchParams: Sp }) {
  const sp = await searchParams;
  const { pokaz, dalej } = okienko(sp.pokaz);
  const [widz, branze] = await Promise.all([loadWidz(), loadIndustries()]);
  const branza = branze.find((b) => b.slug === sp.branza);
  const lista = await okno<PoradnikWiersz>(
    branza ? `/guides?industryId=${branza.id}` : '/guides',
    'guides',
    pokaz,
  );
  if (lista.blad && lista.rows.length === 0) throw new Error('wiedza: API nie odpowiada');
  const href = (slug?: string, p?: number) => {
    const q = new URLSearchParams({
      ...(slug ? { branza: slug } : {}),
      ...(p ? { pokaz: String(p) } : {}),
    }).toString();
    return q ? `/wiedza?${q}` : '/wiedza';
  };

  return (
    <Rama
      aktywny="wiedza"
      ja={widz.rama}
      sp="sp-wiedza"
      boczna={
        <Bok>
          <KartaMojej widz={widz} />
          <JakPowstaje />
        </Bok>
      }
    >
      <JsonLd data={hubBreadcrumbs([{ name: 'Poradniki Liderów', path: '/wiedza' }])} />
      {lista.rows.length ? (
        <JsonLd
          data={hubItemList(
            'Poradniki Liderów',
            lista.rows.map((g) => ({ name: g.title, path: `/wiedza/${g.slug}` })),
          )}
        />
      ) : null}
      <NaglowekP2 tytul="Poradniki" dopowiedzenie="Liderów" />
      <PasekDrabinki widz={widz} />
      <div className="sp-wstep">
        <p>
          Piszą je ludzie, którzy robią to na co dzień. Przy każdym widzisz, <b>kto za nim stoi</b>{' '}
          i jak oceniły go firmy.
        </p>
        <Link className="vbtn obrys" href={widz.ja ? '/panel/wiedza/nowy' : '/rejestracja'}>
          <Ico n="pencil-simple" />
          Napisz poradnik
        </Link>
      </div>
      <nav className="wd-branze" data-przesuw aria-label="Branża">
        <Link className="filtr" href={href()} aria-current={branza ? undefined : 'true'}>
          Wszystkie
        </Link>
        {branze.map((b) => (
          <Link
            key={b.id}
            className="filtr"
            rel="nofollow"
            href={href(b.slug)}
            aria-current={b.id === branza?.id ? 'true' : undefined}
          >
            {b.name}
          </Link>
        ))}
      </nav>
      {lista.rows.length ? (
        <>
          <div className="wd-lista">
            {lista.rows.map((g) => (
              <WierszPoradnika key={g.id} p={g} />
            ))}
          </div>
          {lista.wiecej ? <Wiecej href={dalej ? href(branza?.slug, dalej) : null} /> : null}
        </>
      ) : (
        <Komunikat
          ikona="book-open"
          tytul={
            branza
              ? `Nie ma jeszcze poradnika: ${branza.name}`
              : 'Pierwszy poradnik dopiero powstaje'
          }
          opis="Wiesz coś, o co firmy pytają Cię w kółko? Napisz to raz. Pod poradnikiem stanie Twój profil i przycisk zaproszenia do zlecenia."
        >
          {branza ? (
            <Link className="vbtn obrys" href="/wiedza">
              Wszystkie poradniki
            </Link>
          ) : null}
        </Komunikat>
      )}
    </Rama>
  );
}
