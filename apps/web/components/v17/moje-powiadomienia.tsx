'use client';

// /powiadomienia (P3, moje.js → powiadomienia). Filtry i „Pokaż więcej” działają na liście w przeglądarce.
import Link from 'next/link';
import { useState } from 'react';

import { apiFetch } from '@/lib/api';
import { notificationHref, notificationMessage } from '@/lib/labels';
import { plural } from '@/lib/v17';

import { Info } from './formy';
import { Ico } from './ico';
import type { IcoName } from './ico';
import { odswiezLicznik } from './licznik';

export interface Powiadomienie {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
  /** Gotowy podpis czasu z serwera; wiersze doczytane w przeglądarce liczą go same. */
  czas?: string;
}

type Rodzaj = 'zlecenia' | 'pytania' | 'drabinka';
const FILTRY: Array<['' | Rodzaj, string]> = [
  ['', 'Wszystkie'],
  ['zlecenia', 'Zlecenia i usługi'],
  ['pytania', 'Pytania i grupy'],
  ['drabinka', 'Drabinka'],
];

/** Typ → rodzaj, ikona i zdanie „co dalej”. Nieznany typ (nowsze API) dostaje dzwonek i trafia do „Wszystkie”. */
const TYPY: Record<string, [Rodzaj, IcoName, string]> = {
  leader_invited: ['zlecenia', 'envelope-simple', 'Złóż ofertę albo odpowiedz „nie tym razem”'],
  order_matching: ['zlecenia', 'clipboard-text', 'Możesz złożyć ofertę'],
  invitation_declined: ['zlecenia', 'user-plus', 'Możesz zaprosić kogoś innego'],
  offer_submitted: ['zlecenia', 'scales', 'Porównaj oferty, zanim wybierzesz Lidera'],
  offer_message: ['zlecenia', 'chat-teardrop-text', 'Rozmowa o ofercie'],
  offer_accepted: ['zlecenia', 'handshake', 'Umów z firmą początek prac'],
  order_delivered: ['zlecenia', 'package', 'Potem obie strony wystawiają oceny'],
  order_confirmed: ['zlecenia', 'star', 'Wystaw ocenę — obie publikują się naraz'],
  inquiry_created: ['zlecenia', 'chat-teardrop-text', 'Firma czeka na odpowiedź'],
  inquiry_message: ['zlecenia', 'chat-teardrop-text', 'Rozmowa o usłudze'],
  review_received: ['drabinka', 'star', 'Zobacz punkty za tę pracę'],
  level_achieved: ['drabinka', 'ladder', 'Szczebel już Ci nie przepadnie'],
  answer_accepted: ['drabinka', 'seal-check', 'Punkty dojrzewają 7 dni'],
  answer_received: ['pytania', 'chats-circle', 'Uznaj ją, jeśli rozwiązuje problem'],
  membership_requested: ['pytania', 'users-three', 'Przyjmij albo odrzuć prośbę'],
  membership_accepted: ['pytania', 'users-three', 'Możesz już pytać i odpowiadać'],
  group_moderator_granted: ['pytania', 'users-three', 'Otwórz grupę'],
  post_commented: ['pytania', 'chats-circle', 'Zobacz rozmowę'],
  user_mentioned: ['pytania', 'chats-circle', 'Zobacz wpis'],
  post_quoted: ['pytania', 'chats-circle', 'Zobacz wpis'],
  guide_submitted: ['pytania', 'book-open', 'Autor czeka na odpowiedź'],
  guide_approved: ['pytania', 'book-open', 'Możesz wysłać link klientom'],
  guide_returned: ['pytania', 'note-pencil', 'Popraw go i wyślij jeszcze raz'],
};

/** Drugi wiersz: tytuł zlecenia lub usługi, jeśli nie ma go już w zdaniu; inaczej co z tym zrobić. */
function kontekst(n: Powiadomienie, zdanie: string): string {
  if (n.type === 'guide_returned' && typeof n.payload.note === 'string' && n.payload.note)
    return `„${n.payload.note}”`;
  const tytul = n.payload.orderTitle ?? n.payload.listingTitle;
  if (typeof tytul === 'string' && tytul && !zdanie.includes(tytul)) return tytul;
  return TYPY[n.type]?.[2] ?? '';
}

const dataKrotka = (iso: string) =>
  new Date(iso).toLocaleDateString('pl-PL', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'Europe/Warsaw',
  });

