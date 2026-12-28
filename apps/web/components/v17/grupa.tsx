// Wspólna oprawa grupy: nagłówek z zakładkami (Wpisy · Pytania) i prawa kolumna.
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import type { ReactNode } from 'react';

import { serverApiStatus } from '@/lib/server-api';
import { plural } from '@/lib/v17';
import { okno } from '@/lib/v17-data';

import { Ico } from './ico';
import { Rama } from './rama';
import { Bok, KartaTematowP2, SkadPunkt, TypGrupy, ZnakGrupy, tematZ } from './spolecznosc';
import type { WatekWiersz, WidzP2 } from './spolecznosc';
import { Czlonek } from './spolecznosc-akcje';

export interface SzczegolyGrupy {
  group: {
    id: string;
    name: string;
    description: string | null;
    type: string;
    industry: { id: string; name: string } | null;
    membersCount: number;
    postsCount: number;
  };
  viewer: { membershipStatus: 'ACTIVE' | 'PENDING' | 'BANNED' | null; role: string | null };
}

export interface WpisWGrupie {
  id: string;
  type: string;
  title: string;
  body: string;
  imageFileIds: string[];
  authorName: string;
  commentsCount: number;
  viewerReacted: boolean;
  viewerBookmarked: boolean;
  pinned: boolean;
  createdAt: string;
}

export const getGrupa = cache((id: string) =>
  serverApiStatus<SzczegolyGrupy>(`/groups/${encodeURIComponent(id)}`),
);

// Wpisy i pytania czyta i strona, i jej metadane (pusta lista = noindex); cache() robi z tego jedno zapytanie.
export const getWpisyGrupy = cache((id: string, pokaz: number) =>
  okno<WpisWGrupie>(`/groups/${encodeURIComponent(id)}/feed`, 'posts', pokaz),
);
export const getPytaniaGrupy = cache((id: string, pokaz: number) =>
  okno<WatekWiersz>(`/groups/${encodeURIComponent(id)}/threads`, 'threads', pokaz),
);

/** Grupa albo 404; przy awarii API rzuca (error.tsx), żeby nie udawać, że grupy nie ma. */
export async function wymagajGrupy(id: string) {
  const { status, data } = await getGrupa(id);
  if (status === 404 || status === 400) notFound();
  if (!data) throw new Error('grupa: API nie odpowiada');
  return data;
}

export function RamaGrupy({
  dane,
  widz,
  zakladka,
  akcje,
  children,
}: {
  dane: SzczegolyGrupy;
  widz: WidzP2;
  zakladka: 'wpisy' | 'pytania';
  /** Dodatkowy przycisk obok dołączania (np. „Zadaj pytanie”). */
  akcje?: ReactNode;
  children: ReactNode;
}) {
  const { group: g, viewer } = dane;
  const baza = `/grupy/${g.id}`;
  return (
    <Rama
      aktywny="pytania"
      ja={widz.rama}
      sp="sp-dwie"
      boczna={
        <Bok>
          <SkadPunkt />
          <KartaTematowP2 widz={widz} akt={tematZ(widz, g.name)} />
        </Bok>
      }
    >
      <div className="sp-kol">
        <div className="sp-kol-l">
          <div className="sp-ggl">
            <Link className="rn-wstecz" href="/grupy">
              <Ico n="arrow-left" />
              Grupy
            </Link>
            <div className="w">
              <ZnakGrupy nazwa={g.name} branza={g.industry?.name} size={64} />
              <div>
                <h1>
                  {g.name}
                  {zakladka === 'pytania' ? (
                    <span className="sr"> — pytania i mentoring</span>
                  ) : null}
                </h1>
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
            </div>
            {g.description ? <p>{g.description}</p> : null}
            <div className="ak">
              {widz.ja ? (
                <Czlonek groupId={g.id} status={viewer.membershipStatus} />
              ) : (
                <Link className="vbtn glowny" href="/logowanie">
                  Zaloguj się, żeby dołączyć
                </Link>
              )}
              {akcje}
            </div>
          </div>
          <nav className="zakladki sp-zakl" data-przesuw aria-label="Zakładki grupy">
            <Link href={baza} aria-current={zakladka === 'wpisy' ? 'page' : undefined}>
              Wpisy
            </Link>
            <Link
              href={`${baza}/pytania`}
              aria-current={zakladka === 'pytania' ? 'page' : undefined}
            >
              Pytania
            </Link>
          </nav>
        </div>
        <div className="sp-kol-p">{children}</div>
      </div>
    </Rama>
  );
}
