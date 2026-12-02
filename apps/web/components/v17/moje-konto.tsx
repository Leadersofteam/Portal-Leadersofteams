'use client';

import { useState } from 'react';
import type { ReactNode } from 'react';

import { ApiRequestError, apiFetch } from '@/lib/api';
import { clearSessionCache } from '@/lib/use-session';

import { Info, Pole } from './formy';
import { Ico } from './ico';

// API nie wymaga potwierdzenia (DELETE /me bez treści), więc zostaje dotychczasowe słowo — nie adres e-mail z makiety.
const SLOWO = 'USUWAM';
const tresc = (e: unknown, zapas: string) => (e instanceof ApiRequestError ? e.message : zapas);

export function Digest({ poczatkowoWylaczone }: { poczatkowoWylaczone: boolean }) {
  const [wylaczone, setWylaczone] = useState(poczatkowoWylaczone);
  const [trwa, setTrwa] = useState(false);
  const [blad, setBlad] = useState<string | null>(null);
  async function przelacz() {
    setBlad(null);
    setTrwa(true);
    try {
      await apiFetch('/me/digest', {
        method: 'POST',
        body: JSON.stringify({ optedOut: !wylaczone }),
      });
      setWylaczone(!wylaczone);
    } catch (e) {
      setBlad(tresc(e, 'Nie udało się zapisać zmiany.'));
    } finally {
      setTrwa(false);
    }
  }
  return (
    <section className="mj-blok">
      <h3>Powiadomienia e-mail</h3>
      <div className="mj-przel">
        <p>
          Maile o tym, co wymaga Twojej reakcji, i raz dziennie zbiorcze podsumowanie. Reset hasła i
          weryfikacja adresu działają niezależnie.
        </p>
        <button
          type="button"
          role="switch"
          aria-checked={!wylaczone}
          aria-label="Powiadomienia e-mail"
          disabled={trwa}
          onClick={() => void przelacz()}
        />
      </div>
      {blad ? (
        <Info ikona="warning-circle" rodzaj="zle">
          {blad}
        </Info>
      ) : null}
    </section>
  );
}

export function KontoDane({ fakty, poczta }: { fakty: ReactNode; poczta: ReactNode }) {
  const [dane, setDane] = useState<'' | 'trwa' | 'gotowe'>('');
  const [bladDanych, setBladDanych] = useState<string | null>(null);
  const [okno, setOkno] = useState(false);
  const [slowo, setSlowo] = useState('');
  const [usuwa, setUsuwa] = useState(false);
  const [bladUsuwania, setBladUsuwania] = useState<string | null>(null);
  const [wylogowuje, setWylogowuje] = useState(false);

  async function pobierz() {
    setBladDanych(null);
    setDane('trwa');
    try {
      const d = await apiFetch<Record<string, unknown>>('/me/export');
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(d, null, 2)], { type: 'application/json;charset=utf-8' }),
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = `leaders-of-teams-moje-dane-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setDane('gotowe');
    } catch (e) {
      setBladDanych(tresc(e, 'Nie udało się przygotować pliku.'));
      setDane('');
    }
  }

  async function usun() {
    setBladUsuwania(null);
    setUsuwa(true);
    try {
      await apiFetch('/me', { method: 'DELETE' });
      clearSessionCache();
      window.location.assign('/');
    } catch (e) {
      setBladUsuwania(
        tresc(e, 'Nie udało się usunąć konta. Spróbuj za chwilę; nic nie zostało zmienione.'),
      );
      setUsuwa(false);
    }
  }

  // Twarda nawigacja — powód opisany w app/panel/logout-button.tsx (router cache po wylogowaniu).
  async function wyloguj() {
    setWylogowuje(true);
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } finally {
      clearSessionCache();
      window.location.assign('/');
    }
  }

  return (
    <>
      {dane === 'gotowe' ? (
        <div style={{ margin: '8px 20px 0' }}>
          <Info ikona="check-circle" rodzaj="ok">
            <b>Plik z danymi jest gotowy.</b> Pobrał się na Twoje urządzenie (JSON).
          </Info>
        </div>
      ) : null}
      {okno ? (
        <div className="mj-okno" role="alertdialog" aria-labelledby="ok">
          <h3 id="ok">Usunąć konto?</h3>
          <p>Tej operacji nie cofniesz. Wpisz {SLOWO}, żeby potwierdzić.</p>
          <Pole id="pot" etykieta="Potwierdzenie" blad={bladUsuwania}>
            <input
              id="pot"
              autoComplete="off"
              placeholder={SLOWO}
              value={slowo}
              autoFocus
              aria-invalid={bladUsuwania ? true : undefined}
              aria-describedby={bladUsuwania ? 'pot-e' : undefined}
              onChange={(e) => setSlowo(e.target.value)}
            />
          </Pole>
          <div className="mj-przyciski" style={{ padding: '12px 0 0' }}>
            <button
              className="vbtn grozny"
              type="button"
              disabled={slowo.trim() !== SLOWO || usuwa}
              onClick={() => void usun()}
            >
              <Ico n="trash" />
              {usuwa ? 'Usuwam…' : 'Usuń konto na stałe'}
            </button>
            <button
              className="vbtn obrys"
              type="button"
              onClick={() => {
                setOkno(false);
                setSlowo('');
                setBladUsuwania(null);
              }}
            >
              Anuluj
            </button>
          </div>
        </div>
      ) : null}
      {fakty}
      {poczta}
      <section className="mj-blok">
        <h3>Pobierz swoje dane</h3>
        <p>
          Plik JSON z profilem, usługami, ofertami, wpisami i ocenami. Przygotowujemy go od ręki.
        </p>
        {bladDanych ? (
          <Info ikona="warning-circle" rodzaj="zle">
            {bladDanych}
          </Info>
        ) : null}
        <button
          className="vbtn obrys"
          type="button"
          disabled={dane === 'trwa'}
          onClick={() => void pobierz()}
        >
          <Ico n="download-simple" />
          {dane === 'trwa' ? 'Przygotowuję…' : 'Pobierz dane'}
        </button>
      </section>
      {okno ? null : (
        <section className="mj-blok groza">
          <h3>Usuń konto</h3>
          {/* Opis MUSI zgadzać się z identity/service.ts → anonymizeAccount. */}
          <p>Co znika bezpowrotnie:</p>
          <ul>
            <li>e-mail, nazwa, hasło, awatar i wgrane pliki,</li>
            <li>profil Lidera i portfolio; usługi trafiają do archiwum,</li>
            <li>obserwowania, reakcje, zapisane i ulubione.</li>
          </ul>
          <p>
            Co zostaje, ale bez powiązania z Tobą: wpisy i odpowiedzi (jako „treść usunięta”), oceny
            liczbowe, zlecenia firmy i zanonimizowany rejestr punktów.
          </p>
          <button className="vbtn grozny" type="button" onClick={() => setOkno(true)}>
            <Ico n="trash" />
            Usuń konto
          </button>
        </section>
      )}
      <div className="mj-przyciski" style={{ paddingBottom: 24 }}>
        <button
          className="vbtn obrys"
          type="button"
          disabled={wylogowuje}
          onClick={() => void wyloguj()}
        >
          <Ico n="sign-out" />
          {wylogowuje ? 'Wylogowywanie…' : 'Wyloguj się'}
        </button>
      </div>
    </>
  );
}
