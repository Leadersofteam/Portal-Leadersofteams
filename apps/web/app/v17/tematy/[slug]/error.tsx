'use client';

import { ErrorP2 } from '@/components/v17/error-p2';

export default function TematError({ reset }: { error: Error; reset: () => void }) {
  return <ErrorP2 aktywny="feed" tytul="Nie udało się wczytać tematu" reset={reset} />;
}
