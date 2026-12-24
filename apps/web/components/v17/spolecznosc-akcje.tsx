'use client';

// Akcje ekranów P2. Te same wywołania API co stare widoki (app/{watki,wpisy,grupy}/…), nowa skóra z makiety.
// Żadnej nowej akcji społecznej (ADR-004) i żadnych liczników docenień (ADR-010).
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import type { FormEvent, MouseEvent, ReactNode } from 'react';

import { ApiRequestError, apiFetch } from '@/lib/api';
import { useImageUpload } from '@/lib/use-image-upload';
import { useDocenienie, useZakladka } from '@/lib/use-reakcje';

import { Pole } from './formy';
import { Ico } from './ico';
import type { IcoName } from './ico';

type Czlonkostwo = 'ACTIVE' | 'PENDING' | 'BANNED' | null;

/** Komunikat z API (czytelny), a przy braku odpowiedzi/5xx zdanie z makiety. */
function tekstBledu(err: unknown, zapas: string) {
  if (err instanceof ApiRequestError && err.status < 500) return err.message;
  return zapas;
}

function useAkcja(zapas: string) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  async function run(fn: () => Promise<unknown>, odswiez = true) {
    setError(null);
    setPending(true);
    try {
      await fn();
      if (odswiez) router.refresh();
      return true;
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 401) router.push('/logowanie');
      else setError(tekstBledu(err, zapas));
      return false;
    } finally {
      setPending(false);
    }
  }
  return { run, error, pending, router, setError };
}

export function Blad({ children }: { children: ReactNode }) {
  return children ? (
    <span className="sp-err" role="alert">
      <Ico n="warning-circle" />
      {children}
    </span>
  ) : null;
}

function Akcja({
  ikona,
  nazwa,
  wlaczona,
  etykieta = true,
  disabled,
  rozwiniete,
  onClick,
}: {
  ikona: IcoName;
  nazwa: string;
  wlaczona?: boolean;
  etykieta?: boolean;
  disabled?: boolean;
  /** Przycisk rozwijający pole pod spodem. */
  rozwiniete?: boolean;
  onClick: (e: MouseEvent<HTMLButtonElement>) => void;
}) {
  return (
    <button
      className="akcja"
      type="button"
      aria-label={nazwa}
      title={nazwa}
      aria-pressed={wlaczona}
      aria-expanded={rozwiniete}
      disabled={disabled}
      onClick={onClick}
    >
      <Ico n={ikona} />
      {etykieta ? <span>{nazwa}</span> : null}
    </button>
  );
}

// ── Członkostwo ──
export function Czlonek({ groupId, status }: { groupId: string; status: Czlonkostwo }) {
  const dolacz = status !== 'ACTIVE';
  const { run, error, pending } = useAkcja(
    dolacz
      ? 'Nie udało się dołączyć. Spróbuj ponownie.'
      : 'Nie udało się opuścić grupy. Spróbuj ponownie.',
  );
  if (status === 'PENDING')
    return (
      <span className="sp-st czeka sp-duzy">
        <Ico n="hourglass-medium" />
        Prośba czeka na akceptację
      </span>
    );
  if (status === 'BANNED')
    return (
      <span className="sp-st sp-duzy">
        <Ico n="prohibit" />
        Moderator zakończył twoje członkostwo
      </span>
    );
  return (
    <>
      <button
        className={dolacz ? 'vbtn glowny' : 'vbtn obrys'}
        type="button"
        disabled={pending}
        onClick={() =>
          void run(() =>
            // Dwa literały, nie `${dolacz ? 'join' : 'leave'}`: strażnik web-contract.test.ts czyta ścieżki z kodu.
            apiFetch(dolacz ? `/groups/${groupId}/join` : `/groups/${groupId}/leave`, {
              method: 'POST',
            }),
          )
        }
      >
        {dolacz ? null : <Ico n="sign-out" />}
        {dolacz ? 'Dołącz do grupy' : 'Opuść grupę'}
      </button>
      <Blad>{error}</Blad>
    </>
  );
}

