import type { Metadata } from 'next';
import Link from 'next/link';

import { RamaGrupy, getGrupa, getPytaniaGrupy, wymagajGrupy } from '@/components/v17/grupa';
import { Komunikat } from '@/components/v17/karty';
import {
  Bramka,
  PasekPunktu,
  Wiecej,
  WierszPytania,
  loadWidz,
  okienko,
} from '@/components/v17/spolecznosc';
import { ZadajPytanie } from '@/components/v17/spolecznosc-akcje';
import { PUSTA_LISTA, bezPytan } from '@/lib/indeksowanie';
import { FIRST_POINT } from '@/lib/levels';
import { obrazOg } from '@/lib/og-obraz';

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const { id } = await params;
  const { pokaz } = okienko((await searchParams).pokaz);
  const [{ data }, pytania] = await Promise.all([getGrupa(id), getPytaniaGrupy(id, pokaz)]);
  const name = data?.group.name ?? 'Grupa';
  const title = `Pytania i odpowiedzi — ${name} | Leaders of Teams`;
  const description = `Wątki Q&A i mentoring w grupie ${name}. Zadaj pytanie, pomóż innym Liderom i zdobywaj punkty w Drabince.`;
  return {
    title,
    description,
    alternates: { canonical: `/grupy/${id}/pytania` },
    ...(bezPytan(pytania) ? { robots: PUSTA_LISTA } : {}),
    openGraph: {
      type: 'website',
      title,
      description,
      url: `/grupy/${id}/pytania`,
      images: obrazOg(`/grupy/${id}`, 'Grupa branżowa — Leaders of Teams'),
    },
  };
}

export default async function PytaniaGrupyV17({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { pokaz, dalej } = okienko(sp.pokaz);
  const dane = await wymagajGrupy(id);
  const gid = dane.group.id;
  const [widz, lista] = await Promise.all([loadWidz(), getPytaniaGrupy(id, pokaz)]);
  if (lista.blad && lista.rows.length === 0) throw new Error('pytania grupy: API nie odpowiada');
  const status = dane.viewer.membershipStatus;
  const czlonek = status === 'ACTIVE';
  const baza = `/grupy/${gid}/pytania`;
  const zadaje = czlonek && sp.zadaj === '1';

  return (
    <RamaGrupy
      dane={dane}
      widz={widz}
      zakladka="pytania"
      akcje={
        czlonek && !zadaje ? (
          <Link className="vbtn glowny" href={`${baza}?zadaj=1`}>
            Zadaj pytanie
          </Link>
        ) : null
      }
    >
      {zadaje ? <ZadajPytanie groupId={gid} anuluj={baza} /> : null}
      {!czlonek && status !== 'BANNED' ? (
        <Bramka
          ikona="chats-circle"
          tytul="Chcesz zadać pytanie?"
          opis={
            dane.group.type === 'MODERATED'
              ? 'Pytania i odpowiedzi są dla członków grupy. Dołączenie zatwierdza moderator.'
              : 'Pytania i odpowiedzi są dla członków grupy. Dołączenie do grupy otwartej to jedno kliknięcie.'
          }
        >
          {widz.ja ? null : (
            <Link className="vbtn obrys" href="/logowanie">
              Zaloguj się
            </Link>
          )}
        </Bramka>
      ) : null}
      <PasekPunktu>
        Uznana odpowiedź: <b>do +{FIRST_POINT.answerAcceptedPoints} pkt</b> dla odpowiadającego.
      </PasekPunktu>
      {lista.rows.length > 0 ? (
        <>
          <div className="sp-lista">
            {lista.rows.map((w) => (
              <WierszPytania key={w.id} w={w} zGrupa={false} />
            ))}
          </div>
          {lista.wiecej ? <Wiecej href={dalej ? `${baza}?pokaz=${dalej}` : null} /> : null}
        </>
      ) : (
        <Komunikat
          ikona="chats-circle"
          tytul="W tej grupie nie ma jeszcze pytań"
          opis={
            czlonek
              ? 'Zadaj pierwsze — odpowiadają członkowie grupy.'
              : 'Pytania zadają i odpowiadają na nie członkowie grupy.'
          }
        />
      )}
    </RamaGrupy>
  );
}
