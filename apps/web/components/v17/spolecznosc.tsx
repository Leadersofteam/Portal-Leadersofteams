// Klocki ekranów P2 „Społeczność” (port ze spolecznosc.js, makieta zaakceptowana 01.12). Bez hooków.
// ADR-004: punkt tylko od drugiego człowieka (uznana odpowiedź, kwalifikowany głos); pytanie, wpis, komentarz i grupa: 0.
// ADR-010: chronologia i zero liczników docenień.
import Link from 'next/link';
import type { ReactNode } from 'react';

import { FIRST_POINT } from '@/lib/levels';
import type { LevelRule } from '@/lib/levels';
import { serverApi } from '@/lib/server-api';
import { ddmm, levelsOrFallback, nf, plural, progress } from '@/lib/v17';
import { loadJa, loadMojaDrabinka } from '@/lib/v17-data';
import type { MojaDrabinka } from '@/lib/v17-data';
import type { Ja } from './rama';

import { Ico } from './ico';
import type { IcoName } from './ico';
import { KartaDrabinki, KartaTematow } from './karty';
import { Stopka } from './rama';
import { Aw, Miernik } from './znaki';

// Lustro apps/api/src/modules/ladder/rules.ts (ANSWER_UPVOTED_POINTS, VOTER_MIN_ACCOUNT_AGE_DAYS) — web nie importuje API.
const GLOS_PKT = 10;
const GLOS_WIEK_DNI = 14;

/** „4 godz. temu” · „wczoraj” · „28.11” — czas w listach i wątkach (strefa Polski dla daty). */
export function kiedy(iso: string, teraz = new Date()): string {
  const d = new Date(iso);
  const min = Math.floor((teraz.getTime() - d.getTime()) / 60_000);
  if (min < 1) return 'przed chwilą';
  if (min < 60) return `${min} min temu`;
  const dzien = (x: Date) => x.toLocaleDateString('sv-SE', { timeZone: 'Europe/Warsaw' });
  if (dzien(d) === dzien(teraz)) return `${Math.floor(min / 60)} godz. temu`;
  if (dzien(d) === dzien(new Date(teraz.getTime() - 86_400_000))) return 'wczoraj';
  return ddmm(d);
}

/** „Pokaż więcej”: okno listy z parametru `?pokaz=` (krok 20, sufit 200 = 4 strony API). */
export function okienko(pokaz: string | string[] | undefined) {
  const n = Math.min(Math.max(Number.parseInt(String(pokaz ?? KROK), 10) || KROK, KROK), 200);
  return { pokaz: n, dalej: n < 200 ? n + KROK : null };
}
const KROK = 20;

/** Czas w komentarzach bez „temu” (makieta: „2 godz.”, „40 min”). */
export const kiedyKrotko = (iso: string) => kiedy(iso).replace(/ temu$/, '');

/** Temat do zaznaczenia na liście: ten, którego nazwa występuje w podanym tekście (nazwa grupy, treść wpisu). */
export const tematZ = (widz: WidzP2, tekst: string) =>
  widz.tematy.find((t) =>
    tekst.toLocaleLowerCase('pl-PL').includes(t.name.toLocaleLowerCase('pl-PL')),
  )?.slug;

export const odpowiedziEtykieta = (n: number) => plural(n, 'odpowiedź', 'odpowiedzi', 'odpowiedzi');

export const zdjecie = (fileId: string | null | undefined) =>
  fileId ? `/api/v1/files/${fileId}/thumb` : null;

export interface WidzP2 {
  ja: Awaited<ReturnType<typeof loadJa>>;
  rama: Ja | null;
  moja: MojaDrabinka | null;
  rules: LevelRule[];
  tematy: Array<{ name: string; slug: string }>;
}

/** Wspólne dane ramy i prawej kolumny P2. */
export async function loadWidz(): Promise<WidzP2> {
  const [ja, tematy, levels] = await Promise.all([
    loadJa(),
    serverApi<{ topics: Array<{ name: string; slug: string }> }>('/topics/popular'),
    serverApi<{ levels: LevelRule[] }>('/ladder/levels'),
  ]);
  const moja = ja ? await loadMojaDrabinka() : null;
  return {
    ja,
    rama: ja
      ? { name: ja.displayName, level: ja.level, handle: ja.handle, avatarFileId: ja.avatarFileId }
      : null,
    moja,
    rules: levelsOrFallback(levels?.levels),
    tematy: (tematy?.topics ?? []).slice(0, 7),
  };
}

export function Bok({ children }: { children: ReactNode }) {
  return (
    <aside className="bok">
      <div className="bok-lepki">
        {children}
        <Stopka />
      </div>
    </aside>
  );
}

