'use client';

import { ErrorP2 } from '@/components/v17/error-p2';

// Bez loading.tsx nad [id]. Obejmuje też /pytania i /post/[postId] (ten ma własny error.tsx).
export default function GrupaError({ reset }: { error: Error; reset: () => void }) {
  return (
    <ErrorP2
      aktywny="pytania"
      wstecz={{ href: '/grupy', tekst: 'Grupy' }}
      tytul="Nie udało się wczytać grupy"
      reset={reset}
    />
  );
}
