import type { ReactNode } from 'react';

// Formularze konta są komponentami klienckimi, więc metadanych nie mogą podać same. `noindex`, a nie blokada
// w robots.txt: linkuje do nich każda strona, a zablokowanego adresu Google nie przeczyta i zgłasza go jako błąd.
export const metadata = { robots: { index: false, follow: true } };

export default function KontoLayout({ children }: { children: ReactNode }) {
  return children;
}
