import type { Metadata } from 'next';
import Link from 'next/link';

import { MentionText } from '@/components/mention-text';
import { RamaGrupy, getGrupa, getWpisyGrupy, wymagajGrupy } from '@/components/v17/grupa';
import type { WpisWGrupie as Post } from '@/components/v17/grupa';
import { Ico } from '@/components/v17/ico';
import { Komunikat } from '@/components/v17/karty';
import { Wiecej, kiedy, loadWidz, okienko, zdjecie } from '@/components/v17/spolecznosc';
import { DocenWGrupie, Moderacja, NowyWpis, ZapiszP2 } from '@/components/v17/spolecznosc-akcje';
import type { Prosba, Skladnik } from '@/components/v17/spolecznosc-akcje';
import { Zdjecia } from '@/components/v17/wpis-spolecznosci';
import { Aw } from '@/components/v17/znaki';
import { PUSTA_LISTA, bezWpisow } from '@/lib/indeksowanie';
import { POST_TYPE_LABELS } from '@/lib/labels';
import { obrazOg } from '@/lib/og-obraz';
import { serverApi } from '@/lib/server-api';
import { plural } from '@/lib/v17';

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const { id } = await params;
  const { pokaz } = okienko((await searchParams).pokaz);
  const [{ data }, wpisy] = await Promise.all([getGrupa(id), getWpisyGrupy(id, pokaz)]);
  if (!data) return { title: 'Grupa nie znaleziona' };
  const g = data.group;
  const title = `${g.name} — grupa branżowa | Leaders of Teams`;
  const description = (
    g.description ?? `Grupa branżowa ${g.name}: dyskusje, case studies i mentoring (Q&A) Liderów.`
  ).slice(0, 155);
  return {
    title,
    description,
    alternates: { canonical: `/grupy/${id}` },
    ...(bezWpisow(wpisy) ? { robots: PUSTA_LISTA } : {}),
    openGraph: {
      type: 'website',
      title,
      description,
      url: `/grupy/${id}`,
      images: obrazOg(`/grupy/${id}`, 'Grupa branżowa — Leaders of Teams'),
    },
  };
}

function WpisGrupy({
  post,
  groupId,
  czlonek,
  zalogowany,
}: {
  post: Post;
  groupId: string;
  czlonek: boolean;
  zalogowany: boolean;
}) {
  const href = `/grupy/${groupId}/post/${post.id}`;
  const ile = `${post.commentsCount} ${plural(post.commentsCount, 'komentarz', 'komentarze', 'komentarzy')}`;
  return (
    <article className="sp-post">
      <Aw name={post.authorName} size={40} />
      <div>
        <div className="kto">
          <b>{post.authorName}</b>
          <span>· {kiedy(post.createdAt)}</span>
        </div>
        <div className="sp-etyk">
          {post.pinned ? (
            <span className="sp-st">
              <Ico n="push-pin" />
              Przypięty
            </span>
          ) : null}
          <span className="temat">{POST_TYPE_LABELS[post.type] ?? post.type}</span>
        </div>
        <h2>
          <Link href={href}>{post.title}</Link>
        </h2>
        <p>
          <MentionText>
            {post.body.length > 280 ? `${post.body.slice(0, 280)}…` : post.body}
          </MentionText>
        </p>
        {post.imageFileIds?.length ? (
          <Zdjecia pliki={post.imageFileIds} autor={post.authorName} />
        ) : null}
        <div className="akcje">
          {czlonek ? <DocenWGrupie postId={post.id} doceniony={post.viewerReacted} /> : null}
          <Link className="akcja" href={href} aria-label={ile} title={ile}>
            <Ico n="chat-teardrop" />
            <span>{ile}</span>
          </Link>
          {zalogowany ? (
            <ZapiszP2 typ="POST" id={post.id} zapisany={post.viewerBookmarked} />
          ) : null}
        </div>
      </div>
    </article>
  );
}

export default async function GrupaV17({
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
  const { group, viewer } = dane;
  const moderator = viewer.role === 'MODERATOR' && viewer.membershipStatus === 'ACTIVE';
  const [widz, lista, prosby, sklad] = await Promise.all([
    loadWidz(),
    getWpisyGrupy(id, pokaz),
    // Skład i prośby widzi WYŁĄCZNIE moderator — publiczna lista nazwisk to dane o ludziach.
    moderator ? serverApi<{ pending: Prosba[] }>(`/groups/${group.id}/members/pending`) : null,
    moderator ? serverApi<{ members: Skladnik[] }>(`/groups/${group.id}/members`) : null,
  ]);
  if (lista.blad && lista.rows.length === 0) throw new Error('wpisy grupy: API nie odpowiada');
  const przypiety = (lista.pierwsza?.pinned ?? null) as Post | null;
  const czlonek = viewer.membershipStatus === 'ACTIVE';
  const ja = widz.ja;
  const karta = (p: Post) => (
    <WpisGrupy key={p.id} post={p} groupId={group.id} czlonek={czlonek} zalogowany={Boolean(ja)} />
  );
  const awatar = (name: string) => <Aw name={name} size={36} />;

  return (
    <RamaGrupy dane={dane} widz={widz} zakladka="wpisy">
      {moderator && (prosby?.pending.length || sklad?.members.length) ? (
        <Moderacja
          prosby={(prosby?.pending ?? []).map((p) => ({ ...p, awatar: awatar(p.displayName) }))}
          sklad={(sklad?.members ?? []).map((m) => ({ ...m, awatar: awatar(m.displayName) }))}
        />
      ) : null}
      {/* Przypięte STOI NAD kompozytorem: „zacznij tutaj” ma być przeczytane przed pisaniem. */}
      {przypiety ? karta(przypiety) : null}
      {czlonek && ja ? (
        <NowyWpis
          groupId={group.id}
          awatar={<Aw name={ja.displayName} size={40} src={zdjecie(ja.avatarFileId)} />}
        />
      ) : null}
      {lista.rows.length > 0 ? (
        <>
          <div className="sp-lista">{lista.rows.map(karta)}</div>
          {lista.wiecej ? (
            <Wiecej href={dalej ? `/grupy/${group.id}?pokaz=${dalej}` : null} />
          ) : null}
        </>
      ) : (
        <Komunikat
          ikona="chat-teardrop-text"
          tytul={
            przypiety
              ? 'Poza przypiętym wpisem nie ma tu nic nowego'
              : 'W tej grupie nie ma jeszcze wpisów'
          }
          opis={czlonek ? 'Napisz pierwszy wpis.' : 'Pierwszy wpis mogą dodać członkowie grupy.'}
        />
      )}
    </RamaGrupy>
  );
}
