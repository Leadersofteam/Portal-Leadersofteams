import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import { MentionText } from '@/components/mention-text';
import { getGrupa } from '@/components/v17/grupa';
import { Ico } from '@/components/v17/ico';
import { Komunikat } from '@/components/v17/karty';
import { Rama } from '@/components/v17/rama';
import {
  Bok,
  Bramka,
  KartaTematowP2,
  ZnakGrupy,
  kiedyKrotko,
  tematZ,
  loadWidz,
  zdjecie,
} from '@/components/v17/spolecznosc';
import {
  AkcjeKomentarza,
  Czlonek,
  DocenWGrupie,
  Komentuj,
  NarzedziaModeratora,
  WlasnyWpis,
  ZapiszP2,
  Zglos,
} from '@/components/v17/spolecznosc-akcje';
import { Zdjecia } from '@/components/v17/wpis-spolecznosci';
import { Aw } from '@/components/v17/znaki';
import { POST_TYPE_LABELS } from '@/lib/labels';
import { serverApiStatus } from '@/lib/server-api';
import { ddmm, plural } from '@/lib/v17';

interface Dane {
  post: {
    id: string;
    groupId: string;
    type: string;
    title: string;
    body: string;
    imageFileIds: string[];
    authorName: string;
    viewerReacted: boolean;
    viewerBookmarked: boolean;
    pinned: boolean;
    viewerIsGroupModerator: boolean;
    isOwn: boolean;
    editedAt: string | null;
    createdAt: string;
  };
  comments: Array<{
    id: string;
    parentId: string | null;
    body: string;
    authorName: string;
    isOwn: boolean;
    deletedAt: string | null;
    createdAt: string;
  }>;
}

const getWpis = cache((postId: string) =>
  serverApiStatus<Dane>(`/posts/${encodeURIComponent(postId)}`),
);

// Adres z danych, nie z parametrów: ekran otwiera wpis także pod identyfikatorem innej grupy.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string; postId: string }>;
}): Promise<Metadata> {
  const post = (await getWpis((await params).postId)).data?.post;
  return post ? { alternates: { canonical: `/grupy/${post.groupId}/post/${post.id}` } } : {};
}