// ── Wątek ──
export function Uznaj({ answerId }: { answerId: string }) {
  const { run, error, pending } = useAkcja('Nie udało się uznać odpowiedzi. Spróbuj ponownie.');
  return (
    <>
      <button
        className="vbtn obrys maly sp-uznaj"
        type="button"
        disabled={pending}
        onClick={() => void run(() => apiFetch(`/answers/${answerId}/accept`, { method: 'POST' }))}
      >
        <Ico n="seal-check" />
        Uznaj odpowiedź
      </button>
      <Blad>{error}</Blad>
    </>
  );
}

/** Głos pod odpowiedzią: API zna tylko oddanie, stąd nieaktywne „Doceniono”. */
export function Glos({ answerId, oddany }: { answerId: string; oddany: boolean }) {
  const { run, error, pending } = useAkcja('Nie udało się docenić. Spróbuj ponownie.');
  return (
    <>
      <Akcja
        ikona="hands-clapping"
        nazwa={oddany ? 'Doceniono' : 'Doceniam'}
        wlaczona={oddany || undefined}
        disabled={oddany || pending}
        onClick={() => void run(() => apiFetch(`/answers/${answerId}/vote`, { method: 'POST' }))}
      />
      <Blad>{error}</Blad>
    </>
  );
}

export function OdpowiedzWatek({ threadId }: { threadId: string }) {
  const { run, error, pending, setError } = useAkcja('Nie udało się wysłać. Treść została w polu.');
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const el = e.currentTarget;
    const body = String(new FormData(el).get('body') ?? '').trim();
    if (body.length < 10) return setError('Odpowiedź: min. 10 znaków');
    const ok = await run(() =>
      apiFetch(`/threads/${threadId}/answers`, { method: 'POST', body: JSON.stringify({ body }) }),
    );
    if (ok) el.reset();
  }
  return (
    <form className="sp-form" noValidate onSubmit={onSubmit}>
      <Pole
        id="odp"
        etykieta="Twoja odpowiedź"
        licznik="od 10 do 10 000 znaków"
        blad={error}
        pomoc="Punkty pojawią się dopiero, gdy autor uzna odpowiedź."
      >
        <textarea
          id="odp"
          name="body"
          rows={5}
          maxLength={10000}
          placeholder="Napisz, co sprawdziło się u ciebie"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'odp-e' : undefined}
        />
      </Pole>
      <div className="d">
        <button className="vbtn glowny" type="submit" disabled={pending}>
          {pending ? 'Wysyłanie…' : 'Odpowiedz'}
        </button>
      </div>
    </form>
  );
}

// ── Zgłoszenie do moderacji (to samo POST /reports co components/report-button) ──
export function Zglos({
  subjectType,
  subjectId,
  etykieta = true,
}: {
  subjectType: 'POST' | 'THREAD' | 'SOCIAL_POST' | 'GUIDE';
  subjectId: string;
  etykieta?: boolean;
}) {
  const [otwarte, setOtwarte] = useState(false);
  const [wyslane, setWyslane] = useState(false);
  const id = useId();
  const przycisk = useRef<HTMLButtonElement | null>(null);
  const { run, error, pending, setError } = useAkcja('Nie udało się wysłać zgłoszenia.');
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const reason = String(new FormData(e.currentTarget).get('reason') ?? '').trim();
    if (reason.length < 5) return setError('Powód: min. 5 znaków.');
    const ok = await run(
      () =>
        apiFetch('/reports', {
          method: 'POST',
          body: JSON.stringify({ subjectType, subjectId, reason }),
        }),
      false,
    );
    if (ok) {
      setWyslane(true);
      setOtwarte(false);
    }
  }
  if (wyslane)
    return (
      <span className="sp-moja" role="status">
        Zgłoszono — dziękujemy
      </span>
    );
  return (
    <>
      <Akcja
        ikona="flag"
        nazwa="Zgłoś"
        etykieta={etykieta}
        rozwiniete={otwarte}
        onClick={(e) => {
          przycisk.current = e.currentTarget;
          setOtwarte((o) => !o);
        }}
      />
      {otwarte ? (
        <form className="sp-wlasne sp-edycja" noValidate onSubmit={onSubmit}>
          <Pole id={id} etykieta="Powód zgłoszenia" blad={error}>
            <textarea id={id} name="reason" rows={3} maxLength={2000} />
          </Pole>
          <button
            className="vbtn tekst"
            type="button"
            onClick={() => {
              setOtwarte(false);
              przycisk.current?.focus();
            }}
          >
            Anuluj
          </button>
          <button className="vbtn glowny maly" type="submit" disabled={pending}>
            Wyślij zgłoszenie
          </button>
        </form>
      ) : null}
    </>
  );
}

