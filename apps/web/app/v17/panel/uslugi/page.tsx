// /panel/uslugi (P3, moje.js → panelUslugi). Te same wywołania co stary ekran: /me/listings, /me/inquiries.
import Link from 'next/link';

import { Komunikat } from '@/components/v17/karty';
import { Ico } from '@/components/v17/ico';
import { Sekcja, Wiersz } from '@/components/v17/moje';
import { EkranPanelu } from '@/components/v17/moje-ekran';
import { AkcjaUslugi } from '@/components/v17/moje-uslugi';
import { kiedy } from '@/components/v17/spolecznosc';
import { serverApi } from '@/lib/server-api';
import { nf4 } from '@/lib/v17';
import { loadPanel } from '@/lib/v17-panel';

export const metadata = { title: 'Usługi — Leaders of Teams' };

interface MojaUsluga {
  id: string;
  slug: string;
  title: string;
  status: 'DRAFT' | 'PUBLISHED' | 'PAUSED' | 'ARCHIVED';
  priceFrom: number;
}
interface Zapytanie {
  id: string;
  status: 'OPEN' | 'CONVERTED' | 'CLOSED';
  listingTitle: string;
  companyName?: string;
  updatedAt: string;
}

const STATUS_USLUGI = {
  PUBLISHED: ['Opublikowana', 'ok'],
  DRAFT: ['Szkic · nie widać jej w katalogu', ''],
  PAUSED: ['Wstrzymana · nie widać jej w katalogu', ''],
  ARCHIVED: ['Zarchiwizowana', ''],
} as const;
const STATUS_ZAPYTANIA = {
  OPEN: ['Otwarte', ''],
  CONVERTED: ['Zamienione w zlecenie', 'ok'],
  CLOSED: ['Zamknięte', ''],
} as const;

export default async function UslugiV17() {
  const d = await loadPanel();
  if (!d.profil) {
    return (
      <EkranPanelu d={d} akt="/panel/uslugi" tytul="Usługi">
        <Komunikat
          ikona="identification-card"
          tytul="Najpierw utwórz profil Lidera"
          opis="Usługi publikuje się z profilu Lidera: branża i jedno zdanie o tym, w czym jesteś dobry."
        >
          <Link className="vbtn glowny" href="/panel/profil">
            <Ico n="plus" />
            Utwórz profil Lidera
          </Link>
        </Komunikat>
      </EkranPanelu>
    );
  }
  const [uslugi, zapytania] = await Promise.all([
    serverApi<{ listings: MojaUsluga[] }>('/me/listings'),
    serverApi<{ asLeader: Zapytanie[] }>('/me/inquiries'),
  ]);
  // Pusta lista przy błędzie API mówiłaby „nie masz usług” — wolimy stan błędu.
  if (!uslugi || !zapytania) throw new Error('Usługi: API nie odpowiada');
  const pytania = zapytania.asLeader;
  return (
    <EkranPanelu d={d} akt="/panel/uslugi" tytul="Usługi">
      <div className="mj-przyciski">
        <Link className="vbtn glowny" href="/uslugi/nowa">
          <Ico n="plus" />
          Nowa usługa
        </Link>
      </div>
      <Sekcja
        id="u1"
        tytul="Twoje usługi"
        pusta={
          uslugi.listings.length
            ? undefined
            : 'Nie masz jeszcze żadnej usługi. Opublikuj pierwszą: pakiety i widełki cenowe, bez wymogu dodawania zdjęć na start.'
        }
      >
        {uslugi.listings.map((u) => {
          const [st, kl] = STATUS_USLUGI[u.status];
          // Zarchiwizowanej API nie pozwala edytować (InvalidTransition) — zamiast „Edytuj” podgląd.
          const arch = u.status === 'ARCHIVED';
          return (
            <Wiersz
              key={u.id}
              ikona="storefront"
              tytul={u.title}
              opis={
                <>
                  <span className={`mj-st${kl ? ` ${kl}` : ''}`}>{st}</span> · od {nf4(u.priceFrom)}{' '}
                  zł
                </>
              }
              cta={arch ? 'Zobacz' : 'Edytuj'}
              href={arch ? `/uslugi/${u.slug}` : `/uslugi/${u.slug}/edytuj`}
              dodatek={<AkcjaUslugi id={u.id} status={u.status} />}
            />
          );
        })}
      </Sekcja>
      <Sekcja
        id="u2"
        tytul="Zapytania o Twoje usługi"
        pusta={pytania.length ? undefined : 'Gdy Firma zapyta o usługę, rozmowa pojawi się tutaj.'}
      >
        {pytania.map((z) => {
          const [st, kl] = STATUS_ZAPYTANIA[z.status];
          return (
            <Wiersz
              key={z.id}
              ikona="chat-teardrop-text"
              tytul={z.companyName ?? z.listingTitle}
              opis={
                <>
                  „{z.listingTitle}” · <span className={`mj-st${kl ? ` ${kl}` : ''}`}>{st}</span>
                </>
              }
              czas={kiedy(z.updatedAt)}
              cta={z.status === 'OPEN' ? 'Odpowiedz' : 'Otwórz'}
              href={`/zapytania/${z.id}`}
            />
          );
        })}
      </Sekcja>
    </EkranPanelu>
  );
}
