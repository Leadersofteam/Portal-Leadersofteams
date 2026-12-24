// /weryfikacja (P3, moje.js → weryfikacja) — strona z linku w mailu. Bez bocznej nawigacji: człowiek przyszedł zrobić jedną rzecz.
import { PotwierdzAdres } from '@/components/v17/moje-weryfikacja';

export const metadata = {
  title: 'Potwierdzenie adresu — Leaders of Teams',
  // Adres niesie jednorazowy token — nie ma czego szukać w wynikach wyszukiwania.
  robots: { index: false, follow: false },
};

export default function WeryfikacjaV17() {
  return <PotwierdzAdres />;
}