// ── Komentarze ──
export function Komentuj({
  sciezka,
  parentId,
  maks,
  awatar,
  autoFocus,
}: {
  sciezka: string;
  parentId?: string;
  maks: number;
  awatar?: ReactNode;
  autoFocus?: boolean;
}) {
  const id = useId();
  const { run, error, pending } = useAkcja('Nie udało się wysłać. Treść została w polu.');
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const el = e.currentTarget;
    const body = new FormData(el).get('body');
    const ok = await run(() =>
      apiFetch(sciezka, {
        method: 'POST',
        body: JSON.stringify({ body, ...(parentId ? { parentId } : {}) }),
      }),
    );
    if (ok) el.reset();
  }
  const nazwa = parentId ? 'Odpowiedź' : 'Komentarz';
  return (
    <form className="sp-kompoz" onSubmit={onSubmit}>
      {awatar}
      <label className="sr" htmlFor={id}>
        {nazwa}
      </label>
      <textarea
        id={id}
        name="body"
        rows={1}
        required
        minLength={1}
        maxLength={maks}
        autoFocus={autoFocus}
        placeholder={parentId ? 'Odpowiedz…' : 'Dodaj komentarz'}
      />
      <button className="vbtn glowny maly" type="submit" disabled={pending}>
        {pending ? '…' : 'Wyślij'}
      </button>
      <Blad>{error}</Blad>
    </form>
  );
}

/** „Odpowiedz” (rozwija pole) i „Usuń” pod komentarzem. */
export function AkcjeKomentarza({
  sciezka,
  parentId,
  usunSciezka,
  maks,
  odpowiadaj,
}: {
  sciezka: string;
  parentId: string;
  usunSciezka: string | null;
  maks: number;
  odpowiadaj: boolean;
}) {
  const [otwarte, setOtwarte] = useState(false);
  const { run, error, pending } = useAkcja('Nie udało się usunąć komentarza.');
  return (
    <>
      <div className="akcje">
        {odpowiadaj ? (
          <Akcja
            ikona="arrow-bend-up-left"
            nazwa="Odpowiedz"
            rozwiniete={otwarte}
            onClick={() => setOtwarte((o) => !o)}
          />
        ) : null}
        {usunSciezka ? (
          <Akcja
            ikona="trash"
            nazwa="Usuń"
            disabled={pending}
            onClick={() => {
              if (window.confirm('Usunąć komentarz?'))
                void run(() => apiFetch(usunSciezka, { method: 'DELETE' }));
            }}
          />
        ) : null}
        <Blad>{error}</Blad>
      </div>
      {otwarte ? <Komentuj sciezka={sciezka} parentId={parentId} maks={maks} autoFocus /> : null}
    </>
  );
}

// ── Akcje wpisu portalowego i wpisu w grupie ──
export function DocenWpisu({ postId, doceniony }: { postId: string; doceniony: boolean }) {
  const d = useDocenienie(postId, doceniony);
  return (
    <>
      <Akcja
        ikona="hands-clapping"
        nazwa={d.active ? 'Doceniono' : 'Doceniam'}
        wlaczona={d.active}
        disabled={d.pending}
        onClick={() => void d.toggle()}
      />
      <Blad>{d.error}</Blad>
    </>
  );
}

