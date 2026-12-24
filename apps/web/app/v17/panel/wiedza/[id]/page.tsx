// /panel/wiedza/nowy i /panel/wiedza/<id> — jeden edytor. „nowy” nie tworzy nic w bazie, dopóki autor nie zapisze.
import { notFound, redirect } from 'next/navigation';

import { EkranPanelu } from '@/components/v17/moje-ekran';
import { EdytorPoradnika } from '@/components/v17/moje-wiedza';
import { loadIndustries } from '@/lib/hub';
import type { Czesc, MojPoradnik } from '@/lib/poradniki';
import { serverApi, serverApiStatus } from '@/lib/server-api';
import { loadPanel } from '@/lib/v17-panel';

export const metadata = { title: 'Edycja poradnika — Leaders of Teams' };

export default async function EdytorV17({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await loadPanel();
  if (!d.profil) redirect('/panel/wiedza');
  const nowy = id === 'nowy';
  const [branze, moj, lista] = await Promise.all([
    loadIndustries(),
    nowy
      ? null
      : serverApiStatus<{ guide: MojPoradnik & { lessons: Czesc[]; publishesAlone: boolean } }>(
          `/me/guides/${encodeURIComponent(id)}`,
        ),
    nowy ? serverApi<{ publishesAlone: boolean }>('/me/guides') : null,
  ]);
  if (moj && (moj.status === 404 || moj.status === 400)) notFound();
  const g = moj?.data?.guide;
  if (!nowy && !g) throw new Error('Edytor poradnika: API nie odpowiada');
  return (
    <EkranPanelu d={d} akt="/panel/wiedza" tytul={nowy ? 'Nowy poradnik' : 'Edycja poradnika'}>
      <EdytorPoradnika
        key={id}
        kopia={`poradnik:${d.user.id}:${id}`}
        branze={branze}
        sam={g?.publishesAlone ?? lista?.publishesAlone ?? false}
        start={{
          id: g?.id ?? null,
          slug: g?.slug ?? null,
          status: g?.status ?? 'DRAFT',
          uwaga: g?.moderatorNote ?? null,
          title: g?.title ?? '',
          summary: g?.summary ?? '',
          industryId: g ? (g.industry?.id ?? '') : d.profil.industryId,
          czesci: g?.lessons.map((c) => ({ title: c.title, body: c.body, images: c.images })) ?? [
            { title: '', body: '', images: [] },
          ],
        }}
      />
    </EkranPanelu>
  );
}
