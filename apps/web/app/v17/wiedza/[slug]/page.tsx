// /wiedza/[slug] (24.12, ADR-012 — część darmowa): poradnik do czytania bez konta.
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import { JsonLd } from '@/components/json-ld';
import { Ico } from '@/components/v17/ico';
import { Rama } from '@/components/v17/rama';
import { Bok, loadWidz } from '@/components/v17/spolecznosc';
import { Zglos } from '@/components/v17/spolecznosc-akcje';
import {
  BokAutora,
  CzesciPoradnika,
  KartaAutora,
  WierszPoradnika,
  dzien,
  zdjecieAutora,
} from '@/components/v17/wiedza';
import { Aw, Odznaka } from '@/components/v17/znaki';
import { hubBreadcrumbs } from '@/lib/hub';
import { guideJsonLd } from '@/lib/jsonld';
import { minutyCzytania } from '@/lib/poradniki';
import type { Poradnik, PoradnikWiersz } from '@/lib/poradniki';
import { serverApi, serverApiStatus } from '@/lib/server-api';

type Params = Promise<{ slug: string }>;

const getGuide = cache((slug: string) =>
  serverApiStatus<{ guide: Poradnik }>(`/guides/slug/${encodeURIComponent(slug)}`),
);

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const guide = (await getGuide(slug)).data?.guide;
  if (!guide) return { title: 'Poradnik nie znaleziony' };
  const description =
    guide.summary.length > 155 ? `${guide.summary.slice(0, 154).trimEnd()}…` : guide.summary;
  return {
    title: `${guide.title} | Leaders of Teams`,
    description,
    alternates: { canonical: `/wiedza/${slug}` },
    openGraph: { type: 'article', title: guide.title, description, url: `/wiedza/${slug}` },
  };
}

export default async function PoradnikV17({ params }: { params: Params }) {
  const { slug } = await params;
  const [{ status, data }, widz] = await Promise.all([getGuide(slug), loadWidz()]);
  if (status === 404 || status === 400) notFound();
  if (!data) throw new Error('poradnik: API nie odpowiada');
  const g = data.guide;
  const inne = (
    (
      await serverApi<{ guides: PoradnikWiersz[] }>(
        `/guides?authorUserId=${g.author.userId}&limit=4`,
      )
    )?.guides ?? []
  )
    .filter((x) => x.id !== g.id)
    .slice(0, 3);
  const wlasny = widz.ja?.id === g.author.userId;
  const min = minutyCzytania(g.lessons);
  // Data zmiany ma znaczenie w poradniku (przepisy, ceny), ale poprawka z tego samego dnia to nie „aktualizacja”.
  const zmieniony =
    g.publishedAt && Date.parse(g.updatedAt) - Date.parse(g.publishedAt) > 86_400_000
      ? g.updatedAt
      : null;

  return (
    <Rama
      aktywny="wiedza"
      ja={widz.rama}
      sp="sp-wiedza"
      boczna={
        <Bok>
          <BokAutora a={g.author} wlasny={wlasny} />
        </Bok>
      }
    >
      <JsonLd
        data={hubBreadcrumbs([
          { name: 'Poradniki Liderów', path: '/wiedza' },
          { name: g.title, path: `/wiedza/${g.slug}` },
        ])}
      />
      <JsonLd data={guideJsonLd(g)} />
      <div className="wd-det">
        <Link className="rn-wstecz" href="/wiedza">
          <Ico n="arrow-left" />
          Poradniki
        </Link>
        <article className="wd-art">
          <header>
            {g.industry ? (
              <Link className="wd-branza" href={`/wiedza?branza=${g.industry.slug}`} rel="nofollow">
                {g.industry.name}
              </Link>
            ) : null}
            <h1>{g.title}</h1>
            <p className="wd-lead">{g.summary}</p>
            <div className="wd-podpis">
              <Aw
                name={g.author.displayName}
                size={40}
                src={zdjecieAutora(g.author.avatarFileId)}
              />
              <div>
                <b>{g.author.displayName}</b>
                {g.author.level > 0 ? <Odznaka level={g.author.level} /> : null}
                <small>
                  {[
                    g.publishedAt ? dzien(g.publishedAt) : null,
                    zmieniony ? `zmieniony ${dzien(zmieniony)}` : null,
                    `ok. ${min} min czytania`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
              </div>
              {wlasny ? (
                <Link className="vbtn obrys maly" href={`/panel/wiedza/${g.id}`}>
                  <Ico n="pencil-simple" />
                  Edytuj
                </Link>
              ) : null}
            </div>
          </header>
          {g.lessons.length > 2 ? (
            <nav className="wd-spis" aria-labelledby="wd-spis">
              <h2 id="wd-spis">W tym poradniku</h2>
              <ol>
                {g.lessons.map((c, i) => (
                  <li key={c.id}>
                    <a href={`#czesc-${i + 1}`}>{c.title}</a>
                  </li>
                ))}
              </ol>
            </nav>
          ) : null}
          <CzesciPoradnika czesci={g.lessons} />
        </article>
        <KartaAutora a={g.author} wlasny={wlasny} />
        {widz.ja && !wlasny ? (
          <div className="wd-zglos">
            <Zglos subjectType="GUIDE" subjectId={g.id} />
          </div>
        ) : null}
        {inne.length ? (
          <section className="wd-inne" aria-labelledby="wd-inne">
            <h2 id="wd-inne">Inne poradniki tego autora</h2>
            <div className="wd-lista">
              {inne.map((x) => (
                <WierszPoradnika key={x.id} p={x} bezAutora />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </Rama>
  );
}