export function DocenWGrupie({ postId, doceniony }: { postId: string; doceniony: boolean }) {
  const { run, error, pending } = useAkcja('Nie udało się docenić. Spróbuj ponownie.');
  return (
    <>
      <Akcja
        ikona="hands-clapping"
        nazwa={doceniony ? 'Doceniono' : 'Doceniam'}
        wlaczona={doceniony}
        disabled={pending}
        onClick={() =>
          void run(() =>
            apiFetch(`/posts/${postId}/react`, { method: doceniony ? 'DELETE' : 'POST' }),
          )
        }
      />
      <Blad>{error}</Blad>
    </>
  );
}

export function ZapiszP2({
  typ,
  id,
  zapisany,
}: {
  typ: 'SOCIAL_POST' | 'POST';
  id: string;
  zapisany: boolean;
}) {
  const z = useZakladka(typ, id, zapisany);
  return (
    <>
      <Akcja
        ikona="bookmark-simple"
        nazwa={z.active ? 'Usuń z zapisanych' : 'Zapisz'}
        etykieta={false}
        wlaczona={z.active}
        disabled={z.pending}
        onClick={() => void z.toggle()}
      />
      <Blad>{z.error}</Blad>
    </>
  );
}

/** Edycja i usunięcie własnego wpisu (potwierdzenie w miejscu — różnica 11). */
export function WlasnyWpis({
  sciezka,
  poUsunieciu,
  tytul,
  tresc,
  maks,
  dodatek,
}: {
  sciezka: string;
  poUsunieciu: string;
  /** Tytuł tylko dla wpisu w grupie. */
  tytul?: string;
  tresc: string;
  maks: number;
  dodatek?: ReactNode;
}) {
  const [tryb, setTryb] = useState<'' | 'edycja' | 'usun'>('');
  const { run, error, pending, router } = useAkcja('Nie udało się zapisać. Spróbuj ponownie.');
  // Po zamknięciu edycji/potwierdzenia przycisk otwierający montuje się od nowa — oddajemy mu fokus.
  const wroc = useRef<'edycja' | 'usun' | null>(null);
  const zamknij = (z: 'edycja' | 'usun') => {
    wroc.current = z;
    setTryb('');
  };
  const odzyskaj = (z: 'edycja' | 'usun') => (el: HTMLButtonElement | null) => {
    if (el && wroc.current === z) {
      wroc.current = null;
      el.focus();
    }
  };
  async function zapisz(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const ok = await run(() =>
      apiFetch(sciezka, {
        method: 'PATCH',
        body: JSON.stringify({
          body: f.get('body'),
          ...(tytul !== undefined ? { title: f.get('title') } : {}),
        }),
      }),
    );
    if (ok) zamknij('edycja');
  }
  if (tryb === 'edycja')
    return (
      <form className="sp-wlasne sp-edycja" onSubmit={zapisz}>
        {tytul !== undefined ? (
          <Pole id="ed-t" etykieta="Tytuł">
            <input
              id="ed-t"
              name="title"
              required
              minLength={5}
              maxLength={140}
              defaultValue={tytul}
            />
          </Pole>
        ) : null}
        <Pole id="ed" etykieta="Treść wpisu" blad={error}>
          <textarea
            id="ed"
            name="body"
            rows={5}
            required
            minLength={tytul !== undefined ? 10 : 1}
            maxLength={maks}
            defaultValue={tresc}
          />
        </Pole>
        <button className="vbtn tekst" type="button" onClick={() => zamknij('edycja')}>
          Anuluj
        </button>
        <button className="vbtn glowny maly" type="submit" disabled={pending}>
          {pending ? 'Zapisywanie…' : 'Zapisz zmiany'}
        </button>
      </form>
    );
  if (tryb === 'usun')
    return (
      <div className="sp-wlasne sp-potw" role="alert">
        <span>Usunąć wpis? Tej operacji nie można cofnąć.</span>
        <button className="vbtn obrys maly" type="button" autoFocus onClick={() => zamknij('usun')}>
          Zostaw
        </button>
        <button
          className="vbtn obrys maly sp-groz"
          type="button"
          disabled={pending}
          onClick={() =>
            void run(() => apiFetch(sciezka, { method: 'DELETE' }), false).then((ok) => {
              if (ok) router.push(poUsunieciu);
            })
          }
        >
          <Ico n="trash" />
          Usuń na stałe
        </button>
        <Blad>{error}</Blad>
      </div>
    );
  return (
    <div className="sp-wlasne">
      <button
        ref={odzyskaj('edycja')}
        className="vbtn obrys maly"
        type="button"
        onClick={() => setTryb('edycja')}
      >
        <Ico n="pencil-simple" />
        Edytuj
      </button>
      <button
        ref={odzyskaj('usun')}
        className="vbtn obrys maly"
        type="button"
        onClick={() => setTryb('usun')}
      >
        <Ico n="trash" />
        Usuń wpis
      </button>
      {dodatek}
    </div>
  );
}

