'use client';

// Liczba nowych powiadomień w nawigacji (makieta pro.js: `kropka` przy „Powiadomienia”).
// Bez gniazda: V17 nie ładuje socket.io, więc liczba odświeża się przy wejściu, powrocie do karty i po odczytaniu.
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

import { apiFetch } from '@/lib/api';

const ZMIANA = 'lot:powiadomienia';
export const odswiezLicznik = () => window.dispatchEvent(new Event(ZMIANA));

// Licznik stoi w dwóch miejscach ramy (szyna i górny pasek), a CSS chowa jedno z nich — pytamy API raz.
let ostatnie: { kiedy: number; ile: Promise<number> } | null = null;
function pobierz(swieze: boolean): Promise<number> {
  if (!swieze && ostatnie && Date.now() - ostatnie.kiedy < 3000) return ostatnie.ile;
  const ile = apiFetch<{ count: number }>('/me/notifications/unread-count').then((d) => d.count);
  ostatnie = { kiedy: Date.now(), ile };
  return ile;
}

export function LicznikPowiadomien({ className = 'kropka' }: { className?: string }) {
  const sciezka = usePathname();
  const [ile, setIle] = useState(0);
  useEffect(() => {
    let zyje = true;
    const odswiez = (swieze: boolean) =>
      pobierz(swieze).then(
        (n) => zyje && setIle(n),
        // Licznik to wygoda: przy błędzie zostaje poprzednia liczba, bez komunikatu.
        () => undefined,
      );
    const wrocil = () => document.visibilityState === 'visible' && void odswiez(false);
    const zmiana = () => void odswiez(true);
    void odswiez(false);
    document.addEventListener('visibilitychange', wrocil);
    window.addEventListener(ZMIANA, zmiana);
    return () => {
      zyje = false;
      document.removeEventListener('visibilitychange', wrocil);
      window.removeEventListener(ZMIANA, zmiana);
    };
  }, [sciezka]);
  if (ile === 0) return null;
  return (
    <span className={className}>
      {ile > 99 ? '99+' : ile}
      <span className="sr"> nowe</span>
    </span>
  );
}
