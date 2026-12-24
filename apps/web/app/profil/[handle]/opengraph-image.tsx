import { credentialCard, OG_SIZE, levelColor } from '@/lib/og';
import { ocena, tekstyZnaczka, wczytajZnaczek } from '@/lib/znaczek';

// Obraz profilu przy udostępnianiu (LinkedIn, komunikatory). Do 24.12 `/profil/…` pokazywał ogólny obraz Portalu,
// choć to ten adres Lider wkleja najczęściej.
export const alt = 'Profil Lidera — Leaders of Teams';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default async function OgImage({ params }: { params: Promise<{ handle: string }> }) {
  const z = await wczytajZnaczek((await params).handle);
  return credentialCard({
    kicker: 'Profil Lidera · Leaders of Teams',
    title: z?.nazwa ?? 'Profil w Leaders of Teams',
    subtitle: z ? undefined : 'Status, którego nie da się kupić — tylko zapracować',
    chips: z
      ? [
          ...(z.level > 0
            ? [{ label: tekstyZnaczka(z).szczebel, color: levelColor(z.level) }]
            : []),
          ...(z.oceny > 0 ? [{ label: `Ocena ${ocena(z.srednia)} z 5 (${z.oceny})` }] : []),
        ]
      : [],
  });
}
