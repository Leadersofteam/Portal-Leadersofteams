// /panel/punkty (P3, moje.js → panelPunkty). To samo wywołanie co stary ekran: /me/ladder (przez loadPanel).
import Link from 'next/link';

import { Info } from '@/components/v17/formy';
import { Ico } from '@/components/v17/ico';
import type { IcoName } from '@/components/v17/ico';
import { Komunikat, KartaDrabinki } from '@/components/v17/karty';
import { EkranPanelu } from '@/components/v17/moje-ekran';
import { ListaPorcjami } from '@/components/v17/moje-porcje';
import { loadPanel } from '@/lib/v17-panel';
import { loadSwiatlo } from '@/lib/v17-data';
import type { MojaDrabinka, ZdarzenieSwiatla } from '@/lib/v17-data';

export const metadata = { title: 'Punkty — Leaders of Teams' };

type Zdarzenie = MojaDrabinka['events'][number];

// Pierwszy widok to skrót obok karty Drabinki (makieta: „5 z 23 wpisów”), dopiero kliknięcie dokłada większą porcję.
const NA_START = 5;
const PORCJA = 20;

// /me/ladder nie niesie nazwy firmy ani tytułu zlecenia, a makieta je pokazuje („Ocena 5 od Hotel Nad Zatoką”).
// Dokłada je publiczna Oś światła (ten sam ledger, te same id). Wiersze, których Oś nie zna — wstrzymane, cofnięte,
// korekty moderacji — zostają z ogólnym tytułem i wyjaśnieniem z `meta.explanation`; nazwisk nie zmyślamy.
// Osoby stoją w mianowniku po kropce: „uznana przez Ewę Cis” wymagałoby odmiany, której nie da się zrobić automatem.
function tytul(e: Zdarzenie, s: ZdarzenieSwiatla | undefined): [IcoName, string] {
  const kto = s?.source?.name;
  const nota = s?.rating ?? (typeof e.meta.rating === 'number' ? e.meta.rating : null);
  switch (e.type) {
    case 'ORDER_COMPLETED_RATED':
      return [
        'star',
        `Ocena${nota ? ` ${nota}` : ''} ${kto ? `od ${kto}` : 'po zrealizowanym zleceniu'}`,
      ];
    case 'ANSWER_ACCEPTED':
      return [
        'seal-check',
        kto ? `Odpowiedź uznana · ${kto}` : 'Odpowiedź uznana przez pytającego',
      ];
    case 'ANSWER_UPVOTED_QUALIFIED':
      return ['seal-check', `Głos „Doceniam”${kto ? ` · ${kto}` : ' za odpowiedź'}`];
    case 'MENTORSHIP_SESSION_RATED':
      return ['star', 'Ocena po sesji mentoringowej'];
    case 'ADJUSTMENT_MODERATION':
      return ['scales', 'Korekta moderacyjna'];
    default:
      return ['seal-check', 'Punkty'];
  }
}

// „Za co”: tytuł zlecenia albo pytania z Osi światła; bez niego wyjaśnienie z ledgera. Waga poniżej 1 jest jawna
// (stary ekran: „dlaczego z taką wagą”), zapis jak na profilu publicznym.
function zaCo(e: Zdarzenie, s: ZdarzenieSwiatla | undefined): string {
  const waga = e.weightApplied < 1 ? `waga ×${String(e.weightApplied).replace('.', ',')}` : '';
  const zrodlo = s?.title
    ? `${e.type === 'ORDER_COMPLETED_RATED' ? 'Zlecenie' : 'Pytanie'} „${s.title}”`
    : typeof e.meta.explanation === 'string'
      ? e.meta.explanation
      : '';
  return [zrodlo, s?.title ? waga : '', dzien(e.createdAt)].filter(Boolean).join(' · ');
}

const dzien = (iso: string) =>
  new Date(iso).toLocaleDateString('pl-PL', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'Europe/Warsaw',
  });

const znak = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

// Makieta zna dwa stany wiersza: zaliczony i „dojrzewa”. Stary ekran pokazywał też wstrzymane i cofnięte —
// zostają, bo bez nich bilans i lista przestałyby się zgadzać.
const DOPISEK: Record<string, string> = {
  PENDING: 'dojrzewa',
  HOLD: 'wstrzymane',
  REVERSED: 'cofnięte',
};

