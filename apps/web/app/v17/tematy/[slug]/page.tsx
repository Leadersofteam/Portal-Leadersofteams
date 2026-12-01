import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import { MentionText } from '@/components/mention-text';
import { Ico } from '@/components/v17/ico';
import { Komunikat } from '@/components/v17/karty';
import { Rama } from '@/components/v17/rama';
import {
  Bok,
  KartaMojej,
  KartaTematowP2,
  NaglowekP2,
  ZnakGrupy,
  kiedy,
  loadWidz,
  zdjecie,
} from '@/components/v17/spolecznosc';
import { Aw, Odznaka } from '@/components/v17/znaki';
import { serverApiStatus } from '@/lib/server-api';

interface Temat {
  topic: { name: string; slug: string };
  items: Array<{
    kind: 'social' | 'group';
    id: string;
    title: string | null;
    body: string;
    createdAt: string;
    groupId: string | null;
    groupName: string | null;
    author: {
      id: string;
      displayName: string;
      handle: string | null;
      avatarFileId: string | null;
      level: number;
    };
  }>;
}

const getTemat = cache((slug: string) =>
  serverApiStatus<Temat>(`/topics/${encodeURIComponent(slug)}`),
);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { data } = await getTemat(slug);
  const name = data?.topic.name ?? slug;
  return {
    title: `#${name} — Leaders of Teams`,
    description: `Rozmowy Liderów oznaczone tematem #${name} na Leaders of Teams.`,
    alternates: { canonical: `/tematy/${data?.topic.slug ?? slug}` },
  };
}

// Chronologicznie, bez rankingu (ADR-010): wpisy portalowe i wpisy w grupach to jedna rozmowa.
export default async function TematV17({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [{ status, data }, widz] = await Promise.all([getTemat(slug), loadWidz()]);
  if (status === 404 || status === 400) notFound();
  if (!data) throw new Error('temat: API nie odpowiada');
  const nazwa = data.topic.name;
  // Bieżący temat zawsze jest na liście i zaznaczony, także gdy nie należy do popularnych.
  const tematy = widz.tematy.some((x) => x.slug === data.topic.slug)
    ? widz.tematy
    : [data.topic, ...widz.tematy.slice(0, 6)];

  return (
    <Rama
      aktywny="feed"
      ja={widz.rama}
      sp="sp-dwie"
      boczna={
        <Bok>
          <KartaMojej widz={widz} />
          <KartaTematowP2 widz={{ ...widz, tematy }} akt={data.topic.slug} />
        </Bok>
      }
    >
      <NaglowekP2 tytul={`# ${nazwa}`} />
      <div className="sp-wstep sp-temat">
        <p>Wpisy i dyskusje w grupach z tym tematem, od najnowszych.</p>
      </div>
      {tematy.length ? (
        <nav className="filtry sp-tematy-tel" data-przesuw aria-label="Inne tematy">
          {tematy.map((t) => (
            <Link
              key={t.slug}
              className="filtr"
              href={`/tematy/${t.slug}`}
              aria-current={t.slug === data.topic.slug ? 'page' : undefined}
            >
              # {t.name}
            </Link>
          ))}
        </nav>
      ) : null}
      {data.items.length === 0 ? (
        <Komunikat
          ikona="hash"
          tytul="Nikt jeszcze nie użył tego tematu"
          opis={`Dodaj #${nazwa} we wpisie, a pojawi się tutaj.`}
        >
          <Link className="vbtn obrys" href="/feed">
            Wróć do strumienia
          </Link>
        </Komunikat>
      ) : (
        <div className="sp-lista">
          {data.items.map((it) => {
            const a = it.author;
            const grupowy = it.kind === 'group';
            const href = grupowy ? `/grupy/${it.groupId}/post/${it.id}` : `/wpisy/${it.id}`;
            const tekst = it.body.length > 600 ? `${it.body.slice(0, 600)}…` : it.body;
            return (
              <article className="sp-post" key={`${it.kind}-${it.id}`}>
                <Aw
                  name={a.displayName}
                  size={40}
                  ring
                  level={a.level}
                  src={zdjecie(a.avatarFileId)}
                />
                <div>
                  <div className="kto">
                    {a.handle ? (
                      <Link href={`/profil/${a.handle}`}>
                        <b>{a.displayName}</b>
                      </Link>
                    ) : (
                      <b>{a.displayName}</b>
                    )}
                    {a.level ? <Odznaka level={a.level} /> : null}
                    <span>· {kiedy(it.createdAt)}</span>
                  </div>
                  {grupowy ? (
                    <>
                      <Link className="sp-grupa" href={`/grupy/${it.groupId}`}>
                        <ZnakGrupy nazwa={it.groupName ?? 'Grupa'} size={24} />
                        {it.groupName ?? 'Grupa'}
                      </Link>
                      {it.title ? (
                        <h2>
                          <Link href={href}>{it.title}</Link>
                        </h2>
                      ) : null}
                    </>
                  ) : null}
                  <p className={grupowy ? undefined : 'duza'}>
                    <MentionText>{tekst}</MentionText>
                  </p>
                  <div className="akcje">
                    <Link className="akcja" href={href}>
                      <Ico n="arrow-square-out" />
                      <span>{grupowy ? 'Otwórz dyskusję' : 'Otwórz wpis'}</span>
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </Rama>
  );
}
