'use client';

import { ErrorP2 } from '@/components/v17/error-p2';

export default function PytaniaError({ reset }: { error: Error; reset: () => void }) {
  return (
    <ErrorP2
      aktywny="pytania"
      naglowek="Pytania i odpowiedzi"
      tytul="Nie udało się wczytać pytań"
      opis="To po naszej stronie. Twoje pytania i odpowiedzi są bezpieczne."
      drugi={false}
      reset={reset}
    />
  );
}
