// Klocki ekranów „Wiedza” (24.12, ADR-012 — część darmowa). Bez hooków: działają na serwerze i w podglądzie moderatora.
// ADR-010: chronologia, żadnych ocen, polubień ani liczby czytelników. ADR-004: poradnik nie daje punktów.
import Link from 'next/link';
import type { ReactNode } from 'react';

import { fileVariantUrl } from '@lot/contracts';

import { bloki } from '@/lib/poradniki';
import type { AutorPoradnika, Czesc, PoradnikWiersz } from '@/lib/poradniki';
import { plural } from '@/lib/v17';

import { Ico } from './ico';
import { Aw, Odznaka } from './znaki';

export const zdjecieAutora = (id: string | null) => (id ? `/api/v1/files/${id}/thumb` : null);
export const ileCzesci = (n: number) => `${n} ${plural(n, 'część', 'części', 'części')}`;
export const dzien = (iso: string) =>
  new Date(iso).toLocaleDateString('pl-PL', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Warsaw',
  });

/** Dowód stojący za autorem: tylko to, co przyznały firmy. Bez ocen nie ma czego pokazywać. */
export function dowodAutora(a: AutorPoradnika): string | null {
  if (!a.reviewCount) return null;
  const s = (a.averageRating ?? 0).toFixed(1).replace('.', ',');
  return `${s} z 5 · ${a.reviewCount} ${plural(a.reviewCount, 'ocena', 'oceny', 'ocen')} od firm`;
}