// ── Moderator grupy ──
export function NarzedziaModeratora({
  postId,
  przypiety,
  mozeUkryc,
}: {
  postId: string;
  przypiety: boolean;
  mozeUkryc: boolean;
}) {
  const { run, error, pending } = useAkcja('Nie udało się wykonać akcji. Spróbuj ponownie.');
  return (
    <div className="sp-wlasne" role="group" aria-label="Narzędzia moderatora grupy">
      <span>Moderator grupy</span>
      <button
        className="vbtn obrys maly"
        type="button"
        disabled={pending}
        onClick={() =>
          void run(() =>
            apiFetch(`/posts/${postId}/pin`, { method: przypiety ? 'DELETE' : 'POST' }),
          )
        }
      >
        <Ico n="push-pin" />
        {przypiety ? 'Odepnij' : 'Przypnij'}
      </button>
      {mozeUkryc ? (
        <button
          className="vbtn obrys maly"
          type="button"
          disabled={pending}
          onClick={() => {
            // Ukrycie cudzej treści cofa tylko baza — pytamy wprost (jak dotąd).
            if (window.confirm('Ukryć ten wpis w grupie? Zniknie z listy i z osi aktywności.'))
              void run(() => apiFetch(`/posts/${postId}/hide`, { method: 'POST' }));
          }}
        >
          <Ico n="eye-slash" />
          Ukryj wpis
        </button>
      ) : null}
      <Blad>{error}</Blad>
    </div>
  );
}

export interface Prosba {
  membershipId: string;
  displayName: string;
}
export interface Skladnik {
  membershipId: string;
  displayName: string;
  handle: string | null;
  role: 'MEMBER' | 'MODERATOR';
  status: 'ACTIVE' | 'PENDING' | 'BANNED';
  isSelf: boolean;
}

