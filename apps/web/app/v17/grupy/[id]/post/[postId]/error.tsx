'use client';

import { ErrorP2 } from '@/components/v17/error-p2';

export default function WpisGrupyError({ reset }: { error: Error; reset: () => void }) {
  return (
    <ErrorP2
      aktywny="pytania"
      klasa="sp-watek"
      wstecz={{ href: '/grupy', tekst: 'Grupy' }}
      tytul="Nie udało się wczytać wpisu"
      reset={reset}
    />
  );
}
