// /panel/profil (P3). Te same wywołania co stary ekran: /me/leader-profile(+portfolio), /me/avatar, /files.
import Link from 'next/link';

import { EkranPanelu } from '@/components/v17/moje-ekran';
import { ProfilFormularz } from '@/components/v17/moje-profil';
import { serverApi } from '@/lib/server-api';
import { loadPanel } from '@/lib/v17-panel';

export const metadata = { title: 'Profil Lidera — Leaders of Teams' };

export default async function ProfilV17() {
  const d = await loadPanel();
  const [branze, awatar] = await Promise.all([
    serverApi<{ industries: Array<{ id: string; name: string }> }>('/industries'),
    serverApi<{ fileId: string | null }>('/me/avatar'),
  ]);
  if (!branze || !awatar) throw new Error('Profil: API nie odpowiada');
  const handle = d.social?.handle;
  return (
    <EkranPanelu d={d} akt="/panel/profil" tytul="Profil Lidera">
      <ProfilFormularz
        branze={branze.industries}
        profil={d.profil}
        awatar={awatar.fileId}
        nazwa={d.ja.displayName}
        szczebel={d.moja?.level ?? 0}
        wstep={
          <p className="mj-wstep" style={{ padding: '4px 0 0' }}>
            {d.profil ? (
              <>
                Tak widzą Cię Firmy w katalogu Liderów.{' '}
                {handle ? (
                  <Link className="mj-link" href={`/profil/${handle}`}>
                    Zobacz profil publiczny
                  </Link>
                ) : null}
              </>
            ) : (
              'Profil jest warunkiem publikowania usług i składania ofert. Wystarczy branża i jedno zdanie.'
            )}
          </p>
        }
      />
    </EkranPanelu>
  );
}
