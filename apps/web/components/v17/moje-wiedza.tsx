'use client';

// /panel/wiedza — akcje w wierszu i edytor poradnika (24.12, ADR-012).
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';

import {
  GUIDE_MIN_LESSON_BODY,
  GUIDE_MIN_SUMMARY,
  MAX_GUIDE_LESSONS,
  MAX_GUIDE_LESSON_IMAGES,
} from '@lot/contracts';
import type { GuideStatus } from '@lot/contracts';

import { ApiRequestError, apiFetch } from '@/lib/api';
import { useImageUpload } from '@/lib/use-image-upload';

import { Info, Pole } from './formy';
import { Ico } from './ico';
import { kontrolka, skupBlad, skupPasek } from './reszta-formularze';
import { CzesciPoradnika } from './wiedza';
import { ZdjeciaPole } from './zdjecia-pole';

const tresc = (e: unknown, zapas: string) => (e instanceof ApiRequestError ? e.message : zapas);

/** Wycofanie i usunięcie. Usunięcie pyta drugi raz, bo tekstu nie da się odzyskać. */
export function AkcjePoradnika({
  id,
  status,
  tytul,
}: {
  id: string;
  status: GuideStatus;
  tytul: string;
}) {
  const router = useRouter();
  const [pyta, setPyta] = useState(false);
  const [trwa, setTrwa] = useState(false);
  const [blad, setBlad] = useState<string | null>(null);
  async function wykonaj(sciezka: string, method: 'POST' | 'DELETE') {
    setTrwa(true);
    setBlad(null);
    try {
      await apiFetch(sciezka, { method });
      setPyta(false);
      router.refresh();
    } catch (e) {
      setBlad(tresc(e, 'Nie udało się. Nic nie zostało zmienione.'));
    } finally {
      setTrwa(false);
    }
  }
  const widoczny = status === 'PUBLISHED' || status === 'PENDING';
  return (
    <>
      {blad ? (
        <span className="mj-st zle" role="alert">
          {blad}
        </span>
      ) : null}
      {status === 'PUBLISHED' ? (
        <Link className="vbtn obrys" href={`/panel/wiedza/${id}`}>
          Edytuj
        </Link>
      ) : null}
      {widoczny ? (
        <button
          className="vbtn obrys"
          type="button"
          disabled={trwa}
          onClick={() => void wykonaj(`/guides/${id}/withdraw`, 'POST')}
        >
          Wycofaj
        </button>
      ) : pyta ? (
        <>
          <button
            className="vbtn grozny"
            type="button"
            autoFocus
            disabled={trwa}
            onClick={() => void wykonaj(`/guides/${id}`, 'DELETE')}
          >
            Usuń na zawsze
          </button>
          <button className="vbtn obrys" type="button" onClick={() => setPyta(false)}>
            Zostaw
          </button>
        </>
      ) : (
        <button
          className="vbtn obrys"
          type="button"
          aria-label={`Usuń poradnik „${tytul}”`}
          onClick={() => setPyta(true)}
        >
          Usuń
        </button>
      )}
    </>
  );
}

interface CzescPola {
  title: string;
  body: string;
  images: string[];
}
interface Start {
  id: string | null;
  slug: string | null;
  status: GuideStatus;
  uwaga: string | null;
  title: string;
  summary: string;
  industryId: string;
  czesci: CzescPola[];
}
interface Pola {
  title: string;
  summary: string;
  industryId: string;
  /** `klucz` trzyma tożsamość części przy zmianie kolejności: bez niego zdjęcia zostałyby przy złym tekście. */
  czesci: Array<CzescPola & { klucz: number }>;
}
type Bledy = Partial<Record<string, string>>;

