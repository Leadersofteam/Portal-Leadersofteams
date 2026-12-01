'use client';

import { useEffect } from 'react';

import { StanBledu } from '@/components/v17p6/stany';

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Digest trafia do logów serwera; tu tylko sygnał w konsoli przeglądarki.
    console.error(error);
  }, [error]);

  return <StanBledu reset={reset} />;
}
