import { Suspense } from 'react';

import { Dwie } from '@/components/v17p6/czesci';
import { RamaPubliczna } from '@/components/v17p6/rama';

import { Czekanie, WypisV17 } from './wypis';

export const metadata = {
  title: 'Wypis z powiadomień e-mail — Leaders of Teams',
  // Token wypisu siedzi w URL — strona nie może trafić do indeksu ani do
  // podglądów. robots.ts też ją wyklucza; podwójnie, bo koszt jest zerowy.
  robots: { index: false, follow: false },
};

export default function WypisPage() {
  return (
    <RamaPubliczna>
      <Dwie>
        <Suspense fallback={<Czekanie />}>
          <WypisV17 />
        </Suspense>
      </Dwie>
    </RamaPubliczna>
  );
}
