'use client';

// P3 /panel/uslugi i /panel/oferty — działania, których makieta nie rysuje w wierszu, a stary ekran miał:
// publikacja/wstrzymanie usługi i wycofanie złożonej oferty. Bez nich V17 odebrałby funkcję (formularz
// edycji V17 nie zmienia statusu usługi, a strona zlecenia nie wycofuje oferty).
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { ApiRequestError, apiFetch } from '@/lib/api';

import { Info } from './formy';
import { Ico } from './ico';
import { Sekcja, Wiersz } from './moje';

const tresc = (e: unknown, zapas: string) => (e instanceof ApiRequestError ? e.message : zapas);

export function AkcjaUslugi({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [trwa, setTrwa] = useState(false);
  const [blad, setBlad] = useState<string | null>(null);
  const akcja =
    status === 'PUBLISHED'
      ? (['pause', 'Wstrzymaj'] as const)
      : status === 'DRAFT' || status === 'PAUSED'
        ? (['publish', 'Opublikuj'] as const)
        : null;
  if (!akcja) return null;
  async function wykonaj() {
    if (!akcja) return;
    setTrwa(true);
    setBlad(null);
    try {
      await apiFetch(`/listings/${id}/${akcja[0]}`, { method: 'POST' });
      router.refresh();
    } catch (e) {
      setBlad(tresc(e, 'Nie udało się zmienić statusu usługi.'));
    } finally {
      setTrwa(false);
    }
  }
  return (
    <>
      {blad ? (
        <span className="mj-st zle" role="alert">
          {blad}
        </span>
      ) : null}
      <button className="vbtn obrys" type="button" disabled={trwa} onClick={() => void wykonaj()}>
        {akcja[1]}
      </button>
    </>
  );
}

export interface OfertaWiersz {
  id: string;
  tytul: string;
  firma: string;
  status: string;
  etykieta: string;
  ok: boolean;
  kwota: string;
  cta: string;
}

export function ListaOfert({ oferty }: { oferty: OfertaWiersz[] }) {
  const router = useRouter();
  const [okno, setOkno] = useState<OfertaWiersz | null>(null);
  const [trwa, setTrwa] = useState(false);
  const [blad, setBlad] = useState<string | null>(null);

  async function wycofaj(o: OfertaWiersz) {
    setTrwa(true);
    setBlad(null);
    try {
      await apiFetch(`/offers/${o.id}/withdraw`, { method: 'POST' });
      setOkno(null);
      router.refresh();
    } catch (e) {
      setBlad(tresc(e, 'Nie udało się wycofać oferty. Nic nie zostało zmienione.'));
    } finally {
      setTrwa(false);
    }
  }

  return (
    <>
      {okno ? (
        <div className="mj-okno" role="alertdialog" aria-labelledby="ow">
          <h3 id="ow">Wycofać ofertę?</h3>
          {/* API przepuszcza wycofanie tylko raz na zlecenie (stary ekran: „nie złożysz już drugiej oferty”).
              Makieta obiecywała nową ofertę — tu mówimy prawdę o regule serwisu. */}
          <p>
            „{okno.tytul}” · {okno.kwota}. Firma przestanie ją widzieć na liście ofert. Do tego
            zlecenia nie złożysz już drugiej oferty.
          </p>
          {blad ? (
            <Info ikona="warning-circle" rodzaj="zle">
              {blad}
            </Info>
          ) : null}
          <div className="mj-przyciski" style={{ padding: 0 }}>
            <button
              className="vbtn grozny"
              type="button"
              autoFocus
              disabled={trwa}
              onClick={() => void wycofaj(okno)}
            >
              {trwa ? 'Wycofuję…' : 'Tak, wycofaj'}
            </button>
            <button className="vbtn obrys" type="button" onClick={() => setOkno(null)}>
              Zostaw ofertę
            </button>
          </div>
        </div>
      ) : null}
      <Sekcja
        id="o1"
        tytul="Twoje oferty"
        pusta={
          oferty.length
            ? undefined
            : 'Nie złożyłeś jeszcze żadnej oferty. Zlecenia z Twojej branży znajdziesz w katalogu.'
        }
      >
        {oferty.map((o) => (
          <Wiersz
            key={o.id}
            ikona="paper-plane-tilt"
            tytul={o.tytul}
            opis={
              <>
                {o.firma} · <span className={`mj-st${o.ok ? ' ok' : ''}`}>{o.etykieta}</span> ·{' '}
                {o.kwota}
              </>
            }
            cta={o.cta}
            href={`/oferty/${o.id}`}
            dodatek={
              o.status === 'SUBMITTED' ? (
                <button
                  className="vbtn obrys"
                  type="button"
                  onClick={() => {
                    setBlad(null);
                    setOkno(o);
                  }}
                >
                  <Ico n="x" />
                  Wycofaj
                </button>
              ) : null
            }
          />
        ))}
      </Sekcja>
      {oferty.length ? null : (
        <div className="mj-przyciski">
          <Link className="vbtn glowny" href="/zlecenia">
            Przeglądaj zlecenia
          </Link>
        </div>
      )}
    </>
  );
}