function sprawdz(p: Pola, publikacja: boolean): Bledy {
  const b: Bledy = {};
  if (p.title.trim().length < 8) b.title = 'Tytuł poradnika: min. 8 znaków.';
  if (publikacja && p.summary.trim().length < GUIDE_MIN_SUMMARY)
    b.summary = `Napisz w min. ${GUIDE_MIN_SUMMARY} znakach, komu i w czym pomoże ten poradnik.`;
  for (const c of p.czesci) {
    if (c.title.trim().length < 3) b[`t${c.klucz}`] = 'Nazwij tę część (min. 3 znaki).';
    if (publikacja && c.body.trim().length < GUIDE_MIN_LESSON_BODY)
      b[`b${c.klucz}`] =
        `Ta część ma ${c.body.trim().length} z ${GUIDE_MIN_LESSON_BODY} znaków potrzebnych do publikacji.`;
  }
  return b;
}

function CzescEdytor({
  c,
  nr,
  ile,
  bledy,
  zmien,
  przesun,
  usun,
  wgrywa,
}: {
  c: Pola['czesci'][number];
  nr: number;
  ile: number;
  bledy: Bledy;
  zmien: (zmiana: Partial<CzescPola>) => void;
  przesun: (o: -1 | 1) => void;
  usun: () => void;
  wgrywa: (tak: boolean) => void;
}) {
  const [pyta, setPyta] = useState(false);
  const upload = useImageUpload(
    MAX_GUIDE_LESSON_IMAGES,
    'ACADEMY',
    c.images.map((fileId, i) => ({ fileId, name: `Zdjęcie ${i + 1}` })),
  );
  // Zdjęcia żyją w haku, tekst w rodzicu. Przekazujemy tylko prawdziwą zmianę, inaczej samo otwarcie edytora
  // oznaczałoby poradnik jako zmieniony.
  const ids = upload.images.map((z) => z.fileId).join(',');
  const byly = useRef(ids);
  const zmienRef = useRef(zmien);
  const wgrywaRef = useRef(wgrywa);
  useEffect(() => {
    zmienRef.current = zmien;
    wgrywaRef.current = wgrywa;
  });
  useEffect(() => {
    if (byly.current === ids) return;
    byly.current = ids;
    zmienRef.current({ images: ids ? ids.split(',') : [] });
  }, [ids]);
  useEffect(() => wgrywaRef.current(upload.uploading), [upload.uploading]);

  const t = `t${c.klucz}`;
  const b = `b${c.klucz}`;
  return (
    <fieldset className="fs wd-ed">
      <legend>Część {nr}</legend>
      {ile > 1 ? (
        <div className="wd-ed-ak">
          <button
            type="button"
            className="ikonka"
            aria-label={`Przesuń część ${nr} wyżej`}
            disabled={nr === 1}
            onClick={() => przesun(-1)}
          >
            <Ico n="arrow-up" />
          </button>
          <button
            type="button"
            className="ikonka"
            aria-label={`Przesuń część ${nr} niżej`}
            disabled={nr === ile}
            onClick={() => przesun(1)}
          >
            <Ico n="arrow-down" />
          </button>
          {pyta ? (
            <>
              <button type="button" className="vbtn grozny maly" autoFocus onClick={usun}>
                Usuń część
              </button>
              <button type="button" className="vbtn obrys maly" onClick={() => setPyta(false)}>
                Zostaw
              </button>
            </>
          ) : (
            <button
              type="button"
              className="ikonka"
              aria-label={`Usuń część ${nr}`}
              // Pusta część znika od razu; pytamy tylko, gdy jest co stracić.
              onClick={() => (c.title || c.body || c.images.length ? setPyta(true) : usun())}
            >
              <Ico n="trash" />
            </button>
          )}
        </div>
      ) : null}
      <Pole id={t} etykieta="Tytuł części" blad={bledy[t]}>
        <input
          {...kontrolka(t, bledy[t])}
          type="text"
          maxLength={120}
          value={c.title}
          placeholder={nr === 1 ? 'np. Od czego zacząć' : undefined}
          onChange={(e) => zmien({ title: e.target.value })}
        />
      </Pole>
      <Pole
        id={b}
        etykieta="Treść"
        licznik={`${c.body.trim().length} z min. ${GUIDE_MIN_LESSON_BODY} znaków`}
        blad={bledy[b]}
        pomoc="Pusta linia zaczyna nowy akapit. Linia od „- ” albo „1. ” robi listę."
      >
        <textarea
          {...kontrolka(b, bledy[b])}
          rows={10}
          maxLength={20_000}
          value={c.body}
          onChange={(e) => zmien({ body: e.target.value })}
        />
      </Pole>
      <ZdjeciaPole upload={upload} opis={`Zdjęcia do części ${nr}`}>
        JPEG, PNG lub WebP, do 5 MB. <b>Zobaczy je każdy</b> — bez twarzy, dokumentów i adresów
        klientów.
      </ZdjeciaPole>
    </fieldset>
  );
}