export default async function PunktyV17() {
  const d = await loadPanel();
  // Brak odpowiedzi /me/ladder wyglądałby jak „jeszcze bez punktów” — wolimy stan błędu.
  if (!d.moja) throw new Error('Punkty: API nie odpowiada');
  const { moja, rules } = d;
  const pusty = moja.events.length === 0;
  // Oś jest podzbiorem ledgera w tej samej kolejności. Limit trasy to 50; starsze wiersze i brak odpowiedzi kończą się
  // ogólnym tytułem, nie błędem ekranu.
  const handle = d.social?.handle ?? d.ja.handle;
  const os = handle && !pusty ? await loadSwiatlo(handle, 50) : null;
  const zOsi = new Map((os?.events ?? []).map((z) => [z.id, z]));

  // Dostęp do aplikacji LOT czytamy z definicji poziomów, nie z liczb zaszytych w widoku. Makieta tej karty nie
  // rysuje; zostaje, bo to tu prowadzi powiadomienie o awansie. Czysto informacyjne — zero punktów (ADR-004).
  const progApp = rules.find((l) => l.unlocksAppAccess)?.level ?? null;
  const progZespol = rules.find((l) => l.unlocksTeamCreation)?.level ?? null;
  const maApp = progApp !== null && moja.level >= progApp;
  const maZespol = progZespol !== null && moja.level >= progZespol;

  return (
    <EkranPanelu
      d={d}
      akt="/panel/punkty"
      tytul="Punkty"
      bok={
        pusty ? undefined : (
          <KartaDrabinki
            moja={moja}
            name={d.ja.displayName}
            avatarFileId={d.ja.avatarFileId}
            rules={rules}
          />
        )
      }
    >
      <p className="mj-wstep">
        Punkt zawsze daje <b>drugi człowiek</b>: ocena po zrealizowanym zleceniu albo uznana
        odpowiedź. Nowy punkt dojrzewa 7 dni.{' '}
        <Link className="mj-link" href="/drabinka">
          Pełne zasady Drabinki
        </Link>
      </p>
      {maApp ? (
        <div style={{ padding: '12px 20px 0' }}>
          <Info
            ikona="seal-check"
            akcje={
              <a
                className="vbtn obrys"
                href="https://app.leadersofteams.com/register"
                target="_blank"
                rel="noopener noreferrer"
              >
                {maZespol ? 'Załóż zespół w LOT' : 'Wejdź do aplikacji LOT'}
              </a>
            }
          >
            <b>Poziom {progApp} otwiera aplikację LOT.</b>{' '}
            {maZespol
              ? 'Możesz założyć w niej własny zespół.'
              : `Konto zakładasz od ręki, własny zespół poprowadzisz od poziomu ${progZespol ?? 7}.`}
          </Info>
        </div>
      ) : null}
      {pusty ? (
        <Komunikat
          ikona="footprints"
          tytul="Jeszcze bez punktów"
          opis="Pierwszy punkt pojawi się po zrealizowanym zleceniu z oceną albo po uznanej odpowiedzi w grupie."
        >
          <Link className="vbtn glowny" href="/pytania">
            Zobacz pytania w grupach
          </Link>
        </Komunikat>
      ) : (
        <>
          <section aria-labelledby="p1">
            <h2 className="mj-h" id="p1">
              Skąd masz punkty
            </h2>
            <ListaPorcjami
              start={NA_START}
              porcja={PORCJA}
              wiersze={moja.events.map((e) => {
                const [ikona, t] = tytul(e, zOsi.get(e.id));
                const dopisek = DOPISEK[e.status];
                return (
                  <li className="mj-w mj-hist" key={e.id}>
                    <span className="mj-ik">
                      <Ico n={ikona} />
                    </span>
                    <div className="mj-t">
                      <b>{t}</b>
                      <small>{zaCo(e, zOsi.get(e.id))}</small>
                    </div>
                    <div className={dopisek ? 'kw oczek' : 'kw'}>
                      {znak(e.points)}
                      {dopisek ? ` ${dopisek}` : ''}
                    </div>
                  </li>
                );
              })}
            />
          </section>
        </>
      )}
    </EkranPanelu>
  );
}
