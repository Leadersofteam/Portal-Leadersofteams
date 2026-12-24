// /panel/wizytowka (24.12) — Lider pokazuje swój szczebel i oceny tam, gdzie i tak spotyka klientów: w mailu, na stronie,
// na LinkedIn. Wstawienie znaczka i wejścia z niego nie dają punktów (ADR-004), ekran mówi to wprost.
import Link from 'next/link';

import { Info } from '@/components/v17/formy';
import { Ico } from '@/components/v17/ico';
import { Komunikat } from '@/components/v17/karty';
import { EkranPanelu } from '@/components/v17/moje-ekran';
import { Wizytowka } from '@/components/v17/moje-wizytowka';
import { serverApi } from '@/lib/server-api';
import { loadPanel } from '@/lib/v17-panel';
import { kodyZnaczka, tekstyZnaczka, type Znaczek } from '@/lib/znaczek';

export const metadata = { title: 'Wizytówka — Leaders of Teams' };

export default async function WizytowkaV17() {
  const d = await loadPanel();
  const handle = d.social?.handle;
  if (!d.profil || !handle) {
    return (
      <EkranPanelu d={d} akt="/panel/profil" tytul="Wizytówka">
        <Komunikat
          ikona="identification-badge"
          tytul="Najpierw utwórz profil Lidera"
          opis="Znaczek prowadzi do Twojego profilu: branża, realizacje i oceny od firm."
        >
          <Link className="vbtn glowny" href="/panel/profil">
            <Ico n="plus" />
            Utwórz profil Lidera
          </Link>
        </Komunikat>
      </EkranPanelu>
    );
  }
  if (!d.profil.isVisible) {
    return (
      <EkranPanelu d={d} akt="/panel/profil" tytul="Wizytówka">
        <Komunikat
          ikona="eye-slash"
          tytul="Twój profil jest ukryty"
          opis="Znaczek prowadziłby donikąd. Włącz widoczność profilu, a wizytówka zacznie działać."
        >
          <Link className="vbtn glowny" href="/panel/profil">
            Pokaż profil
          </Link>
        </Komunikat>
      </EkranPanelu>
    );
  }
  const l = await serverApi<{
    profile: {
      level: number;
      averageRating: number | null;
      reviewCount: number;
      completedOrders: number;
    };
  }>(`/leaders/${d.profil.id}`);
  if (!l) throw new Error('Wizytówka: API nie odpowiada');
  const z: Znaczek = {
    handle,
    nazwa: d.ja.displayName,
    level: l.profile.level,
    srednia: l.profile.averageRating,
    oceny: l.profile.reviewCount,
    zlecenia: l.profile.completedOrders,
  };
  const t = tekstyZnaczka(z);
  return (
    <EkranPanelu d={d} akt="/panel/profil" tytul="Wizytówka">
      <p className="mj-wstep luz">
        Klient, który dostaje od Ciebie maila, może od razu sprawdzić, co mówią o Tobie firmy.{' '}
        {z.oceny === 0
          ? 'Średnia i liczba ocen pojawią się na znaczku same, po pierwszej ocenie.'
          : 'Znaczek zawsze pokazuje aktualny szczebel i oceny.'}
      </p>
      <Wizytowka
        handle={handle}
        opis={`${z.nazwa} — ${t.szczebel}, ${t.dowod}`}
        kody={{ jasny: kodyZnaczka(z, 'jasny'), ciemny: kodyZnaczka(z, 'ciemny') }}
      />
      <div className="mj-wf">
        <Info ikona="seal-check">
          <b>Znaczek nie daje punktów.</b> Ani za wstawienie, ani za wejścia. Szczebel zmienia tylko
          oceniona praca. <Link href="/drabinka">Jak to działa?</Link>
        </Info>
      </div>
    </EkranPanelu>
  );
}
