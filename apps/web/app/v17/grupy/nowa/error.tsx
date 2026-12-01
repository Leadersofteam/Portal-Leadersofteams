'use client';

import { ErrorP2 } from '@/components/v17/error-p2';

export default function NowaGrupaError({ reset }: { error: Error; reset: () => void }) {
  return (
    <ErrorP2
      aktywny="pytania"
      wstecz={{ href: '/grupy', tekst: 'Grupy' }}
      tytul="Nie udało się wczytać formularza"
      reset={reset}
    />
  );
}