export function KartaMojej({ widz }: { widz: WidzP2 }) {
  return widz.moja && widz.ja ? (
    <KartaDrabinki
      moja={widz.moja}
      name={widz.ja.displayName}
      avatarFileId={widz.ja.avatarFileId}
      rules={widz.rules}
    />
  ) : null;
}

export const KartaTematowP2 = ({ widz, akt }: { widz: WidzP2; akt?: string }) => (
  <KartaTematow tematy={widz.tematy} akt={akt} />
);

/** Pasek Drabinki na telefonie (jak w strumieniu). */
export function PasekDrabinki({ widz }: { widz: WidzP2 }) {
  const { moja, ja, rules } = widz;
  if (!moja || !ja) return null;
  const odProgu = moja.level ? (rules[moja.level - 1]?.pointsRequired ?? 0) : 0;
  const okno = moja.next ? moja.next.pointsRequired - odProgu : 0;
  const czeka = moja.czekaRynek + moja.czekaSpol;
  return (
    <Link className="pasek-drabinki" href="/drabinka">
      <Aw
        name={ja.displayName}
        size={40}
        ring
        level={moja.level}
        progress={progress(moja.level, moja.razem, rules)}
        src={zdjecie(ja.avatarFileId)}
      />
      <span className="t">
        <b>
          {moja.levelName ?? 'Nowy w Portalu'} · {nf(moja.razem)} pkt
        </b>
        <small>
          {moja.next
            ? `${nf(moja.next.missingPoints)} do „${moja.next.name}”`
            : 'Najwyższy szczebel'}
          {czeka ? ` · +${nf(czeka)} dojrzewa` : ''}
        </small>
        {okno > 0 ? (
          <Miernik
            value={moja.razem - odProgu}
            max={okno}
            color={`var(--level-${Math.max(moja.level, 1)})`}
            waiting={czeka}
          />
        ) : null}
      </span>
      <Ico n="caret-right" />
    </Link>
  );
}

/** Jedno miejsce z regułami punktów społeczności. */
export function SkadPunkt() {
  return (
    <section className="karta sp-punkt" aria-labelledby="skad">
      <header>
        <h2 id="skad">Skąd bierze się punkt</h2>
      </header>
      <div className="wnetrze">
        <ol>
          <li>
            <b>Ktoś pyta</b>
            <span>w grupie, do której należysz</span>
          </li>
          <li>
            <b>Odpowiadasz</b>
            <span>sama odpowiedź daje 0 pkt</span>
          </li>
          <li className="ma">
            <b>Autor pytania ją uznaje</b>
            <span>
              <em>do +{FIRST_POINT.answerAcceptedPoints} pkt</em>, dojrzewa{' '}
              {FIRST_POINT.maturationDays} dni
            </span>
          </li>
        </ol>
        <dl>
          <div>
            <dt>
              Głos „Doceniam” od członka grupy (konto od {GLOS_WIEK_DNI} dni, z własnym pytaniem lub
              odpowiedzią)
            </dt>
            <dd>do +{GLOS_PKT}</dd>
          </div>
          <div>
            <dt>Każde kolejne uznanie lub głos od tej samej osoby w roku (min. ×0,1)</dt>
            <dd>×0,5</dd>
          </div>
          <div>
            <dt>Limit z odpowiedzi w 7 dni</dt>
            <dd>{FIRST_POINT.communityWeeklyCap}</dd>
          </div>
        </dl>
        <p>
          <Ico n="seal-check" />
          <span>
            Pytanie, wpis, komentarz, dołączenie i założenie grupy: <b>0 pkt</b>.
          </span>
        </p>
      </div>
    </section>
  );
}

export function PasekPunktu({ children }: { children: ReactNode }) {
  return (
    <p className="sp-pasek">
      <Ico n="seal-check" />
      <span>{children}</span>
      <Link className="cel" href="/drabinka">
        Zasady
      </Link>
    </p>
  );
}

export function Status({ status, bez = false }: { status: string; bez?: boolean }) {
  if (status === 'ANSWERED')
    return (
      <span className="sp-st ok">
        <Ico n="seal-check" />
        Rozwiązane
      </span>
    );
  if (status === 'CLOSED')
    return (
      <span className="sp-st">
        <Ico n="lock-simple" />
        Zamknięte
      </span>
    );
  return (
    <span className="sp-st czeka">
      <Ico n="hourglass-medium" />
      {bez ? 'Bez odpowiedzi' : 'Czeka na uznanie'}
    </span>
  );
}