export function Moderacja({
  prosby,
  sklad,
}: {
  prosby: Array<Prosba & { awatar: ReactNode }>;
  sklad: Array<Skladnik & { awatar: ReactNode }>;
}) {
  const [wypros, setWypros] = useState<Skladnik | null>(null);
  const wyprosPrzycisk = useRef<HTMLButtonElement | null>(null);
  const { run, error, pending } = useAkcja('Nie udało się wykonać akcji. Spróbuj ponownie.');
  const rola = (m: Skladnik) => {
    // Zdjęcie roli SOBIE odbiera klikającemu dostęp do panelu — pytamy.
    if (
      m.isSelf &&
      m.role === 'MODERATOR' &&
      !window.confirm('Zrezygnować z moderacji tej grupy? Stracisz dostęp do składu i przypinania.')
    )
      return;
    void run(() =>
      apiFetch(`/memberships/${m.membershipId}/role`, {
        method: 'POST',
        body: JSON.stringify({ role: m.role === 'MODERATOR' ? 'MEMBER' : 'MODERATOR' }),
      }),
    );
  };
  return (
    <section className="sp-mod" aria-labelledby="md">
      <h2 id="md">
        {prosby.length ? 'Prośby o dołączenie' : 'Moderacja grupy'}{' '}
        <small>widzi tylko moderator</small>
      </h2>
      {prosby.map((p) => (
        <div className="w" key={p.membershipId}>
          {p.awatar}
          <b>{p.displayName}</b>
          <button
            className="vbtn obrys maly"
            type="button"
            disabled={pending}
            onClick={() =>
              void run(() => apiFetch(`/memberships/${p.membershipId}/approve`, { method: 'POST' }))
            }
          >
            Zatwierdź
          </button>
        </div>
      ))}
      {sklad.length ? (
        <details>
          <summary>
            Skład grupy ({sklad.length})
            <Ico n="caret-down" />
          </summary>
          {sklad.map((m) => (
            <div className="w" key={m.membershipId}>
              {m.awatar}
              <b>
                {m.handle ? (
                  <Link href={`/profil/${m.handle}`}>{m.displayName}</Link>
                ) : (
                  m.displayName
                )}
                {m.role === 'MODERATOR' || m.isSelf || m.status === 'BANNED' ? (
                  <small>
                    {[
                      m.role === 'MODERATOR' ? 'Moderator' : '',
                      m.isSelf ? 'to ty' : '',
                      m.status === 'BANNED' ? 'Wyproszony(a)' : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                ) : null}
              </b>
              {m.status === 'BANNED' ? null : (
                <>
                  <button
                    className="vbtn obrys maly"
                    type="button"
                    disabled={pending}
                    onClick={() => rola(m)}
                  >
                    {m.role === 'MODERATOR'
                      ? m.isSelf
                        ? 'Zrezygnuj z moderacji'
                        : 'Odbierz rolę'
                      : 'Mianuj moderatorem'}
                  </button>
                  {!m.isSelf && m.role === 'MEMBER' ? (
                    <button
                      className="vbtn tekst maly"
                      type="button"
                      disabled={pending}
                      onClick={(e) => {
                        wyprosPrzycisk.current = e.currentTarget;
                        setWypros(m);
                      }}
                    >
                      Wyproś
                    </button>
                  ) : null}
                </>
              )}
            </div>
          ))}
          {wypros ? (
            <div className="sp-wlasne sp-potw" role="alert">
              <span>Wyprosić z grupy: {wypros.displayName}? Nie dołączy ponownie sam(a).</span>
              <button
                className="vbtn obrys maly"
                type="button"
                autoFocus
                onClick={() => {
                  setWypros(null);
                  wyprosPrzycisk.current?.focus();
                }}
              >
                Zostaw
              </button>
              <button
                className="vbtn obrys maly sp-groz"
                type="button"
                disabled={pending}
                onClick={() =>
                  void run(() =>
                    apiFetch(`/memberships/${wypros.membershipId}/ban`, { method: 'POST' }),
                  ).then(() => setWypros(null))
                }
              >
                Wyproś z grupy
              </button>
            </div>
          ) : null}
        </details>
      ) : null}
      <Blad>{error}</Blad>
    </section>
  );
}

// ── Nowy wpis w grupie (zwinięty do wiersza — różnica 6) ──
export function NowyWpis({ groupId, awatar }: { groupId: string; awatar: ReactNode }) {
  const [otwarty, setOtwarty] = useState(false);
  const { run, error, pending } = useAkcja(
    'Nie udało się opublikować. Treść została w formularzu.',
  );
  const upload = useImageUpload();
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const el = e.currentTarget;
    const f = new FormData(el);
    const ok = await run(() =>
      apiFetch(`/groups/${groupId}/posts`, {
        method: 'POST',
        body: JSON.stringify({
          type: f.get('type'),
          title: f.get('title'),
          body: f.get('body'),
          ...(upload.images.length ? { imageFileIds: upload.images.map((i) => i.fileId) } : {}),
        }),
      }),
    );
    if (ok) {
      el.reset();
      upload.reset();
      setOtwarty(false);
    }
  }
  if (!otwarty)
    return (
      <div className="sp-kompoz sp-blok">
        {awatar}
        <button className="wpisz" type="button" onClick={() => setOtwarty(true)}>
          Napisz w grupie…
        </button>
        <button className="vbtn glowny maly" type="button" onClick={() => setOtwarty(true)}>
          Napisz
        </button>
      </div>
    );
  return (
    <form className="sp-form sp-blok" onSubmit={onSubmit}>
      <Blad>{error ?? upload.error}</Blad>
      <Pole id="typ" etykieta="Rodzaj">
        <select id="typ" name="type" defaultValue="DISCUSSION">
          <option value="DISCUSSION">Dyskusja</option>
          <option value="CASE_STUDY">Case study</option>
          <option value="IDEA">Pomysł</option>
        </select>
      </Pole>
      <Pole id="tyt" etykieta="Tytuł" licznik="od 5 do 140 znaków">
        <input
          id="tyt"
          name="title"
          required
          minLength={5}
          maxLength={140}
          placeholder="O czym chcesz porozmawiać?"
        />
      </Pole>
      <Pole
        id="tr"
        etykieta="Treść"
        licznik="min. 10 znaków"
        pomoc="#temat dodaje wpis do strony tematu, @uchwyt powiadamia osobę."
      >
        <textarea id="tr" name="body" rows={5} required minLength={10} maxLength={20000} />
      </Pole>
      {upload.images.length ? (
        <div className="miniatury">
          {upload.images.map((img, i) => (
            <span className="mini" key={img.fileId}>
              <img src={`/api/v1/files/${img.fileId}/thumb`} alt={`Zdjęcie ${i + 1}`} />
              <button
                type="button"
                aria-label={`Usuń zdjęcie ${i + 1}`}
                onClick={() => upload.remove(img.fileId)}
              >
                <Ico n="x" zwykla />
              </button>
            </span>
          ))}
        </div>
      ) : null}
      <input
        ref={upload.inputRef}
        type="file"
        accept="image/*"
        multiple
        className="sr"
        aria-label="Zdjęcia do wpisu"
        tabIndex={-1}
        onChange={upload.onPick}
        disabled={upload.full}
      />
      <div className="d">
        <button
          className="vbtn obrys"
          type="button"
          disabled={upload.full || upload.uploading}
          onClick={() => upload.inputRef.current?.click()}
        >
          <Ico n="image" />
          {upload.uploading ? 'Wgrywanie…' : 'Dodaj zdjęcie'}
        </button>
        <span className="sp" />
        <button className="vbtn tekst" type="button" onClick={() => setOtwarty(false)}>
          Anuluj
        </button>
        <button className="vbtn glowny" type="submit" disabled={pending || upload.uploading}>
          {pending ? 'Publikowanie…' : 'Opublikuj'}
        </button>
      </div>
    </form>
  );
}

// ── Nowe pytanie ──
export function ZadajPytanie({ groupId, anuluj }: { groupId: string; anuluj: string }) {
  const { run, error, pending, router } = useAkcja(
    'Nie udało się opublikować pytania. Treść została w formularzu.',
  );
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    await run(async () => {
      const res = await apiFetch<{ id: string }>(`/groups/${groupId}/threads`, {
        method: 'POST',
        body: JSON.stringify({ title: f.get('title'), body: f.get('body') }),
      });
      router.push(`/watki/${res.id}`);
    }, false);
  }
  return (
    <form className="sp-form sp-blok" onSubmit={onSubmit}>
      <Blad>{error}</Blad>
      <Pole id="pt" etykieta="Pytanie" licznik="od 5 do 200 znaków">
        <input
          id="pt"
          name="title"
          required
          minLength={5}
          maxLength={200}
          placeholder="Jedno konkretne pytanie"
        />
      </Pole>
      <Pole
        id="po"
        etykieta="Szczegóły"
        licznik="min. 10 znaków"
        pomoc="Pytanie nie daje punktów. Punkty dostanie osoba, której odpowiedź uznasz."
      >
        <textarea
          id="po"
          name="body"
          rows={4}
          required
          minLength={10}
          maxLength={10000}
          placeholder="Jaki to obiekt, co masz już sprawdzone, na kiedy"
        />
      </Pole>
      <div className="d">
        <span className="sp" />
        <Link className="vbtn tekst" href={anuluj}>
          Anuluj
        </Link>
        <button className="vbtn glowny" type="submit" disabled={pending}>
          {pending ? 'Wysyłanie…' : 'Zadaj pytanie'}
        </button>
      </div>
    </form>
  );
}
