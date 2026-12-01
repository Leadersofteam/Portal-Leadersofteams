import Link from 'next/link';

import { Ico } from '@/components/v17/ico';
import { Komunikat } from '@/components/v17/karty';
import { Rama } from '@/components/v17/rama';
import { loadWidz, zdjecie } from '@/components/v17/spolecznosc';
import { NowaGrupa } from '@/components/v17/nowa-grupa';
import { Aw, Odznaka } from '@/components/v17/znaki';
import { LEVEL_NAMES } from '@/lib/levels';
import { serverApi } from '@/lib/server-api';
import { nf } from '@/lib/v17';

export const metadata = {
  title: 'Załóż grupę — Leaders of Teams',
  alternates: { canonical: '/grupy/nowa' },
  // Formularz za logowaniem — nie ma czego indeksować (stary widok przekierowywał gościa).
  robots: { index: false, follow: true },
};

// Próg z API (groups/service.ts, GROUP_CREATION_MIN_LEVEL) — bramkę i tak egzekwuje serwer.
const PROG = 2;

export default async function NowaGrupaV17() {
  const widz = await loadWidz();
  const { ja, moja, rules } = widz;
  const wymagane = rules[PROG - 1]!;
  const wstecz = (
    <Link className="rn-wstecz" href="/grupy">
      <Ico n="arrow-left" />
      Grupy
    </Link>
  );

  if (!ja || (moja && moja.level < PROG)) {
    const brakuje = moja ? Math.max(0, wymagane.pointsRequired - moja.razem) : 0;
    const nazwa = moja?.level ? `${moja.level} · ${LEVEL_NAMES[moja.level - 1]}` : 'Nowy w Portalu';
    return (
      <Rama aktywny="pytania" ja={widz.rama} sp="" szeroka>
        <div className="st">
          {wstecz}
          <h1 className="sr">Załóż grupę</h1>
          {ja ? (
            <Komunikat
              ikona="lock-simple"
              tytul={`Zakładanie grup od poziomu ${PROG}`}
              opis={`Twój poziom: ${nazwa}. Do poziomu ${PROG} (${wymagane.name}, ${nf(wymagane.pointsRequired)} pkt) brakuje ${nf(brakuje)} pkt. Punkty dają oceny po zleceniach i uznane odpowiedzi.`}
            >
              <Link className="vbtn glowny" href="/pytania?status=otwarte">
                Otwarte pytania
              </Link>
              <Link className="vbtn obrys" href="/grupy">
                Dołącz do istniejącej grupy
              </Link>
            </Komunikat>
          ) : (
            <Komunikat
              ikona="users-three"
              tytul="Zaloguj się, żeby założyć grupę"
              opis={`Grupę zakłada Lider od poziomu ${PROG} (${wymagane.name}). Poziom bierze się z ocen po zleceniach i uznanych odpowiedzi.`}
            >
              <Link className="vbtn glowny" href="/logowanie">
                Zaloguj się
              </Link>
              <Link className="vbtn obrys" href="/grupy">
                Przeglądaj grupy
              </Link>
            </Komunikat>
          )}
        </div>
      </Rama>
    );
  }

  const branze = await serverApi<{ industries: Array<{ id: string; name: string }> }>(
    '/industries',
  );
  return (
    <Rama aktywny="pytania" ja={widz.rama} sp="" szeroka>
      <div className="fm">
        <div className="fm-gl">
          {wstecz}
          <h1>Załóż grupę</h1>
          <p>
            Zostaniesz jej moderatorem: przypinasz wpis powitalny, ukrywasz treści i decydujesz o
            składzie.
          </p>
        </div>
        <div className="fm-t">
          <NowaGrupa branze={branze?.industries ?? []} />
        </div>
        <aside className="fm-bok">
          <section className="fm-karta">
            <h2>Twój poziom</h2>
            <div className="kto-k">
              <Aw
                name={ja.displayName}
                size={56}
                ring
                level={ja.level}
                src={zdjecie(ja.avatarFileId)}
              />
              <div>
                <b>{ja.displayName}</b>
                <Odznaka level={ja.level} />
              </div>
            </div>
            <p style={{ marginTop: 10 }}>
              Wymagany{' '}
              <b>
                poziom {PROG} · {wymagane.name}
              </b>
              {moja ? ' — spełniony.' : '.'}
            </p>
          </section>
          <section className="fm-karta">
            <h2>Punkty</h2>
            <p>
              <b>Założenie i prowadzenie grupy nie daje punktów.</b> W grupie punkt bierze się tylko
              z odpowiedzi na pytanie: uznanej (do +50) albo docenionej (do +10).
            </p>
          </section>
        </aside>
      </div>
    </Rama>
  );
}
