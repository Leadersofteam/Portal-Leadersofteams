'use client';

import { ErrorP2 } from '@/components/v17/error-p2';

// Bez loading.tsx w tym katalogu i wyżej: inaczej Next zwraca 200 zamiast 404 dla nieistniejącego wątku.
export default function WatekError({ reset }: { error: Error; reset: () => void }) {
  return (
    <ErrorP2
      aktywny="pytania"
      klasa="sp-watek"
      wstecz={{ href: '/pytania', tekst: 'Pytania' }}
      tytul="Nie udało się wczytać wątku"
      reset={reset}
    />
  );
}
