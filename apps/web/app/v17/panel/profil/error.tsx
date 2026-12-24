'use client';

import { ErrorEkranu } from '@/components/v17/error-ekranu';

export default function Error({ reset }: { reset: () => void }) {
  return (
    <ErrorEkranu
      aktywny=""
      szeroka
      reszta
      naglowek="Profil Lidera"
      tytul="Nie udało się wczytać tej strony"
      reset={reset}
    />
  );
}
