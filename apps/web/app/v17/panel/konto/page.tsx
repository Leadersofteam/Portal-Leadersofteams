// /panel/konto (P3). Te same wywołania co stary ekran: /me/verification, /me/digest, /me/export, DELETE /me.
import { EkranPanelu } from '@/components/v17/moje-ekran';
import { Digest, KontoDane } from '@/components/v17/moje-konto';
import { serverApi } from '@/lib/server-api';
import { loadPanel } from '@/lib/v17-panel';

export const metadata = { title: 'Konto i dane — Leaders of Teams' };

const ROLE = { USER: 'Użytkownik', MODERATOR: 'Moderator', ADMIN: 'Administrator' } as const;

export default async function KontoV17() {
  const d = await loadPanel();
  const [weryf, digest] = await Promise.all([
    serverApi<{ email: string; verified: boolean }>('/me/verification'),
    serverApi<{ optedOut: boolean }>('/me/digest'),
  ]);
  // Przełącznik w wymyślonym położeniu kłamałby o zgodzie na maile.
  if (!weryf || !digest) throw new Error('Konto: API nie odpowiada');
  return (
    <EkranPanelu d={d} akt="/panel/konto" tytul="Konto i dane">
      <KontoDane
        fakty={
          <div className="mj-wf">
            <dl className="mj-dl">
              <div>
                <dt>Adres e-mail</dt>
                <dd>
                  {d.user.email} · {weryf.verified ? 'potwierdzony' : 'niepotwierdzony'}
                </dd>
              </div>
              <div>
                <dt>Rola</dt>
                <dd>
                  {ROLE[d.user.role]}
                  {d.panelFirmy ? ' · konto firmy' : ''}
                </dd>
              </div>
            </dl>
          </div>
        }
        poczta={<Digest poczatkowoWylaczone={digest.optedOut} />}
      />
    </EkranPanelu>
  );
}