export function ListaPowiadomien({
  start,
  dalej,
  nieprzeczytane,
}: {
  start: Powiadomienie[];
  dalej: string | null;
  /** Wszystkie nieprzeczytane, także te poza pierwszą porcją. */
  nieprzeczytane: number;
}) {
  const [lista, setLista] = useState(start);
  const [kursor, setKursor] = useState(dalej);
  const [nowe, setNowe] = useState(nieprzeczytane);
  const [filtr, setFiltr] = useState<'' | Rodzaj>('');
  const [trwa, setTrwa] = useState<'' | 'wiecej' | 'wszystkie'>('');
  const [blad, setBlad] = useState<string | null>(null);

  async function wiecej() {
    setTrwa('wiecej');
    setBlad(null);
    try {
      const d = await apiFetch<{ notifications: Powiadomienie[]; nextCursor: string | null }>(
        `/me/notifications?cursor=${encodeURIComponent(kursor!)}`,
      );
      setLista((l) => [...l, ...d.notifications.filter((n) => !l.some((x) => x.id === n.id))]);
      setKursor(d.nextCursor);
    } catch {
      setBlad('Nie udało się wczytać starszych powiadomień. Spróbuj ponownie.');
    }
    setTrwa('');
  }

  async function wszystkie() {
    setTrwa('wszystkie');
    setBlad(null);
    try {
      await apiFetch('/me/notifications/read', {
        method: 'POST',
        body: JSON.stringify({ all: true }),
      });
      const teraz = new Date().toISOString();
      setLista((l) => l.map((n) => ({ ...n, readAt: n.readAt ?? teraz })));
      setNowe(0);
      odswiezLicznik();
    } catch {
      setBlad('Nie udało się oznaczyć powiadomień. Spróbuj ponownie.');
    }
    setTrwa('');
  }

  // Otwarte = przeczytane. `keepalive`, bo klik od razu zmienia stronę, a żądanie ma dojść mimo to.
  function otworz(n: Powiadomienie) {
    if (n.readAt) return;
    void apiFetch('/me/notifications/read', {
      method: 'POST',
      body: JSON.stringify({ ids: [n.id] }),
      keepalive: true,
    }).then(odswiezLicznik, () => undefined);
  }

  const widoczne = lista.filter((n) => !filtr || TYPY[n.type]?.[0] === filtr);
  return (
    <>
      <p className="mj-wstep">
        {nowe
          ? `${nowe} ${plural(nowe, 'nowe', 'nowe', 'nowych')}, reszta przeczytana. Najnowsze na górze.`
          : 'Wszystko przeczytane. Najnowsze na górze.'}
      </p>
      <div className="mj-przyciski mj-pow-pasek">
        <div className="filtry" data-przesuw role="toolbar" aria-label="Rodzaj powiadomień">
          {FILTRY.map(([k, t]) => (
            <button
              key={t}
              className="filtr"
              type="button"
              aria-pressed={filtr === k}
              onClick={() => setFiltr(k)}
            >
              {t}
            </button>
          ))}
        </div>
        {nowe ? (
          <button
            className="vbtn obrys"
            type="button"
            disabled={trwa !== ''}
            onClick={() => void wszystkie()}
          >
            <Ico n="checks" />
            {trwa === 'wszystkie' ? 'Oznaczam…' : 'Oznacz wszystkie jako przeczytane'}
          </button>
        ) : null}
      </div>
      {blad ? (
        <div className="mj-wf">
          <Info ikona="warning-circle" rodzaj="zle">
            {blad}
          </Info>
        </div>
      ) : null}
      {widoczne.length ? (
        <ul className="mj-lista mj-pow">
          {widoczne.map((n) => {
            const zdanie = notificationMessage(n.type, n.payload);
            return (
              <li key={n.id}>
                <Link
                  className="mj-w"
                  href={notificationHref(n.type, n.payload)}
                  onClick={() => otworz(n)}
                >
                  <span className="mj-ik">
                    <Ico n={TYPY[n.type]?.[1] ?? 'bell'} />
                  </span>
                  <div className="mj-t">
                    <b>
                      {n.readAt ? null : <span className="mj-nowe">nowe</span>}
                      {zdanie}
                    </b>
                    <small>{kontekst(n, zdanie)}</small>
                  </div>
                  <div className="mj-p">
                    <time dateTime={n.createdAt}>{n.czas ?? dataKrotka(n.createdAt)}</time>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mj-pusta">
          {kursor
            ? 'W najnowszych nie ma nic tego rodzaju. Wczytaj starsze.'
            : 'Nie masz powiadomień tego rodzaju.'}
        </p>
      )}
      {kursor ? (
        <div className="wiecej">
          <button
            className="vbtn obrys"
            type="button"
            disabled={trwa !== ''}
            onClick={() => void wiecej()}
          >
            {trwa === 'wiecej' ? 'Wczytuję…' : 'Pokaż więcej'}
          </button>
        </div>
      ) : null}
    </>
  );
}
