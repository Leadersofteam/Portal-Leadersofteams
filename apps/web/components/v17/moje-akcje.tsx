'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { apiFetch } from '@/lib/api';

import { Ico } from './ico';

// Baner niepotwierdzonego adresu. Błąd wysyłki pokazujemy tu słowem na przycisku — milczący przycisk wyglądał jak martwy.
export function BanerAdresu({ email }: { email: string }) {
  const [stan, setStan] = useState<'' | 'trwa' | 'wyslano' | 'blad'>('');
  async function wyslij() {
    setStan('trwa');
    try {
      await apiFetch('/auth/resend-verification', { method: 'POST' });
      setStan('wyslano');
    } catch {
      setStan('blad');
    }
  }
  return (
    <div className="info" role="status" style={{ margin: '8px 20px 0' }}>
      <Ico n="envelope-simple" />
      <div>
        <b>Potwierdź adres e-mail.</b> Wysłaliśmy link na {email}; bez niego nie opublikujesz usługi
        ani oferty.
      </div>
      <div className="ak">
        <button
          className="vbtn obrys"
          type="button"
          onClick={() => void wyslij()}
          disabled={stan === 'trwa' || stan === 'wyslano'}
        >
          <Ico n="paper-plane-tilt" />
          {stan === 'wyslano'
            ? 'Wysłano nowy link'
            : stan === 'blad'
              ? 'Nie udało się — spróbuj ponownie'
              : 'Wyślij link ponownie'}
        </button>
      </div>
    </div>
  );
}

export function UkryjListe() {
  const router = useRouter();
  const [trwa, setTrwa] = useState(false);
  async function ukryj() {
    setTrwa(true);
    try {
      await apiFetch('/me/onboarding', {
        method: 'PATCH',
        body: JSON.stringify({ dismissChecklist: true }),
      });
      router.refresh();
    } catch {
      setTrwa(false);
    }
  }
  return (
    <button className="mj-link" type="button" onClick={() => void ukryj()} disabled={trwa}>
      Ukryj listę
    </button>
  );
}

/** Pasek zakładek na telefonie przewija się do aktywnej — „Konto i dane” inaczej leży poza ekranem. */
export function PrzewinZakladki() {
  useEffect(() => {
    const a = document.querySelector<HTMLElement>('.mj-zak [aria-current="page"]');
    const r = a?.parentElement;
    if (a && r) r.scrollLeft = a.offsetLeft - r.offsetLeft - (r.clientWidth - a.offsetWidth) / 2;
  }, []);
  return null;
}
