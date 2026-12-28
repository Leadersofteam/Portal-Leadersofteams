import { TrescRegulamin } from '@/components/legal/regulamin';
import { Dokument } from '@/components/v17p6/dokument';

export const metadata = {
  title: 'Regulamin — Leaders of Teams',
  description: 'Regulamin platformy leadersofteams.pl.',
  alternates: { canonical: '/regulamin' },
};

export default function Strona() {
  return <Dokument aktywny="/regulamin" tresc={TrescRegulamin()} />;
}
