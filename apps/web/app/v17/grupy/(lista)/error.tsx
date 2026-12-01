'use client';

import { ErrorP2 } from '@/components/v17/error-p2';

export default function GrupyError({ reset }: { error: Error; reset: () => void }) {
  return (
    <ErrorP2
      aktywny="pytania"
      naglowek="Grupy branżowe"
      tytul="Nie udało się wczytać grup"
      opis="To po naszej stronie. Wpisane filtry zostają."
      drugi={false}
      reset={reset}
    />
  );
}
