'use client';

// Formularz zaproszenia (P3, moje.js → panelZapros). Bez listy „kogo zaprosiłem” i bez licznika — tak ma zostać (ADR-004).
import Link from 'next/link';
import { useState } from 'react';
import type { FormEvent } from 'react';

import { ApiRequestError, apiFetch } from '@/lib/api';

import { Info, Pole } from './formy';
import { Ico } from './ico';

export function ZaprosForm() {
  const [bladPola, setBladPola] = useState<string | null>(null);
  const [blad, setBlad] = useState<string | null>(null);
  const [wyslano, setWyslano] = useState(false);
  const [trwa, setTrwa] = useState(false);

  async function wyslij(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formularz = e.currentTarget;
    const dane = new FormData(formularz);
    const email = String(dane.get('email') ?? '').trim();
    const message = String(dane.get('message') ?? '').trim();
    setBlad(null);
    setWyslano(false);
    // Własna walidacja zamiast dymka przeglądarki: błąd ma stać pod polem, jak w makiecie.
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setBladPola('Wpisz poprawny adres e-mail.');
      return;
    }
    setBladPola(null);
    setTrwa(true);
    try {
      await apiFetch('/me/invitations', {
        method: 'POST',
        body: JSON.stringify({ email, ...(message ? { message } : {}) }),
      });
      setWyslano(true);
      formularz.reset();
    } catch (err) {
      setBlad(err instanceof ApiRequestError ? err.message : 'Coś poszło nie tak.');
    } finally {
      setTrwa(false);
    }
  }

  return (
    <div className="mj-wf">
      <p className="mj-wstep" style={{ padding: '4px 0 0' }}>
        Znasz kogoś, kto prowadzi zespoły albo realizuje projekty? Wyślemy w Twoim imieniu jeden
        e-mail z linkiem do Drogi Lidera.
      </p>
      <Info ikona="seal-check">
        <b>Nic za to nie dostajesz.</b> Żadnych punktów, prowizji ani miejsca w „strukturze”. Nie
        zapisujemy też, kto kogo zaprosił. <Link href="/drabinka">Dlaczego tak?</Link>
      </Info>
      {wyslano ? (
        <div className="info ok" role="status" data-testid="invite-sent">
          <Ico n="check-circle" />
          <div>
            <b>Zaproszenie wysłane.</b> Dziękujemy, że polecasz Portal.
          </div>
        </div>
      ) : null}
      {blad ? (
        <Info ikona="warning-circle" rodzaj="zle">
          <b>Nie wysłaliśmy zaproszenia.</b> {blad}
        </Info>
      ) : null}
      <form onSubmit={(e) => void wyslij(e)} noValidate>
        <div className="fs" style={{ marginTop: 16 }}>
          <Pole id="em" etykieta="Adres e-mail osoby, którą zapraszasz" blad={bladPola}>
            <input
              id="em"
              name="email"
              type="email"
              placeholder="imie@firma.pl"
              autoComplete="off"
              aria-invalid={bladPola ? true : undefined}
              aria-describedby={bladPola ? 'em-e' : undefined}
            />
          </Pole>
          <Pole id="wiad" etykieta="Kilka słów od Ciebie" licznik="opcjonalnie">
            <textarea id="wiad" name="message" rows={3} maxLength={500} />
          </Pole>
        </div>
        <div className="mj-pasek">
          <span className="sp" />
          <button className="vbtn glowny" type="submit" disabled={trwa}>
            <Ico n="paper-plane-tilt" />
            {trwa ? 'Wysyłanie…' : 'Wyślij zaproszenie'}
          </button>
        </div>
      </form>
    </div>
  );
}