export function WierszPoradnika({
  p,
  bezAutora = false,
}: {
  p: PoradnikWiersz;
  bezAutora?: boolean;
}) {
  return (
    <article className="wd-w">
      <h2>
        <Link href={`/wiedza/${p.slug}`}>{p.title}</Link>
      </h2>
      <p>{p.summary}</p>
      <div className="wd-meta">
        {bezAutora ? null : (
          <span className="wd-kto">
            <Aw name={p.author.displayName} size={28} src={zdjecieAutora(p.author.avatarFileId)} />
            <b>{p.author.displayName}</b>
            {p.author.level > 0 ? <Odznaka level={p.author.level} /> : null}
          </span>
        )}
        <span>
          {[p.industry?.name, ileCzesci(p.lessonCount), p.publishedAt ? dzien(p.publishedAt) : null]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </div>
    </article>
  );
}

// Adres w tekście staje się linkiem; `ugc nofollow` — poradnik nie jest miejscem na kupowanie pozycji w Google.
function zLinkami(t: string): ReactNode[] {
  return t.split(/(https?:\/\/[^\s<>()]+[^\s<>().,;:!?])/g).map((k, i) =>
    i % 2 ? (
      <a key={i} href={k} rel="ugc nofollow noopener" target="_blank">
        {k.replace(/^https?:\/\/(www\.)?/, '')}
      </a>
    ) : (
      k
    ),
  );
}

export function TrescPoradnika({
  tekst,
  zdjecia,
  tytul,
}: {
  tekst: string;
  zdjecia: string[];
  tytul: string;
}) {
  return (
    <>
      {bloki(tekst).map((b, i) =>
        b.typ === 'akapit' ? (
          <p className="pre-wrap" key={i}>
            {zLinkami(b.tekst)}
          </p>
        ) : b.numery ? (
          <ol key={i}>
            {b.punkty.map((x, j) => (
              <li key={j}>{zLinkami(x)}</li>
            ))}
          </ol>
        ) : (
          <ul key={i}>
            {b.punkty.map((x, j) => (
              <li key={j}>{zLinkami(x)}</li>
            ))}
          </ul>
        ),
      )}
      {zdjecia.length ? (
        <div className={`wd-zdj${zdjecia.length === 1 ? ' jedno' : ''}`}>
          {zdjecia.map((id, i) => (
            <a key={id} href={fileVariantUrl(id, 'full')} target="_blank" rel="noopener">
              <img
                src={fileVariantUrl(id, 'full')}
                alt={`${tytul} — zdjęcie ${i + 1}`}
                loading="lazy"
              />
            </a>
          ))}
        </div>
      ) : null}
    </>
  );
}

export function CzesciPoradnika({ czesci }: { czesci: Czesc[] }) {
  return (
    <>
      {czesci.map((c, i) => (
        <section
          className="wd-czesc"
          id={`czesc-${i + 1}`}
          key={c.id}
          aria-labelledby={`c-${c.id}`}
        >
          <h2 id={`c-${c.id}`}>
            {czesci.length > 1 ? <span className="nr">{i + 1}</span> : null}
            {c.title}
          </h2>
          <TrescPoradnika tekst={c.body} zdjecia={c.images} tytul={c.title} />
        </section>
      ))}
    </>
  );
}

/** Autor w prawej kolumnie: czytelnik to często klient, więc zamiast zasad punktacji widzi, kto to napisał. */
export function BokAutora({ a, wlasny }: { a: AutorPoradnika; wlasny: boolean }) {
  const profil = a.handle ? `/profil/${a.handle}` : a.profileId ? `/liderzy/${a.profileId}` : null;
  const dowod = dowodAutora(a);
  return (
    <section className="karta mj-bok-karta" aria-labelledby="wd-bok">
      <header>
        <h2 id="wd-bok">Kto to napisał</h2>
      </header>
      <div className="wnetrze">
        <div className="mj-kto">
          <Aw name={a.displayName} size={44} src={zdjecieAutora(a.avatarFileId)} />
          <span>
            <b>{a.displayName}</b>
            {a.level > 0 ? <Odznaka level={a.level} /> : null}
          </span>
        </div>
        {dowod ? <p>{dowod}</p> : null}
        {profil ? (
          <Link className="vbtn obrys" href={profil}>
            <Ico n="user-circle" />
            {wlasny ? 'Twój profil publiczny' : 'Realizacje i oceny'}
          </Link>
        ) : null}
      </div>
    </section>
  );
}

/** Zasady działu w prawej kolumnie listy. */
export const JakPowstaje = () => (
  <section className="karta mj-bok-karta" aria-labelledby="wd-jak">
    <header>
      <h2 id="wd-jak">Skąd te poradniki</h2>
    </header>
    <div className="wnetrze">
      <p>
        Piszą je Liderzy z Portalu, pod własnym nazwiskiem. Kto zdobył pierwszy szczebel Drabinki,
        publikuje sam. Pozostałe teksty najpierw czyta moderator.
      </p>
      <p>Najnowsze są na górze. Nikt nie może zapłacić za wyższe miejsce.</p>
      <p>Poradnik nie daje punktów. Szczebel rośnie tylko za ocenioną pracę i uznane odpowiedzi.</p>
    </div>
  </section>
);

/** Karta autora pod poradnikiem: przejście od „umie to wytłumaczyć” do „niech to zrobi u mnie”. */
export function KartaAutora({ a, wlasny }: { a: AutorPoradnika; wlasny: boolean }) {
  const profil = a.handle ? `/profil/${a.handle}` : a.profileId ? `/liderzy/${a.profileId}` : null;
  const dowod = dowodAutora(a);
  return (
    <section className="wd-autor" aria-labelledby="wd-autor">
      <Aw
        name={a.displayName}
        size={56}
        ring={a.level > 0}
        level={a.level}
        src={zdjecieAutora(a.avatarFileId)}
      />
      <div>
        <h2 id="wd-autor">{profil ? <Link href={profil}>{a.displayName}</Link> : a.displayName}</h2>
        <p>
          {a.level > 0 ? <Odznaka level={a.level} /> : null}
          {dowod ? <span>{dowod}</span> : null}
        </p>
      </div>
      {wlasny ? null : a.profileId ? (
        <Link className="vbtn glowny" href={`/zlecenia/nowe?lider=${a.profileId}`}>
          <Ico n="paper-plane-tilt" />
          Zaproś autora do zlecenia
        </Link>
      ) : null}
    </section>
  );
}
