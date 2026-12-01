// Dwa wiersze strumienia z paczki P2 (makieta spolecznosc.js: wierszUznana / wierszWpisGrupy). Tylko przy opt-inie.
// Feed nie niesie autora pytania ani przyznanych punktów → bezimienny autor i „do +50 pkt” (różnica 14).
import Link from 'next/link';

import { FIRST_POINT } from '@/lib/levels';
import { timeAgo } from '@/lib/v17';
import type { Aktor, Wpis } from '@/lib/v17-data';

import { Ico } from './ico';
import { ZnakGrupy } from './spolecznosc';
import { Udostepnij } from './udostepnij';
import { Glowa } from './wpisy';
import { Aw } from './znaki';

const zdjecie = (a: Aktor) => (a.avatarFileId ? `/api/v1/files/${a.avatarFileId}/thumb` : null);
const profil = (a: Aktor) => (a.handle ? `/profil/${a.handle}` : null);

export function WierszUznanej({ w }: { w: Extract<Wpis, { k: 'uznana' }> }) {
  const href = `/watki/${w.watekId}`;
  const aw = { name: w.lider.name, ring: true, level: w.lider.level, src: zdjecie(w.lider) };
  return (
    <article className="wpis sp-w">
      <Aw {...aw} size={40} />
      <div>
        <Glowa
          imie={w.lider.name}
          href={profil(w.lider)}
          level={w.lider.level}
          czas={timeAgo(w.at)}
          k="uznana"
          meta={w.branza ?? ''}
        />
        <div className="swiatlo sp-sw">
          <div className="scena">
            <span className="sp-autorp" role="img" aria-label="Autor pytania">
              <Ico n="chats-circle" />
            </span>
            <div className="promien">
              <b>
                do +{FIRST_POINT.answerAcceptedPoints}
                <span> pkt</span>
              </b>
              <small>od autora pytania</small>
            </div>
            <Aw {...aw} size={48} />
          </div>
          <Link className="dol" href={href}>
            <span className="t">
              <span className="pod">Odpowiedź uznana w pytaniu</span>
              <span className="tyt">{w.tytul}</span>
            </span>
            <Ico n="arrow-right" />
          </Link>
        </div>
        <div className="akcje">
          <Udostepnij href={href} tytul={w.tytul} />
        </div>
      </div>
    </article>
  );
}

export function WierszWpisuGrupy({ w }: { w: Extract<Wpis, { k: 'wpisgrupy' }> }) {
  const href = `/grupy/${w.grupaId}/post/${w.id}`;
  return (
    <article className="wpis sp-w">
      <Aw name={w.autor.name} size={40} ring level={w.autor.level} src={zdjecie(w.autor)} />
      <div>
        <Glowa
          imie={w.autor.name}
          href={profil(w.autor)}
          level={w.autor.level}
          czas={timeAgo(w.at)}
          k="wpisgrupy"
          meta={w.branza ?? ''}
        />
        <Link className="sp-wg" href={href}>
          <span className="gr">
            <ZnakGrupy nazwa={w.grupa} size={24} />
            {w.grupa}
          </span>
          <span className="tyt">{w.tytul}</span>
          <span className="dalej">
            Otwórz dyskusję
            <Ico n="arrow-right" />
          </span>
        </Link>
        <div className="akcje">
          <Udostepnij href={href} tytul={w.tytul} />
        </div>
      </div>
    </article>
  );
}
