// /panel/zapros (P3, moje.js → panelZapros). Strona mówi WPROST, czego tu nie ma: punktów, prowizji, listy zaproszonych.
// To konstrukcja (ADR-004/ADR-011), nie marketing — ten sam POST /me/invitations co stary ekran, nic nie zapisuje.
import { ZaprosForm } from '@/components/v17/moje-zapros';
import { EkranPanelu } from '@/components/v17/moje-ekran';
import { loadPanel } from '@/lib/v17-panel';

export const metadata = { title: 'Zaproś Lidera — Leaders of Teams' };

export default async function ZaprosV17() {
  const d = await loadPanel();
  // Makieta podświetla „Profil”: zaproszenie nie ma własnej zakładki, wchodzi się w nie z karty „Twoja strona”.
  return (
    <EkranPanelu d={d} akt="/panel/profil" tytul="Zaproś Lidera">
      <ZaprosForm />
    </EkranPanelu>
  );
}