export function EdytorPoradnika({
  start,
  branze,
  sam,
  konto,
}: {
  start: Start;
  branze: Array<{ id: string; name: string }>;
  /** true = publikacja od razu; false = najpierw moderator. */
  sam: boolean;
  /** Id konta do klucza kopii w przeglądarce — z komputera może korzystać więcej osób. */
  konto: string;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const licznik = useRef(start.czesci.length);
  const [id, setId] = useState(start.id);
  // Klucz idzie za id, a nie za adresem z pierwszego wejścia: po zapisaniu nowego szkicu odświeżona strona szuka kopii pod jego id.
  const kopia = `poradnik:${konto}:${id ?? 'nowy'}`;
  const [pola, setPola] = useState<Pola>({
    title: start.title,
    summary: start.summary,
    industryId: start.industryId,
    czesci: start.czesci.map((c, klucz) => ({ ...c, klucz })),
  });
  const polaTeraz = useRef(pola);
  useEffect(() => {
    polaTeraz.current = pola;
  });
  const [bledy, setBledy] = useState<Bledy>({});
  const [blad, setBlad] = useState<string | null>(null);
  const [trwa, setTrwa] = useState<'' | 'zapis' | 'publikacja'>('');
  const [zapisano, setZapisano] = useState(false);
  const [zmieniony, setZmieniony] = useState(false);
  const [podglad, setPodglad] = useState(false);
  const [wgrywane, setWgrywane] = useState<Record<number, boolean>>({});
  const [odzysk, setOdzysk] = useState<Pola | null>(null);

  // Poradnik pisze się godzinę. Zamknięta karta albo rozładowany telefon nie mogą go skasować, więc niezapisany
  // tekst leży w tej przeglądarce do pierwszego udanego zapisu.
  useEffect(() => {
    try {
      const s = window.localStorage.getItem(kopia);
      if (s) setOdzysk(JSON.parse(s) as Pola);
    } catch {
      /* prywatne okno albo uszkodzony zapis — edytor działa bez kopii */
    }
  }, [kopia]);
  useEffect(() => {
    if (!zmieniony) return;
    const z = setTimeout(() => {
      try {
        window.localStorage.setItem(kopia, JSON.stringify(pola));
      } catch {
        /* nic */
      }
    }, 800);
    return () => clearTimeout(z);
  }, [pola, zmieniony, kopia]);
  const usunKopie = () => {
    try {
      window.localStorage.removeItem(kopia);
    } catch {
      /* nic */
    }
  };

  const zmien = (f: (p: Pola) => Pola) => {
    setPola(f);
    setZmieniony(true);
    setZapisano(false);
  };
  const zmienCzesc = (klucz: number, z: Partial<CzescPola>) => {
    zmien((p) => ({
      ...p,
      czesci: p.czesci.map((c) => (c.klucz === klucz ? { ...c, ...z } : c)),
    }));
    setBledy((b) => ({ ...b, [`t${klucz}`]: undefined, [`b${klucz}`]: undefined }));
  };
  const przesun = (i: number, o: -1 | 1) =>
    zmien((p) => {
      const czesci = [...p.czesci];
      const [c] = czesci.splice(i, 1);
      czesci.splice(i + o, 0, c!);
      return { ...p, czesci };
    });

  const szkic = start.status === 'DRAFT' || start.status === 'HIDDEN';

  async function zapisz(publikacja: boolean) {
    setBlad(null);
    // Opublikowany i czekający muszą zostać kompletne także po zwykłym zapisie — API i tak by odmówiło.
    const b = sprawdz(pola, publikacja || !szkic);
    setBledy(b);
    if (Object.keys(b).length) {
      setPodglad(false);
      skupBlad(formRef.current);
      return;
    }
    setTrwa(publikacja ? 'publikacja' : 'zapis');
    const body = JSON.stringify({
      title: pola.title,
      summary: pola.summary,
      industryId: pola.industryId || null,
      lessons: pola.czesci.map((c) => ({
        title: c.title,
        body: c.body,
        imageFileIds: c.images,
      })),
    });
    try {
      let idTeraz = id;
      if (idTeraz) await apiFetch(`/guides/${idTeraz}`, { method: 'PUT', body });
      else {
        idTeraz = (await apiFetch<{ id: string }>('/guides', { method: 'POST', body })).id;
        setId(idTeraz);
        // Adres bez przeładowania: odświeżenie strony ma otworzyć ten sam szkic, a nie pusty „nowy”.
        window.history.replaceState(null, '', `/panel/wiedza/${idTeraz}`);
      }
      usunKopie();
      // Kto pisał dalej w trakcie zapisu, ma nadal niezapisane zmiany.
      const pisalDalej = polaTeraz.current !== pola;
      setZmieniony(pisalDalej);
      if (publikacja) {
        const { status } = await apiFetch<{ status: GuideStatus }>(`/guides/${idTeraz}/submit`, {
          method: 'POST',
        });
        router.push(`/panel/wiedza?wynik=${status === 'PUBLISHED' ? 'opublikowany' : 'wyslany'}`);
        router.refresh();
        return;
      }
      // Bez router.refresh(): po zmianie adresu z „nowy” na id Next montuje edytor od nowa i gubi tekst dopisany po zapisie.
      setZapisano(!pisalDalej);
    } catch (e) {
      setBlad(tresc(e, 'Nie udało się zapisać. Tekst nadal jest w tym oknie — spróbuj ponownie.'));
      skupPasek(formRef.current);
    }
    setTrwa('');
  }

  const trwaWgrywanie = Object.values(wgrywane).some(Boolean);
  const zajety = trwa !== '' || trwaWgrywanie;
  const publikuj = sam ? 'Opublikuj' : 'Wyślij do sprawdzenia';

  return (
    <div className="mj-wf wd-edytor">
      {odzysk ? (
        <Info
          ikona="note-pencil"
          akcje={
            <>
              <button
                className="vbtn obrys maly"
                type="button"
                onClick={() => {
                  licznik.current = odzysk.czesci.length;
                  // Nowe klucze montują części od nowa: zdjęcia trzyma hak, który czyta je tylko na starcie.
                  zmien(() => ({
                    ...odzysk,
                    czesci: odzysk.czesci.map((c) => ({ ...c, klucz: 1000 + licznik.current++ })),
                  }));
                  setOdzysk(null);
                }}
              >
                Przywróć
              </button>
              <button
                className="vbtn tekst"
                type="button"
                onClick={() => {
                  usunKopie();
                  setOdzysk(null);
                }}
              >
                Odrzuć
              </button>
            </>
          }
        >
          W tej przeglądarce jest niezapisana wersja tego poradnika
          {odzysk.title ? `: „${odzysk.title}”` : ''}.
        </Info>
      ) : null}
      {start.uwaga && start.status !== 'PUBLISHED' ? (
        <Info ikona="chat-teardrop-text">
          <b>Moderator napisał:</b> {start.uwaga}
        </Info>
      ) : null}
      {start.status === 'PUBLISHED' && !sam ? (
        <Info ikona="hourglass-medium">
          Po zapisaniu zmian poradnik zniknie ze strony do czasu ponownego sprawdzenia przez
          moderatora.
        </Info>
      ) : null}
      {blad ? (
        <Info ikona="warning-circle" rodzaj="zle">
          {blad}
        </Info>
      ) : null}
      <form
        ref={formRef}
        noValidate
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void zapisz(false);
        }}
      >
        {/* Podgląd chowa pola, ale ich nie odmontowuje — inaczej zdjęcia w trakcie wgrywania by przepadły. */}
        <div hidden={!podglad} className="wd-art">
          <h2 className="wd-tyt">{pola.title || 'Tytuł poradnika'}</h2>
          <p className="wd-lead">{pola.summary || 'Wstęp'}</p>
          <CzesciPoradnika
            czesci={pola.czesci.map((c) => ({ ...c, id: String(c.klucz), title: c.title || '…' }))}
          />
        </div>
        <div hidden={podglad}>
          <fieldset className="fs">
            <legend>O czym to jest</legend>
            <Pole
              id="title"
              etykieta="Tytuł"
              blad={bledy.title}
              licznik={`${pola.title.length} z 140`}
            >
              <input
                {...kontrolka('title', bledy.title)}
                type="text"
                maxLength={140}
                value={pola.title}
                placeholder="np. Jak przygotować dom do montażu pompy ciepła"
                onChange={(e) => {
                  zmien((p) => ({ ...p, title: e.target.value }));
                  setBledy((b) => ({ ...b, title: undefined }));
                }}
              />
            </Pole>
            <Pole
              id="summary"
              etykieta="Wstęp"
              blad={bledy.summary}
              licznik={`${pola.summary.length} z 400`}
              pomoc="Dwa zdania: dla kogo to jest i co będzie umiał po przeczytaniu."
            >
              <textarea
                {...kontrolka('summary', bledy.summary)}
                rows={3}
                maxLength={400}
                value={pola.summary}
                onChange={(e) => {
                  zmien((p) => ({ ...p, summary: e.target.value }));
                  setBledy((b) => ({ ...b, summary: undefined }));
                }}
              />
            </Pole>
            <Pole id="industryId" etykieta="Branża">
              <select
                id="industryId"
                value={pola.industryId}
                onChange={(e) => zmien((p) => ({ ...p, industryId: e.target.value }))}
              >
                <option value="">Dla każdej branży</option>
                {branze.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </Pole>
          </fieldset>
          {pola.czesci.map((c, i) => (
            <CzescEdytor
              key={c.klucz}
              c={c}
              nr={i + 1}
              ile={pola.czesci.length}
              bledy={bledy}
              zmien={(z) => zmienCzesc(c.klucz, z)}
              przesun={(o) => przesun(i, o)}
              usun={() =>
                zmien((p) => ({ ...p, czesci: p.czesci.filter((x) => x.klucz !== c.klucz) }))
              }
              wgrywa={(tak) =>
                setWgrywane((w) => (Boolean(w[c.klucz]) === tak ? w : { ...w, [c.klucz]: tak }))
              }
            />
          ))}
          {pola.czesci.length < MAX_GUIDE_LESSONS ? (
            <button
              className="vbtn obrys wd-dodaj"
              type="button"
              onClick={() =>
                zmien((p) => ({
                  ...p,
                  czesci: [
                    ...p.czesci,
                    { klucz: 1000 + licznik.current++, title: '', body: '', images: [] },
                  ],
                }))
              }
            >
              <Ico n="plus" />
              Dodaj część
            </button>
          ) : null}
        </div>
        <div className="fm-pasek">
          <button className="vbtn tekst" type="button" onClick={() => setPodglad((x) => !x)}>
            <Ico n={podglad ? 'pencil-simple' : 'eye'} />
            {podglad ? 'Wróć do pisania' : 'Podgląd'}
          </button>
          <span className="sp" role="status">
            {zapisano ? 'Zapisano' : ''}
          </span>
          <button className={`vbtn ${szkic ? 'obrys' : 'glowny'}`} type="submit" disabled={zajety}>
            {trwa === 'zapis' ? 'Zapisuję…' : szkic ? 'Zapisz szkic' : 'Zapisz zmiany'}
          </button>
          {szkic ? (
            <button
              className="vbtn glowny"
              type="button"
              disabled={zajety}
              onClick={() => void zapisz(true)}
            >
              {trwa === 'publikacja' ? 'Wysyłam…' : publikuj}
            </button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
