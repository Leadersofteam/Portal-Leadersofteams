import Link from 'next/link';

import { Ico } from '@/components/v17/ico';
import { Komunikat } from '@/components/v17/karty';
import { Rama } from '@/components/v17/rama';
import {
  Bok,
  KartaTematowP2,
  NaglowekP2,
  SkadPunkt,
  TypGrupy,
  Wiecej,
  ZnakGrupy,
  loadWidz,
  okienko,
} from '@/components/v17/spolecznosc';
import { serverApi } from '@/lib/server-api';
import { plural } from '@/lib/v17';
import { okno } from '@/lib/v17-data';

export const metadata = {
  title: 'Grupy branżowe — Leaders of Teams',
  // Zastane w starym widoku: canonical dziedziczony z layoutu wskazywał stronę główną.
  alternates: { canonical: '/grupy' },
};

interface Grupa {
  id: string;
  name: string;
  description: string | null;
  type: string;
  industry: { id: string; name: string } | null;
  membersCount: number;
  postsCount: number;
}

export default async function GrupyV17({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const q = typeof sp.q === 'string' ? sp.q.trim() : '';
  const industryId = typeof sp.industryId === 'string' ? sp.industryId : '';
  const { pokaz, dalej } = okienko(sp.pokaz);
  const parametry = new URLSearchParams({
    // API przyjmuje frazę od 2 znaków — krótszej nie wysyłamy (inaczej błąd zamiast listy).
    ...(q.length >= 2 ? { q } : {}),
    ...(industryId ? { industryId } : {}),
  }).toString();
  const [widz, lista, branze] = await Promise.all([
    loadWidz(),
    okno<Grupa>(parametry ? `/groups?${parametry}` : '/groups', 'groups', pokaz),
    serverApi<{ industries: Array<{ id: string; name: string }> }>('/industries'),
  ]);
  if (lista.blad && lista.rows.length === 0) throw new Error('grupy: API nie odpowiada');
  const filtrowane = Boolean(q || industryId);
  const wiecej = new URLSearchParams(parametry);
  wiecej.set('pokaz', String(dalej));

  return (
    <Rama
      aktywny="pytania"
      ja={widz.rama}
      sp="sp-dwie"
      boczna={
        <Bok>
          <section className="karta">
            <header>
              <h2>Własna grupa</h2>
            </header>
            <div className="wnetrze sp-info">
              <p>
                Zakłada ją Lider od poziomu <b>2 · Praktyk</b> ({widz.rules[1]?.pointsRequired}{' '}
                pkt). Założyciel zostaje moderatorem.
              </p>
            </div>
          </section>
          <SkadPunkt />
          <KartaTematowP2 widz={widz} />
        </Bok>
      }
    >
      <NaglowekP2 tytul="Grupy branżowe" />
      <div className="sp-wstep">
        <p>
          Pytania, case study i pomysły w grupach. Punkty biorą się tylko z odpowiedzi: uznanej (do
          +50) albo docenionej przez członka grupy (do +10).
        </p>
        {/* Główny tylko dla Lidera od poziomu 2 (makieta): niżej prowadzi na bramkę, nie na formularz. */}
        <Link
          className={(widz.moja?.level ?? 0) >= 2 ? 'vbtn glowny' : 'vbtn obrys'}
          href="/grupy/nowa"
        >
          <Ico n="plus" />
          Załóż grupę
        </Link>
      </div>
      <form className="sp-szukaj" method="get" action="/grupy" role="search">
        <label className="sr" htmlFor="gq">
          Szukaj grupy
        </label>
        <input id="gq" name="q" type="search" placeholder="Nazwa grupy" defaultValue={q} />
        <label className="sr" htmlFor="gb">
          Branża
        </label>
        <select
          key={industryId}
          id="gb"
          name="industryId"
          className="rn-sel"
          defaultValue={industryId}
        >
          <option value="">Wszystkie branże</option>
          {(branze?.industries ?? []).map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </select>
        <button className="vbtn obrys" type="submit" aria-label="Filtruj">
          <Ico n="magnifying-glass" />
          <span>Filtruj</span>
        </button>
      </form>
      {lista.rows.length === 0 ? (
        <Komunikat
          ikona="magnifying-glass"
          tytul={
            q
              ? `Brak grup dla „${q}”`
              : filtrowane
                ? 'Brak grup w tej branży'
                : 'Nie ma jeszcze grup'
          }
          opis="Zmień frazę albo branżę. Nową grupę może założyć Lider od poziomu 2 (Praktyk)."
        >
          {filtrowane ? (
            <Link className="vbtn obrys" href="/grupy">
              Wyczyść filtry
            </Link>
          ) : null}
        </Komunikat>
      ) : (
        <>
          <div className="sp-lista">
            {lista.rows.map((g) => (
              <Link className="sp-gr" key={g.id} href={`/grupy/${g.id}`}>
                <ZnakGrupy nazwa={g.name} branza={g.industry?.name} size={48} />
                <div className="s">
                  <div className="tyt">{g.name}</div>
                  {g.description ? <p>{g.description}</p> : null}
                  <div className="pod">
                    <TypGrupy typ={g.type} />
                    <span>{g.industry?.name ?? 'Przekrojowa'}</span>
                    <span>
                      {g.membersCount} {plural(g.membersCount, 'członek', 'członków', 'członków')}
                    </span>
                    <span>
                      {g.postsCount} {plural(g.postsCount, 'wpis', 'wpisy', 'wpisów')}
                    </span>
                  </div>
                </div>
                <span className="dalej">
                  <Ico n="caret-right" />
                </span>
              </Link>
            ))}
          </div>
          {lista.wiecej ? <Wiecej href={dalej ? `/grupy?${wiecej.toString()}` : null} /> : null}
        </>
      )}
    </Rama>
  );
}