export interface WatekWiersz {
  id: string;
  title: string;
  status: string;
  groupName?: string;
  authorName: string;
  answersCount: number;
  createdAt: string;
}

export function WierszPytania({ w, zGrupa = true }: { w: WatekWiersz; zGrupa?: boolean }) {
  return (
    <Link className="sp-pyt" href={`/watki/${w.id}`}>
      <Aw name={w.authorName} size={40} />
      <div className="s">
        <div className="kto">
          <b>{w.authorName}</b>
          <span>· {kiedy(w.createdAt)}</span>
        </div>
        <div className="tyt">{w.title}</div>
        <div className="pod">
          <Status status={w.status} bez={w.status === 'OPEN' && !w.answersCount} />
          {zGrupa && w.groupName ? <span className="temat">{w.groupName}</span> : null}
        </div>
      </div>
      <div className={w.status === 'ANSWERED' ? 'ile ok' : 'ile'}>
        <b>{w.answersCount}</b>
        <span>{odpowiedziEtykieta(w.answersCount)}</span>
      </div>
    </Link>
  );
}

export function Wiecej({ href }: { href: string | null }) {
  // Sufit okienka: bez zdania przycisk znikał, a lista wyglądała na kompletną.
  if (!href) return <p className="wiecej sp-moja">Pokazujemy 200 najnowszych pozycji.</p>;
  return (
    <div className="wiecej">
      <Link className="vbtn obrys" href={href} scroll={false}>
        Pokaż więcej
      </Link>
    </div>
  );
}

export function Bramka({
  ikona,
  tytul,
  opis,
  children,
}: {
  ikona: IcoName;
  tytul: string;
  opis: string;
  children?: ReactNode;
}) {
  return (
    <section className="sp-bramka">
      <Ico n={ikona} />
      <div>
        <h2>{tytul}</h2>
        <p>{opis}</p>
      </div>
      {children}
    </section>
  );
}

export function Szkielety({ ile, etykieta }: { ile: number; etykieta: string }) {
  return (
    <div role="status" aria-busy="true" aria-label={etykieta}>
      {Array.from({ length: ile }, (_, i) => (
        <div className="sp-pyt" aria-hidden="true" key={i}>
          <span className="sz kolo" style={{ width: 40, height: 40 }} />
          <div style={{ display: 'grid', gap: 10 }}>
            <span className="sz m" style={{ width: '34%', height: 11 }} />
            <span className="sz" style={{ width: '90%', height: 18 }} />
            <span className="sz m" style={{ width: '50%', height: 13 }} />
          </div>
          <span className="sz" style={{ width: 40, height: 30, justifySelf: 'end' }} />
        </div>
      ))}
    </div>
  );
}

/** Nagłówek listy P2 (bez przyklejania na telefonie). */
export function NaglowekP2({
  tytul,
  dopowiedzenie,
  szkic = false,
  children,
}: {
  tytul: string;
  /** Ciąg dalszy tytułu tylko dla czytników i wyszukiwarek (makieta pokazuje krótszy). */
  dopowiedzenie?: string;
  /** Szkielet ładowania: bez `h1`, bo strumieniowany HTML miałby dwa. */
  szkic?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="naglowek">
      <div className="sp-h">
        {szkic ? (
          <p className="sp-tytul">{tytul}</p>
        ) : (
          <h1>
            {tytul}
            {dopowiedzenie ? <span className="sr"> {dopowiedzenie}</span> : null}
          </h1>
        )}
      </div>
      {children}
    </div>
  );
}

export function TypGrupy({ typ }: { typ: string }) {
  return typ === 'OPEN' ? (
    <span className="sp-st">
      <Ico n="door-open" />
      Otwarta
    </span>
  ) : (
    <span className="sp-st">
      <Ico n="lock-key" />
      Moderowana
    </span>
  );
}

/** Monogram grupy jak w makiecie: litery dwóch pierwszych słów („i”, „w” pomijamy), przy jednym słowie dwie litery. */
export function ZnakGrupy({
  nazwa,
  branza,
  size,
}: {
  nazwa: string;
  branza?: string;
  size: number;
}) {
  const slowa = nazwa.split(/\s+/).filter((x) => x.length > 1);
  const [a = nazwa, b] = slowa;
  // Wielkie litery są konieczne: `initials()` pomija słowa zaczynające się od małej.
  const skrot = (b ? `${a[0]} ${b[0]}` : `${a[0] ?? ''} ${a[1] ?? ''}`).toLocaleUpperCase('pl-PL');
  return <Aw name={skrot} size={size} company industry={branza ?? nazwa} />;
}
