import { TrescPrywatnosc } from '@/components/legal/prywatnosc';
import { Dokument } from '@/components/v17p6/dokument';

export const metadata = {
  title: 'Polityka prywatności — Leaders of Teams',
  description: 'Polityka prywatności platformy leadersofteams.pl.',
  alternates: { canonical: '/prywatnosc' },
};

export default function Strona() {
  return <Dokument aktywny="/prywatnosc" tresc={TrescPrywatnosc()} />;
}
