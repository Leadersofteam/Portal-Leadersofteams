'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { ApiRequestError, apiFetch } from '@/lib/api';

import { Ico } from './ico';
import type { IcoName } from './ico';
import { Znak } from './rama';
import { TloSiec } from './tlo-siec';

type Stan = 'sprawdzam' | 'ok' | 'zly-token' | 'brak-tokenu' | 'blad';

/**
 * Każdy stan ma własny komunikat: token jest jednorazowy i wygasa po dobie, więc ogólne „coś poszło nie tak”
 * zostawiałoby człowieka bez pojęcia, czy ma prosić o nowy link, czy konto już działa.
 * Wylogowanemu NIE dajemy pola na adres — otwierałoby sprawdzanie, kto ma konto (S19 pkt 4).
 */
export function PotwierdzAdres() {
  const [stan, setStan] = useState<Stan>('sprawdzam');
  const [zalogowany, setZalogowany] = useState<boolean | null>(null);
  const [nowy, setNowy] = useState<'' | 'trwa' | 'wyslany' | 'blad'>('');
  const zaczete = useRef(false);

  function sprawdz() {
    const token = new URLSearchParams(window.location.search).get('token');
    if (!token) return setStan('brak-tokenu');
    setStan('sprawdzam');
    apiFetch<{ verified?: boolean }>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    })
      .then((r) => setStan(r.verified ? 'ok' : 'zly-token'))
      .catch((e) => setStan(e instanceof ApiRequestError && e.status < 500 ? 'zly-token' : 'blad'));
  }
  useEffect(() => {
    // Token jest JEDNORAZOWY, a React w trybie deweloperskim uruchamia efekty dwa razy: drugie wywołanie
    // pokazałoby błąd po udanym potwierdzeniu.
    if (zaczete.current) return;
    zaczete.current = true;
    sprawdz();
    apiFetch<{ user: { id: string } | null }>('/auth/me')
      .then((r) => setZalogowany(Boolean(r?.user)))
      .catch(() => setZalogowany(false));
  }, []);

  async function wyslijNowy() {
    setNowy('trwa');
    try {
      await apiFetch('/auth/resend-verification', { method: 'POST' });
      setNowy('wyslany');
    } catch {
      setNowy('blad');
    }
  }

  const doPanelu = (
    <Link className="vbtn obrys" href="/panel">
      Wróć do panelu
    </Link>
  );
  const zaloguj = (
    <Link className="vbtn glowny" href="/logowanie">
      Zaloguj się
    </Link>
  );
  let w: [IcoName, '' | 'ok' | 'zle', string, string, ReactNode];
  if (stan === 'sprawdzam')
    w = ['circle-notch', '', 'Sprawdzamy link…', 'To potrwa chwilę. Nie zamykaj tej strony.', null];
  else if (stan === 'ok')
    w = [
      'check-circle',
      'ok',
      'Adres e-mail potwierdzony',
      // Makieta obiecywała „możesz publikować usługi i składać oferty” — konto mogło to robić także przed potwierdzeniem.
      'Gotowe. Powiadomienia o zleceniach i ofertach będą trafiać na ten adres.',
      // Link z maila otwiera się często w innej przeglądarce niż ta, w której człowiek jest zalogowany.
      zalogowany === false ? (
        zaloguj
      ) : (
        <Link className="vbtn glowny" href="/panel">
          Przejdź do panelu
        </Link>
      ),
    ];
  else if (stan === 'brak-tokenu')
    w = [
      'envelope-simple',
      '',
      'Brakuje linku potwierdzającego',
      'Otwórz link z wiadomości, którą wysłaliśmy po rejestracji. Jeśli jej nie ma, sprawdź folder ze spamem.',
      zalogowany === false ? zaloguj : doPanelu,
    ];
  else if (stan === 'blad')
    w = [
      'cloud-slash',
      'zle',
      'Nie udało się sprawdzić linku',
      'To po naszej stronie, a link nadal jest ważny. Spróbuj ponownie za chwilę.',
      <button key="p" className="vbtn glowny" type="button" onClick={sprawdz}>
        <Ico n="arrow-clockwise" />
        Spróbuj ponownie
      </button>,
    ];
  else if (nowy === 'wyslany')
    w = [
      'envelope-simple',
      'ok',
      'Nowy link jest w drodze',
      'Sprawdź skrzynkę, także folder ze spamem. Link działa jedną dobę.',
      doPanelu,
    ];
  else
    w = [
      'link-break',
      'zle',
      'Ten link jest nieprawidłowy, już zużyty albo wygasł',
      nowy === 'blad'
        ? 'Nie udało się wysłać nowego linku. Spróbuj ponownie za kilka minut.'
        : zalogowany
          ? 'Link działa jedną dobę i tylko raz. Wyślij sobie nowy.'
          : 'Zaloguj się, a wyślemy nowy link z poziomu panelu.',
      zalogowany ? (
        <>
          <button
            className="vbtn glowny"
            type="button"
            disabled={nowy === 'trwa'}
            onClick={() => void wyslijNowy()}
          >
            <Ico n="paper-plane-tilt" />
            {nowy === 'trwa' ? 'Wysyłam…' : 'Wyślij nowy link'}
          </button>
          {doPanelu}
        </>
      ) : (
        zaloguj
      ),
    ];
  const [ikona, rodzaj, tytul, opis, akcje] = w;
  return (
    <div className="v17">
      <TloSiec />
      <header className="gora">
        <Link className="znak" href="/feed">
          <Znak />
          <span>Portal Liderów</span>
        </Link>
        {zalogowany === false ? (
          <Link className="vbtn obrys" href="/logowanie">
            Zaloguj się
          </Link>
        ) : null}
      </header>
      <main className="kolumna mj-weryf" id="tresc">
        {/* Klucz = stan: czytnik ekranu dostaje nowy komunikat, a nie podmianę tekstu w starym. */}
        <div
          key={`${stan}${nowy}`}
          className={`mj-karta-st${rodzaj ? ` ${rodzaj}` : ''}`}
          role={rodzaj === 'zle' ? 'alert' : 'status'}
        >
          <span className="ik">
            <Ico n={ikona} />
          </span>
          <h1>{tytul}</h1>
          <p>{opis}</p>
          {akcje ? <div className="ak">{akcje}</div> : null}
        </div>
      </main>
    </div>
  );
}