export default async function WpisGrupyV17({
  params,
}: {
  params: Promise<{ id: string; postId: string }>;
}) {
  const { id, postId } = await params;
  const [{ status, data }, grupaRes, widz] = await Promise.all([
    getWpis(postId),
    getGrupa(id),
    loadWidz(),
  ]);
  if (status === 404 || status === 400) notFound();
  if (!data) throw new Error('wpis w grupie: API nie odpowiada');
  const { post, comments } = data;
  const grupa = grupaRes.data;
  const ja = widz.ja;
  const czlonkostwo = grupa?.viewer.membershipStatus ?? null;
  const czlonek = czlonkostwo === 'ACTIVE';
  const nazwa = grupa?.group.name ?? 'Grupa';
  const sciezka = `/posts/${post.id}/comments`;
  const ids = new Set(comments.map((c) => c.id));
  const korzenie = comments.filter((c) => !c.parentId || !ids.has(c.parentId));

  const komentarz = (c: Dane['comments'][number], odpowiedzi: Dane['comments'] = []) => (
    <div className="sp-kom" key={c.id}>
      <Aw name={c.authorName} size={36} />
      <div>
        <div className="kto">
          <b>{c.authorName}</b>
          <span>· {kiedyKrotko(c.createdAt)}</span>
        </div>
        <p className={c.deletedAt ? 'usun' : 'pre-wrap'}>
          {c.deletedAt ? '[treść usunięta]' : <MentionText>{c.body}</MentionText>}
        </p>
        {czlonek && !c.deletedAt ? (
          <AkcjeKomentarza
            sciezka={sciezka}
            // API: jeden poziom zagłębienia — odpowiedź na odpowiedź trafia pod komentarz nadrzędny.
            parentId={c.parentId ?? c.id}
            maks={5000}
            odpowiadaj
            usunSciezka={c.isOwn ? `/comments/${c.id}` : null}
          />
        ) : null}
        {odpowiedzi.length ? (
          <div className="sp-odpk">{odpowiedzi.map((o) => komentarz(o))}</div>
        ) : null}
      </div>
    </div>
  );

  const moderuje = post.viewerIsGroupModerator ? (
    <NarzedziaModeratora postId={post.id} przypiety={post.pinned} mozeUkryc={!post.isOwn} />
  ) : null;

  return (
    <Rama
      aktywny="pytania"
      ja={widz.rama}
      sp="sp-watek"
      boczna={
        <Bok>
          <KartaTematowP2 widz={widz} akt={tematZ(widz, nazwa)} />
        </Bok>
      }
    >
      <div className="sp-det">
        <div className="sp-gl">
          <Link className="rn-wstecz" href={`/grupy/${post.groupId}`}>
            <Ico n="arrow-left" />
            Wpisy grupy
          </Link>
          <article className="sp-wpis">
            <Link className="sp-grupa" href={`/grupy/${post.groupId}`}>
              <ZnakGrupy nazwa={nazwa} branza={grupa?.group.industry?.name} size={28} />
              {nazwa}
            </Link>
            <div className="sp-etyk">
              <span className="temat">{POST_TYPE_LABELS[post.type] ?? post.type}</span>
              {post.pinned ? (
                <span className="sp-st">
                  <Ico n="push-pin" />
                  Przypięty
                </span>
              ) : null}
            </div>
            <h1>{post.title}</h1>
            <div className="sp-autor">
              <Aw name={post.authorName} size={40} />
              <div>
                <b>{post.authorName}</b>
                <small>
                  {ddmm(post.createdAt)}
                  {post.editedAt ? ' · edytowano' : ''}
                </small>
              </div>
            </div>
            <p className="pre-wrap">
              <MentionText>{post.body}</MentionText>
            </p>
            {post.imageFileIds?.length ? (
              <Zdjecia pliki={post.imageFileIds} autor={post.authorName} />
            ) : null}
            <div className="akcje sp-akcje-w">
              {czlonek ? <DocenWGrupie postId={post.id} doceniony={post.viewerReacted} /> : null}
              {ja ? <ZapiszP2 typ="POST" id={post.id} zapisany={post.viewerBookmarked} /> : null}
              {ja && !post.isOwn ? (
                <Zglos subjectType="POST" subjectId={post.id} etykieta={false} />
              ) : null}
            </div>
            {post.isOwn ? (
              <WlasnyWpis
                sciezka={`/posts/${post.id}`}
                poUsunieciu={`/grupy/${post.groupId}`}
                tytul={post.title}
                tresc={post.body}
                maks={20000}
              />
            ) : null}
            {moderuje}
          </article>
        </div>
        <section className="sp-odpowiedzi" aria-labelledby="komn">
          <h2 id="komn">
            {comments.length
              ? `${comments.length} ${plural(comments.length, 'komentarz', 'komentarze', 'komentarzy')}`
              : 'Komentarze'}
            <small>od najstarszego</small>
          </h2>
          {czlonek && ja ? (
            <Komentuj
              sciezka={sciezka}
              maks={5000}
              awatar={<Aw name={ja.displayName} size={36} src={zdjecie(ja.avatarFileId)} />}
            />
          ) : ja ? (
            <Bramka
              ikona="users-three"
              tytul="Komentują członkowie grupy"
              opis={
                czlonkostwo === 'BANNED' || czlonkostwo === 'PENDING'
                  ? 'Komentują przyjęci członkowie grupy. Komentarz nie daje punktów.'
                  : grupa?.group.type === 'MODERATED'
                    ? `„${nazwa}” to grupa moderowana. Komentarz nie daje punktów.`
                    : `„${nazwa}” to grupa otwarta. Komentarz nie daje punktów.`
              }
            >
              <Czlonek groupId={post.groupId} status={czlonkostwo} />
            </Bramka>
          ) : (
            <Bramka
              ikona="chat-teardrop-text"
              tytul="Dołącz do rozmowy"
              opis="Komentują członkowie grupy. Zaloguj się i dołącz."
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
              opis={
                czlonek
                  ? 'Napisz pierwszy komentarz.'
                  : ja
                    ? 'Dołącz do grupy, żeby zacząć rozmowę.'
                    : 'Zaloguj się, żeby zacząć rozmowę.'
              }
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
