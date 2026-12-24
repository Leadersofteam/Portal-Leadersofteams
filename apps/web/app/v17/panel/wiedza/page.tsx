// /panel/wiedza (24.12) — poradniki Lidera: szkice, wysłane do sprawdzenia i opublikowane.
import Link from 'next/link';

import { Info } from '@/components/v17/formy';
import { Ico } from '@/components/v17/ico';
import { Komunikat } from '@/components/v17/karty';
import { Sekcja, Wiersz } from '@/components/v17/moje';
import { EkranPanelu } from '@/components/v17/moje-ekran';
import { AkcjePoradnika } from '@/components/v17/moje-wiedza';
import { kiedy } from '@/components/v17/spolecznosc';
import { ileCzesci } from '@/components/v17/wiedza';
import { STATUS_PORADNIKA } from '@/lib/poradniki';
import type { MojPoradnik } from '@/lib/poradniki';
import { serverApi } from '@/lib/server-api';
import { loadPanel } from '@/lib/v17-panel';

export const metadata = { title: 'Poradniki — Leaders of Teams' };

const WYNIK: Record<string, string> = {
  opublikowany: 'Poradnik jest już widoczny dla wszystkich. Możesz wysłać link klientom.',
  wyslany: 'Poradnik czeka na sprawdzenie. Damy Ci znać mailem, gdy moderator odpowie.',
};

export default async function MojeWiedzaV17({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [d, sp] = await Promise.all([loadPanel(), searchParams]);
  if (!d.profil) {
    return (
      <EkranPanelu d={d} akt="/panel/wiedza" tytul="Poradniki">
        <Komunikat
          ikona="book-open"
          tytul="Najpierw utwórz profil Lidera"
          opis="Poradnik podpisujesz swoim nazwiskiem i branżą, a pod nim firma zaprosi Cię do zlecenia."
        >
          <Link className="vbtn glowny" href="/panel/profil">
            <Ico n="plus" />
            Utwórz profil Lidera
          </Link>
        </Komunikat>
      </EkranPanelu>
    );
  }
  const dane = await serverApi<{
    guides: Array<MojPoradnik & { lessonCount: number }>;
    publishesAlone: boolean;
  }>('/me/guides');
  // Pusta lista przy błędzie API mówiłaby „nie masz poradników” — wolimy stan błędu.
  if (!dane) throw new Error('Poradniki: API nie odpowiada');
  const wynik = WYNIK[String(sp.wynik ?? '')];
  return (
    <EkranPanelu d={d} akt="/panel/wiedza" tytul="Poradniki">
      {wynik ? (
        <div className="mj-pasek">
          <Info ikona="check-circle" rodzaj="ok">
            {wynik}
          </Info>
        </div>
      ) : null}
      <p className="mj-wstep luz">
        Napisz raz to, o co klienci pytają Cię w kółko. Poradnik czyta każdy, bez konta, a pod nim
        stoi Twój profil i przycisk zaproszenia do zlecenia.{' '}
        {dane.publishesAlone
          ? 'Publikujesz od razu.'
          : 'Do pierwszego szczebla Drabinki poradnik przed publikacją sprawdza moderator.'}
      </p>
      <div className="mj-przyciski">
        <Link className="vbtn glowny" href="/panel/wiedza/nowy">
          <Ico n="plus" />
          Nowy poradnik
        </Link>
        <Link className="vbtn tekst" href="/wiedza">
          Zobacz poradniki innych
        </Link>
      </div>
      <Sekcja
        id="w1"
        tytul="Twoje poradniki"
        pusta={
          dane.guides.length
            ? undefined
            : 'Nie masz jeszcze poradnika. Zacznij od jednego pytania, które słyszysz najczęściej.'
        }
      >
        {dane.guides.map((g) => {
          const [st, kl] = STATUS_PORADNIKA[g.status];
          return (
            <Wiersz
              key={g.id}
              ikona="book-open"
              tytul={g.title}
              opis={
                <>
                  <span className={`mj-st${kl ? ` ${kl}` : ''}`}>{st}</span> ·{' '}
                  {ileCzesci(g.lessonCount)}
                  {g.moderatorNote && g.status !== 'PUBLISHED' ? (
                    <span className="wd-uwaga">Moderator: „{g.moderatorNote}”</span>
                  ) : null}
                </>
              }
              czas={kiedy(g.updatedAt)}
              cta={g.status === 'PUBLISHED' ? 'Zobacz' : 'Edytuj'}
              href={g.status === 'PUBLISHED' ? `/wiedza/${g.slug}` : `/panel/wiedza/${g.id}`}
              dodatek={<AkcjePoradnika id={g.id} status={g.status} tytul={g.title} />}
            />
          );
        })}
      </Sekcja>
      <div className="mj-wf">
        <Info ikona="seal-check">
          <b>Poradnik nie daje punktów.</b> Szczebel rośnie tylko za ocenioną pracę i uznane
          odpowiedzi. Poradnik daje Ci coś innego: firma widzi, jak myślisz, zanim zapyta o cenę.
        </Info>
      </div>
    </EkranPanelu>
  );
}
