import { notFound, redirect } from 'next/navigation';

import { Rama } from '@/components/v17/rama';
import { jaRamy } from '@/components/v17/reszta-formularze';
import { ZlecenieFormularz } from '@/components/v17/reszta-formularze-zlecenie';
import { serverApi, serverApiStatus } from '@/lib/server-api';
import { loadJa } from '@/lib/v17-data';

export const metadata = {
  title: 'Popraw szkic zlecenia — Leaders of Teams',
  robots: { index: false, follow: false },
};

interface Szkic {
  order: {
    id: string;
    title: string;
    description: string;
    industry: { id: string };
    budgetMin: number;
    budgetMax: number;
    minLevel: number;
    status: string;
    workMode: string | null;
    city: string | null;
    deadlineAt: string | null;
    attachments: Array<{ fileId: string }>;
    companyName: string;
  };
  viewer: { isCompanyMember: boolean };
}

// Formularz mówił „opublikujesz po sprawdzeniu treści”, a znalezionego błędu nie było gdzie poprawić: PATCH /orders/:id
// działał od początku, ale bez ekranu. Bez loading.tsx z tego samego powodu co edycja usługi (MINY: 200 zamiast 404).
export default async function EdycjaZleceniaV17({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ja = await loadJa();
  if (!ja) redirect(`/logowanie?next=${encodeURIComponent(`/zlecenia/${id}/edytuj`)}`);
  const [dane, moje, branze] = await Promise.all([
    serverApiStatus<Szkic>(`/orders/${id}`),
    serverApi<{ companies: Array<{ id: string; name: string; nipVerifiedAt: string | null }> }>(
      '/me/companies',
    ),
    serverApi<{ industries: Array<{ id: string; name: string; slug: string }> }>('/industries'),
  ]);
  if (dane.status === 404) notFound();
  if (!dane.data || !branze) throw new Error(`Edycja zlecenia ${id}: API zwróciło ${dane.status}`);
  const { order, viewer } = dane.data;
  // Opublikowanego zlecenia nie zmieniamy: ktoś mógł już złożyć ofertę do tamtej treści.
  if (!viewer.isCompanyMember || order.status !== 'DRAFT') redirect(`/zlecenia/${id}`);

  return (
    <Rama
      aktywny="zlecenia"
      szeroka
      reszta
      ja={{ ...jaRamy(ja), firma: { nazwa: order.companyName, branza: '' } }}
    >
      <ZlecenieFormularz
        gosc={false}
        firmy={moje?.companies.filter((f) => f.name === order.companyName) ?? []}
        branze={branze.industries}
        dlaLidera={null}
        edycja={{
          id: order.id,
          pola: {
            title: order.title,
            industryId: order.industry.id,
            description: order.description,
            budgetMin: String(order.budgetMin),
            budgetMax: String(order.budgetMax),
            minLevel: String(order.minLevel),
            workMode: order.workMode ?? '',
            city: order.city ?? '',
            deadline: order.deadlineAt?.slice(0, 10) ?? '',
          },
          zdjecia: order.attachments.map((a) => a.fileId),
        }}
      />
    </Rama>
  );
}
