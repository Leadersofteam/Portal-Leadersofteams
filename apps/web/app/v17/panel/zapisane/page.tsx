// /panel/zapisane (P3, moje.js → panelZapisane(false)). To samo wywołanie co stary ekran: /me/bookmarks.
// Strona zostaje pod /panel świadomie: robots.ts wyklucza całą strefę, więc prywatna półka nie potrzebuje własnej reguły.
import Link from 'next/link';

import { Sekcja, Wiersz } from '@/components/v17/moje';
import { EkranPanelu } from '@/components/v17/moje-ekran';
import { FiltryZapisanych, ZdejmijZakladke } from '@/components/v17/moje-zapisane';
import { kiedy } from '@/components/v17/spolecznosc';
import { serverApi } from '@/lib/server-api';
import { loadPanel } from '@/lib/v17-panel';

export const metadata = { title: 'Zapisane — Leaders of Teams' };

interface Zakladka {
  subjectType: 'SOCIAL_POST' | 'POST';
  subjectId: string;
  title: string | null;
  body: string;
  authorName: string;
  groupId: string | null;
  groupName: string | null;
  publishedAt: string;
}

// Wpis w strumieniu nie ma tytułu — w wierszu stoi początek treści, jedna linia.
const skrot = (t: string) => {
  const linia = t.replace(/\s+/g, ' ').trim();
  return linia.length > 90 ? `${linia.slice(0, 90).trimEnd()}…` : linia;
};

export default async function ZapisaneV17({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const d = await loadPanel();
  const sp = await searchParams;
  const cursor = typeof sp.cursor === 'string' ? sp.cursor : '';
  const dane = await serverApi<{ items: Zakladka[]; nextCursor: string | null }>(
    `/me/bookmarks${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`,
  );
  if (!dane) throw new Error('Zapisane: API nie odpowiada');
  const pusta = dane.items.length
    ? undefined
    : cursor
      ? 'To już koniec listy.'
      : 'Nic tu jeszcze nie leży. Zakładka przy wpisie w strumieniu albo w grupie dodaje go do tej listy.';
  return (
    <EkranPanelu d={d} akt="/panel/zapisane" tytul="Zapisane">
      <FiltryZapisanych ulubione={false} />
      <Sekcja id="s1" tytul="Zapisane" pusta={pusta}>
        {dane.items.map((z) => {
          const grupowy = z.subjectType === 'POST';
          const tytul = z.title ?? skrot(z.body);
          return (
            <Wiersz
              key={`${z.subjectType}:${z.subjectId}`}
              ikona="bookmark-simple"
              tytul={tytul}
              // Makieta: „Pytanie · grupa …”. Pytań nie da się zapisać (zakładka obejmuje wpisy strumienia i grup), stąd autor i grupa.
              opis={
                grupowy
                  ? `${z.authorName} · grupa ${z.groupName ?? ''}`.trim()
                  : `${z.authorName} · wpis w strumieniu`
              }
              czas={kiedy(z.publishedAt)}
              cta="Otwórz"
              href={grupowy ? `/grupy/${z.groupId}/post/${z.subjectId}` : `/wpisy/${z.subjectId}`}
              dodatek={<ZdejmijZakladke typ={z.subjectType} id={z.subjectId} tytul={tytul} />}
            />
          );
        })}
      </Sekcja>
      {/* ADR-010: kolejna porcja na kliknięcie, bez nieskończonego przewijania. */}
      {dane.nextCursor ? (
        <div className="wiecej">
          <Link
            className="vbtn obrys"
            href={`/panel/zapisane?cursor=${encodeURIComponent(dane.nextCursor)}`}
          >
            Pokaż więcej
          </Link>
        </div>
      ) : null}
    </EkranPanelu>
  );
}
