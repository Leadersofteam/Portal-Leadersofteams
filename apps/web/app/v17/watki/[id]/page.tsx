import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import { JsonLd } from '@/components/json-ld';
import { Ico } from '@/components/v17/ico';
import { Komunikat } from '@/components/v17/karty';
import { Rama } from '@/components/v17/rama';
import {
  Bok,
  Bramka,
  KartaTematowP2,
  PasekPunktu,
  SkadPunkt,
  Status,
  ZnakGrupy,
  kiedy,
  loadWidz,
  odpowiedziEtykieta,
  tematZ,
} from '@/components/v17/spolecznosc';
import { Czlonek, Glos, OdpowiedzWatek, Uznaj, Zglos } from '@/components/v17/spolecznosc-akcje';
import { Aw } from '@/components/v17/znaki';
import { threadQaJsonLd } from '@/lib/jsonld';
import { FIRST_POINT } from '@/lib/levels';
import { serverApi, serverApiStatus } from '@/lib/server-api';
import { ddmm } from '@/lib/v17';

interface Odp {
  id: string;
  body: string;
  authorName: string;
  isAccepted: boolean;
  votesCount: number;
  viewerVoted: boolean;
  isOwn: boolean;
  createdAt: string;
}
interface Watek {
  thread: {
    id: string;
    groupId: string;
    title: string;
    body: string;
    status: string;
    authorUserId: string;
    authorName: string;
    acceptedAnswerId: string | null;
    createdAt: string;
  };
  answers: Odp[];
}
interface Grupa {
  group: { id: string; name: string; type: string; industry: { name: string } | null };
  viewer: { membershipStatus: 'ACTIVE' | 'PENDING' | 'BANNED' | null };
}

const getThread = cache((id: string) =>
  serverApiStatus<Watek>(`/threads/${encodeURIComponent(id)}`),
);

const clip = (s: string, n = 155) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const { data } = await getThread(id);
  if (!data) return { title: 'Wątek nie znaleziony' };
  const title = `${data.thread.title} | Q&A Leaders of Teams`;
  const description = clip(data.thread.body);
  return {
    title,
    description,
    alternates: { canonical: `/watki/${id}` },
    // Obraz OG generuje trasa starego widoku (middleware jej nie przepisuje, a /v17/* jest poza robotami).
    openGraph: {
      type: 'article',
      title,
      description,
      url: `/watki/${id}`,
      images: [`/watki/${id}/opengraph-image`],
    },
  };
}

const Akapity = ({ t }: { t: string }) => (
  <>
    {t.split(/\n{2,}/).map((p, i) => (
      <p className="pre-wrap" key={i}>
        {p}
      </p>
    ))}
  </>
);

