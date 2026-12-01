import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import { MentionText } from '@/components/mention-text';
import type { QuotedPostView } from '@/components/quoted-post';
import { CytatP2 } from '@/components/v17/cytat';
import { Ico } from '@/components/v17/ico';
import { Komunikat } from '@/components/v17/karty';
import { Rama } from '@/components/v17/rama';
import {
  Bok,
  Bramka,
  KartaTematowP2,
  kiedy,
  kiedyKrotko,
  tematZ,
  loadWidz,
  zdjecie,
} from '@/components/v17/spolecznosc';
import {
  AkcjeKomentarza,
  DocenWpisu,
  Komentuj,
  WlasnyWpis,
  ZapiszP2,
  Zglos,
} from '@/components/v17/spolecznosc-akcje';
import { Udostepnij } from '@/components/v17/udostepnij';
import { Zdjecia } from '@/components/v17/wpis-spolecznosci';
import { Aw, Odznaka } from '@/components/v17/znaki';
import { obrazOg } from '@/lib/og-obraz';
import { serverApiStatus } from '@/lib/server-api';
import { plural } from '@/lib/v17';

interface Osoba {
  id: string;
  displayName: string;
  handle: string | null;
  avatarFileId: string | null;
  level: number;
}
interface Wpis {
  post: {
    id: string;
    body: string;
    createdAt: string;
    editedAt: string | null;
    author: Osoba;
    isOwn: boolean;
    viewerAppreciated: boolean;
    viewerBookmarked: boolean;
    imageFileIds: string[];
    quoted: QuotedPostView | null;
  };
  comments: Array<{
    id: string;
    parentId: string | null;
    body: string;
    deleted: boolean;
    createdAt: string;
    author: Osoba;
    isOwn: boolean;
  }>;
}

const getPost = cache((id: string) =>
  serverApiStatus<Wpis>(`/social/posts/${encodeURIComponent(id)}`),
);

const clip = (s: string, n = 155) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const { data } = await getPost(id);
  if (!data) return { title: 'Wpis nie znaleziony' };
  const title = `${data.post.author.displayName} — wpis | Leaders of Teams`;
  const description = clip(data.post.body);
  return {
    title,
    description,
    alternates: { canonical: `/wpisy/${id}` },
    openGraph: {
      type: 'article',
      title,
      description,
      url: `/wpisy/${id}`,
      images: obrazOg(`/wpisy/${id}`, 'Wpis w Leaders of Teams'),
    },
  };
}

const profil = (o: Osoba) => (o.handle ? `/profil/${o.handle}` : null);

