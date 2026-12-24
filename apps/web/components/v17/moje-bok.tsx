// Prawa kolumna panelu P3 (moje.js → bokLidera / bokFirmy) — wspólna dla „Dziś”, „Profil” i „Konto i dane”.
import Link from 'next/link';

import type { LevelRule } from '@/lib/levels';
import { plural } from '@/lib/v17';
import type { loadJa, loadMojaDrabinka } from '@/lib/v17-data';

import { Ico } from './ico';
import { KartaDrabinki } from './karty';
import { Aw } from './znaki';

export function BokPanelu({
  ja,
  firma,
  panelFirmy,
  social,
  moja,
  nowy,
  rules,
}: {
  ja: NonNullable<Awaited<ReturnType<typeof loadJa>>>;
  firma: { id: string; name: string } | undefined;
  panelFirmy: boolean;
  social: { handle: string; followers: number; following: number } | null;
  moja: Awaited<ReturnType<typeof loadMojaDrabinka>>;
  nowy: boolean;
  rules: LevelRule[];
}) {
  const handle = social?.handle ?? null;
  const profilHref = handle ? `/profil/${handle}` : '/panel/profil';
  return panelFirmy ? (
    <section className="karta mj-bok-karta" aria-labelledby="mf">
      <header>
        <h2 id="mf">Twoja firma</h2>
      </header>
      <div className="wnetrze">
        {firma ? (
          <>
            <div className="mj-kto">
              <Aw name={firma.name} size={44} company />
              <span>
                <b>{firma.name}</b>
              </span>
            </div>
            <Link className="vbtn obrys" href={`/firmy/${firma.id}`}>
              <Ico n="buildings" />
              Zobacz profil firmy
            </Link>
          </>
        ) : (
          <Link className="vbtn obrys" href="/firma/nowa">
            <Ico n="buildings" />
            Utwórz profil firmy
          </Link>
        )}
        <p>
          Chcesz też wykonywać zlecenia?{' '}
          <Link className="mj-link" href="/panel/profil">
            Załóż profil Lidera
          </Link>
        </p>
      </div>
    </section>
  ) : (
    <>
      {moja && !nowy ? (
        <KartaDrabinki
          moja={moja}
          name={ja.displayName}
          avatarFileId={ja.avatarFileId}
          rules={rules}
        />
      ) : null}
      <section className="karta mj-bok-karta" aria-labelledby="mk">
        <header>
          <h2 id="mk">Twoja strona</h2>
        </header>
        <div className="wnetrze">
          <div className="mj-kto">
            <Aw
              name={ja.displayName}
              size={44}
              src={ja.avatarFileId ? `/api/v1/files/${ja.avatarFileId}/thumb` : null}
            />
            <span>
              <b>{ja.displayName}</b>
              {handle ? <small>@{handle}</small> : null}
            </span>
          </div>
          {social ? (
            <p>
              {social.followers}{' '}
              {plural(social.followers, 'obserwujący', 'obserwujących', 'obserwujących')} ·
              obserwujesz {social.following}
            </p>
          ) : null}
          <Link className="vbtn obrys" href={profilHref}>
            <Ico n="user-circle" />
            Zobacz profil publiczny
          </Link>
          {/* Wizytówka jest dla Lidera: znaczek pokazuje szczebel i oceny z jego profilu. */}
          <Link className="vbtn obrys" href="/panel/wizytowka">
            <Ico n="identification-badge" />
            Wizytówka na stronę i do maila
          </Link>
          <Link className="vbtn obrys" href="/panel/zapros">
            <Ico n="paper-plane-tilt" />
            Zaproś Lidera
          </Link>
          <p>
            <Ico n="seal-check" /> Zaproszenie nie daje punktów ani prowizji.
          </p>
        </div>
      </section>
    </>
  );
}