export default async function WatekV17({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ status, data }, widz] = await Promise.all([getThread(id), loadWidz()]);
  if (status === 404 || status === 400) notFound();
  if (!data) throw new Error('wątek: API nie odpowiada');
  const { thread, answers } = data;
  const grupa = await serverApi<Grupa>(`/groups/${thread.groupId}`);
  const ja = widz.ja;
  const czlonkostwo = grupa?.viewer.membershipStatus ?? null;
  const czlonek = czlonkostwo === 'ACTIVE';
  const autor = Boolean(ja && ja.id === thread.authorUserId);
  const zamkniete = thread.status === 'CLOSED';
  const uznana = answers.some((a) => a.isAccepted);
  const pytania = `/grupy/${thread.groupId}/pytania`;
  const nazwaGrupy = grupa?.group.name ?? 'Grupa';
  const pkt = FIRST_POINT.answerAcceptedPoints;

  const odpowiedz = (a: Odp) => {
    const glos = czlonek && !zamkniete && !a.isOwn;
    const uznaj = autor && !a.isOwn && !a.isAccepted && !zamkniete;
    const srodek = (
      <div className="sp-odp">
        <Aw name={a.authorName} size={40} />
        <div>
          <div className="kto">
            <b>{a.authorName}</b>
            <span>· {kiedy(a.createdAt)}</span>
            {a.isAccepted ? (
              <span className="sp-st ok">
                <Ico n="seal-check" />
                Uznana przez autora
              </span>
            ) : null}
          </div>
          <Akapity t={a.body} />
          <div className="akcje">
            {ja && a.isOwn ? (
              <span className="sp-moja">Twoja odpowiedź — nie możesz jej docenić</span>
            ) : null}
            {uznaj ? <Uznaj answerId={a.id} /> : null}
            {glos ? <Glos answerId={a.id} oddany={a.viewerVoted} /> : null}
          </div>
        </div>
      </div>
    );
    if (!a.isAccepted)
      return (
        <article key={a.id} aria-label={`Odpowiedź: ${a.authorName}`}>
          {srodek}
        </article>
      );
    return (
      <article key={a.id} className="sp-uznana" aria-label="Uznana odpowiedź">
        <div className="swiatlo">
          <div className="scena">
            <Aw name={thread.authorName} size={48} />
            <div className="promien">
              <b>
                do +{pkt}
                <span> pkt</span>
              </b>
              <small>uznana odpowiedź</small>
            </div>
            <Aw name={a.authorName} size={48} />
          </div>
          <div className="sp-uk">
            <span>
              <b>{thread.authorName}</b> uznaje odpowiedź
            </span>
            <span>
              <b>{a.authorName}</b> dostaje punkty
            </span>
          </div>
        </div>
        {srodek}
      </article>
    );
  };

  let dol;
  if (zamkniete)
    dol = (
      <Bramka
        ikona="lock-simple"
        tytul="Wątek zamknięty"
        opis="Nie można już dodać odpowiedzi ani uznać żadnej z nich."
      >
        <Link className="vbtn obrys" href="/pytania?status=otwarte">
          Otwarte pytania
        </Link>
      </Bramka>
    );
  else if (autor)
    dol = (
      <Bramka
        ikona="seal-check"
        tytul="To twoje pytanie"
        opis={
          uznana
            ? 'Odpowiedź uznana. Jeśli inna okaże się lepsza, możesz uznać ją zamiast tej.'
            : `Uznaj odpowiedź, która rozwiązała problem. Jej autor dostanie do +${pkt} pkt. Tobie pytanie punktów nie daje.`
        }
      />
    );
  else if (!ja)
    dol = (
      <Bramka
        ikona="chats-circle"
        tytul="Znasz odpowiedź?"
        opis="Zaloguj się i dołącz do grupy. Punkt dostaniesz, jeśli autor ją uzna."
      >
        <Link className="vbtn glowny" href="/logowanie">
          Zaloguj się
        </Link>
      </Bramka>
    );
  else if (!czlonek)
    dol = (
      <Bramka
        ikona="users-three"
        tytul="Odpowiadają członkowie grupy"
        opis={
          czlonkostwo === 'BANNED' || czlonkostwo === 'PENDING'
            ? `Odpowiadać w „${nazwaGrupy}” mogą tylko przyjęci członkowie.`
            : grupa?.group.type === 'MODERATED'
              ? `„${nazwaGrupy}” to grupa moderowana — dołączenie zatwierdza moderator.`
              : `„${nazwaGrupy}” to grupa otwarta — dołączysz jednym przyciskiem.`
        }
      >
        <Czlonek groupId={thread.groupId} status={czlonkostwo} />
      </Bramka>
    );
  else dol = <OdpowiedzWatek threadId={thread.id} />;

  return (
    <Rama
      aktywny="pytania"
      ja={widz.rama}
      sp="sp-watek"
      boczna={
        <Bok>
          <SkadPunkt />
          <KartaTematowP2 widz={widz} akt={tematZ(widz, nazwaGrupy)} />
        </Bok>
      }
    >
      <JsonLd
        data={threadQaJsonLd({
          id: thread.id,
          title: thread.title,
          body: thread.body,
          authorName: thread.authorName,
          createdAt: thread.createdAt,
          answers: answers.map((a) => ({
            body: a.body,
            authorName: a.authorName,
            votesCount: a.votesCount,
            isAccepted: a.isAccepted,
          })),
        })}
      />
      <div className="sp-det">
        <div className="sp-gl">
          <Link className="rn-wstecz" href={pytania}>
            <Ico n="arrow-left" />
            Pytania grupy
          </Link>
          <article className="sp-pytanie">
            <Link className="sp-grupa" href={pytania}>
              <ZnakGrupy nazwa={nazwaGrupy} branza={grupa?.group.industry?.name} size={28} />
              {nazwaGrupy}
            </Link>
            <h1>{thread.title}</h1>
            <div className="sp-autor">
              <Aw name={thread.authorName} size={40} />
              <div>
                <b>{thread.authorName}</b>
                <small>zadane {ddmm(thread.createdAt)}</small>
              </div>
              <Status status={uznana ? 'ANSWERED' : thread.status} bez={answers.length === 0} />
            </div>
            <Akapity t={thread.body} />
            {ja && !autor ? (
              <div className="akcje">
                <Zglos subjectType="THREAD" subjectId={thread.id} />
              </div>
            ) : null}
          </article>
          {uznana ? null : (
            <PasekPunktu>
              {zamkniete ? (
                'Wątek zamknięty bez uznanej odpowiedzi — nikt nie dostał punktów.'
              ) : (
                <>
                  Uznaje autor pytania. Odpowiadający dostaje <b>do +{pkt} pkt</b>.
                </>
              )}
            </PasekPunktu>
          )}
        </div>
        <section className="sp-odpowiedzi" aria-labelledby="odpn">
          <h2 id="odpn">
            {answers.length
              ? `${answers.length} ${odpowiedziEtykieta(answers.length)}`
              : 'Odpowiedzi'}
            <small>{uznana ? 'uznana na górze, potem od najstarszej' : 'od najstarszej'}</small>
          </h2>
          {answers.length === 0 ? (
            <Komunikat
              ikona="chat-teardrop-text"
              tytul="Jeszcze bez odpowiedzi"
              opis="Pierwsza dobra odpowiedź ma największą szansę na uznanie."
            />
          ) : (
            answers.map(odpowiedz)
          )}
          {dol}
        </section>
      </div>
    </Rama>
  );
}