export default async function WpisV17({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ status, data }, widz] = await Promise.all([getPost(id), loadWidz()]);
  if (status === 404 || status === 400) notFound();
  if (!data) throw new Error('wpis: API nie odpowiada');
  const { post, comments } = data;
  const au = post.author;
  const ja = widz.ja;
  const sciezka = `/social/posts/${post.id}/comments`;
  const ids = new Set(comments.map((c) => c.id));
  const korzenie = comments.filter((c) => !c.parentId || !ids.has(c.parentId));

  const komentarz = (c: Wpis['comments'][number], odpowiedzi: Wpis['comments'] = []) => {
    const href = profil(c.author);
    return (
      <div className="sp-kom" key={c.id}>
        <Aw
          name={c.author.displayName}
          size={36}
          ring
          level={c.author.level}
          src={zdjecie(c.author.avatarFileId)}
        />
        <div>
          <div className="kto">
            {href ? (
              <Link href={href}>
                <b>{c.author.displayName}</b>
              </Link>
            ) : (
              <b>{c.author.displayName}</b>
            )}
            {c.author.level ? <Odznaka level={c.author.level} /> : null}
            <span>· {kiedyKrotko(c.createdAt)}</span>
          </div>
          <p className={c.deleted ? 'usun' : undefined}>
            {c.deleted ? '[treść usunięta]' : <MentionText>{c.body}</MentionText>}
          </p>
          {ja && !c.deleted ? (
            <AkcjeKomentarza
              sciezka={sciezka}
              // Wątkowanie 1 poziom (ADR-010): odpowiedź na odpowiedź trafia pod ten sam komentarz nadrzędny.
              parentId={c.parentId ?? c.id}
              maks={2000}
              odpowiadaj
              usunSciezka={c.isOwn ? `/social/comments/${c.id}` : null}
            />
          ) : null}
          {odpowiedzi.length ? (
            <div className="sp-odpk">{odpowiedzi.map((o) => komentarz(o))}</div>
          ) : null}
        </div>
      </div>
    );
  };

  const profilAutora = profil(au);
  return (
    <Rama
      aktywny="feed"
      ja={widz.rama}
      sp="sp-watek"
      boczna={
        <Bok>
          <section className="karta sp-kautor">
            <div className="wnetrze">
              <Aw
                name={au.displayName}
                size={88}
                ring
                level={au.level}
                src={zdjecie(au.avatarFileId)}
              />
              <b>{au.displayName}</b>
              <Odznaka level={au.level} big />
              {profilAutora ? (
                <Link className="vbtn obrys" href={profilAutora}>
                  Zobacz profil
                </Link>
              ) : null}
            </div>
          </section>
          <KartaTematowP2 widz={widz} akt={tematZ(widz, post.body)} />
        </Bok>
      }
    >
      <div className="sp-det">
        <div className="sp-gl">
          <Link className="rn-wstecz" href="/feed">
            <Ico n="arrow-left" />
            Strumień
          </Link>
          <article className="sp-wpis">
            <h1 className="sr">Wpis: {au.displayName}</h1>
            <div className="sp-autor">
              <Aw
                name={au.displayName}
                size={48}
                ring
                level={au.level}
                src={zdjecie(au.avatarFileId)}
              />
              <div>
                <b>
                  {profilAutora ? (
                    <Link className="cel" href={profilAutora}>
                      {au.displayName}
                    </Link>
                  ) : (
                    au.displayName
                  )}
                </b>
                <small>
                  <Odznaka level={au.level} />{' '}
                  <span>
                    · {kiedy(post.createdAt)}
                    {post.editedAt ? ' · edytowano' : ''}
                  </span>
                </small>
              </div>
            </div>
            {post.body ? (
              <p>
                <MentionText>{post.body}</MentionText>
              </p>
            ) : null}
            {post.imageFileIds.length ? (
              <Zdjecia pliki={post.imageFileIds} autor={au.displayName} />
            ) : null}
            {post.quoted ? <CytatP2 cytat={post.quoted} /> : null}
            <div className="akcje sp-akcje-w">
              {ja ? (
                <>
                  <DocenWpisu postId={post.id} doceniony={post.viewerAppreciated} />
                  <Link
                    className="akcja"
                    href={`/feed?cytuj=${post.id}`}
                    aria-label="Podaj dalej"
                    title="Podaj dalej"
                  >
                    <Ico n="quotes" />
                    <span>Podaj dalej</span>
                  </Link>
                  <ZapiszP2 typ="SOCIAL_POST" id={post.id} zapisany={post.viewerBookmarked} />
                </>
              ) : null}
              <Udostepnij
                href={`/wpisy/${post.id}`}
                tytul={`Wpis ${au.displayName} — Leaders of Teams`}
                podpis={!ja}
              />
              {ja && !post.isOwn ? (
                <Zglos subjectType="SOCIAL_POST" subjectId={post.id} etykieta={false} />
              ) : null}
            </div>
            {post.isOwn ? (
              <WlasnyWpis
                sciezka={`/social/posts/${post.id}`}
                poUsunieciu="/feed"
                tresc={post.body}
                maks={600}
              />
            ) : null}
          </article>
        </div>
        <section className="sp-odpowiedzi" aria-labelledby="komn">
          <h2 id="komn">
            {comments.length
              ? `${comments.length} ${plural(comments.length, 'komentarz', 'komentarze', 'komentarzy')}`
              : 'Komentarze'}
            <small>od najstarszego</small>
          </h2>
          {ja ? (
            <Komentuj
              sciezka={sciezka}
              maks={2000}
              awatar={
                <Aw
                  name={ja.displayName}
                  size={36}
                  ring
                  level={ja.level}
                  src={zdjecie(ja.avatarFileId)}
                />
              }
            />
          ) : (
            <Bramka
              ikona="chat-teardrop-text"
              tytul="Dołącz do rozmowy"
              opis="Komentują zalogowani. Komentarz nie daje punktów."
            >
              <Link className="vbtn glowny" href="/logowanie">
                Zaloguj się
              </Link>
            </Bramka>
          )}
          {korzenie.length === 0 ? (
            <Komunikat
              ikona="chat-teardrop-text"
              tytul="Nikt jeszcze nie skomentował"
              opis={ja ? 'Napisz pierwszy komentarz.' : 'Zaloguj się, żeby zacząć rozmowę.'}
            />
          ) : (
            korzenie.map((c) =>
              komentarz(
                c,
                comments.filter((o) => o.parentId === c.id),
              ),
            )
          )}
        </section>
      </div>
    </Rama>
  );
}
