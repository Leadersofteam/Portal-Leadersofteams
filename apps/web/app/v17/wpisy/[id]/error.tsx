'use client';

import { ErrorP2 } from '@/components/v17/error-p2';

export default function WpisError({ reset }: { error: Error; reset: () => void }) {
  return (
    <ErrorP2
      aktywny="feed"
      klasa="sp-watek"
      wstecz={{ href: '/feed', tekst: 'Strumień' }}
      tytul="Nie udało się wczytać wpisu"
      reset={reset}
    />
  );
}
