// /panel „Dziś” (P3, za opt-inem ?wyglad=v17p3). Lista działań wyprowadzona z istniejących endpointów —
// bez endpointu „zadania” i bez migracji. Makieta: docs/redesign-propozycje/v17/pro/panel.html (moje.js → panel()).
import Link from 'next/link';
import { redirect } from 'next/navigation';

import type { SessionUser } from '@lot/contracts';

import { Ico } from '@/components/v17/ico';
import { Sekcja, Wiersz, ZakladkiPanelu } from '@/components/v17/moje';
import type { Dzialanie } from '@/components/v17/moje';
import { BanerAdresu, UkryjListe } from '@/components/v17/moje-akcje';
import { BokPanelu } from '@/components/v17/moje-bok';
import { Rama, Stopka } from '@/components/v17/rama';
import { jaRamy } from '@/components/v17/reszta-formularze';
import { Aw } from '@/components/v17/znaki';
import { notificationHref, ORDER_STATUS_LABELS } from '@/lib/labels';
import { publicApi, serverApi } from '@/lib/server-api';
import { levelsOrFallback, nf, plural, progress, temu } from '@/lib/v17';
import type { LevelRule } from '@/lib/levels';
import { loadJa, loadMojaDrabinka } from '@/lib/v17-data';

export const metadata = { title: 'Dziś — Leaders of Teams' };

interface Powiadomienie {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
}
interface Zlecenie {
  id: string;
  title: string;
  status: string;
  offersCount: number;
  createdAt?: string;
}
interface Usluga {
  id: string;
  slug: string;
  title: string;
  status: string;
  createdAt?: string;
  updatedAt?: string;
}

// Tylko powiadomienia, po których ktoś ma coś ZROBIĆ. Awans i nowa ocena to wiadomości — zostają w /powiadomienia.
function zPowiadomienia(n: Powiadomienie): Omit<Dzialanie, 'href' | 'czas' | 'nowe'> | null {
  const w = (k: string) => (typeof n.payload[k] === 'string' ? (n.payload[k] as string) : '');
  // Cudzysłów tylko w tytułach; opis niesie samą nazwę (jak w makiecie).
  const t = (k: string) => (w(k) ? ` „${w(k)}”` : '');
  switch (n.type) {
    case 'offer_accepted':
      return {
        ikona: 'handshake',
        tytul: `Firma przyjęła Twoją ofertę`,
        opis: `${w('orderTitle') || 'Zlecenie'} — ustalcie szczegóły w rozmowie`,
        cta: 'Otwórz rozmowę',
      };
    case 'leader_invited':
      return {
        ikona: 'envelope-simple',
        tytul: `Firma zaprasza Cię do zlecenia${t('orderTitle')}`,
        opis: 'Złóż ofertę albo odpowiedz „nie tym razem”',
        cta: 'Zobacz zlecenie',
      };
    case 'order_matching':
      return {
        ikona: 'clipboard-text',
        tytul: `Nowe zlecenie${t('orderTitle')}`,
        opis: `Branża ${w('industryName') || 'z Twojego profilu'} — możesz złożyć ofertę`,
        cta: 'Zobacz zlecenie',
      };
    case 'invitation_declined':
      return {
        ikona: 'user-plus',
        tytul: `Lider odpowiedział „nie tym razem”${w('orderTitle') ? `: „${w('orderTitle')}”` : ''}`,
        opis: 'Możesz zaprosić kogoś innego',
        cta: 'Zaproś innego',
      };
    case 'guide_returned':
      return {
        ikona: 'note-pencil',
        tytul: `Moderator prosi o poprawki w poradniku${t('guideTitle')}`,
        opis: w('note') || 'Popraw go i wyślij jeszcze raz',
        cta: 'Popraw',
      };
    case 'guide_submitted':
      return {
        ikona: 'book-open',
        tytul: `Poradnik czeka na sprawdzenie${t('guideTitle')}`,
        opis: 'Autor czeka na odpowiedź',
        cta: 'Sprawdź',
      };
    case 'offer_message':
      return {
        ikona: 'chat-teardrop-text',
        tytul: 'Nowa wiadomość w rozmowie o ofercie',
        opis: w('orderTitle') || 'Rozmowa o ofercie',
        cta: 'Odpowiedz',
      };
    case 'offer_submitted':
      return {
        ikona: 'scales',
        tytul: `Nowa oferta do zlecenia${t('orderTitle')}`,
        opis: 'Porównaj oferty, zanim wybierzesz Lidera',
        cta: 'Zobacz ofertę',
      };
    case 'inquiry_created':
      return {
        ikona: 'chat-teardrop-text',
        tytul: `Nowe zapytanie o usługę${t('listingTitle')}`,
        opis: 'Firma czeka na odpowiedź',
        cta: 'Odpowiedz',
      };
    case 'inquiry_message':
      return {
        ikona: 'chat-teardrop-text',
        tytul: 'Nowa wiadomość w zapytaniu o usługę',
        opis: w('listingTitle') || 'Rozmowa o usłudze',
        cta: 'Odpowiedz',
      };
    case 'order_delivered':
      return {
        ikona: 'package',
        tytul: `Lider oddał pracę${t('orderTitle') ? `:${t('orderTitle')}` : ''}`,
        opis: 'Sprawdź ją i potwierdź wykonanie — wtedy obie strony wystawiają oceny',
        cta: 'Sprawdź pracę',
      };
    case 'order_confirmed':
      return {
        ikona: 'star',
        tytul: 'Zlecenie potwierdzone — wystaw ocenę firmie',
        opis: `${w('orderTitle') || 'Zlecenie'} · obie oceny publikują się naraz`,
        cta: 'Oceń',
      };
    case 'answer_received':
      return {
        ikona: 'check-square',
        tytul: 'Ktoś odpowiedział na Twoje pytanie',
        opis: 'Uznaj odpowiedź, jeśli rozwiązuje problem',
        cta: 'Zobacz odpowiedź',
      };
    case 'membership_requested':
      return {
        ikona: 'users-three',
        tytul: 'Nowa prośba o dołączenie do Twojej grupy',
        opis: 'Przyjmij albo odrzuć prośbę',
        cta: 'Otwórz grupę',
      };
    default:
      return null;
  }
}

// Makieta: dziś i wczoraj słownie, starsze jako dd.mm.
function kiedy(iso: string) {
  const d = new Date(iso);
  if (Date.now() - d.getTime() < 2 * 86_400_000) return temu(iso);
  return d.toLocaleDateString('pl-PL', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'Europe/Warsaw',
  });
}

export default async function PanelV17() {
  const ja = await loadJa();
  if (!ja) redirect('/logowanie');
  const [me, profil, firmy, moja, levels, uslugi, onboarding, social, weryf, powiad] =
    await Promise.all([
      serverApi<{ user: SessionUser | null }>('/auth/me'),
      serverApi<{ profile: { industry?: { id: string; name: string } } | null }>(
        '/me/leader-profile',
      ),
      serverApi<{ companies: Array<{ id: string; name: string }> }>('/me/companies'),
      loadMojaDrabinka(),
      serverApi<{ levels: LevelRule[] }>('/ladder/levels'),
      serverApi<{ listings: Usluga[] }>('/me/listings'),
      serverApi<{ checklistDismissedAt: string | null; intent: string | null }>('/me/onboarding'),
      serverApi<{ handle: string; followers: number; following: number }>('/me/social'),
      serverApi<{ email: string; verified: boolean } | null>('/me/verification'),
      serverApi<{ notifications: Powiadomienie[] }>('/me/notifications'),
    ]);
  // Puste listy przy błędzie API udawałyby „nic nie czeka” — wolimy stan błędu.
  if (!me?.user || !profil || !firmy || !uslugi || !powiad) {
    throw new Error('Panel: API nie odpowiada');
  }
  const user = me.user;
  const staff = user.role === 'MODERATOR' || user.role === 'ADMIN';
  const maProfil = Boolean(profil.profile);
  const firma = firmy.companies[0];
  // Ta sama reguła roli co app/panel/page.tsx (fala 2, 21.10).
  const panelFirmy =
    !staff &&
    !maProfil &&
    (onboarding?.intent === 'COMPANY' || (Boolean(firma) && onboarding?.intent !== 'LEADER'));
  const nowy =
    !panelFirmy && !staff && !onboarding?.checklistDismissedAt && (moja?.razem ?? 0) === 0;

  const [zlecenia, oferty, zapytania, sprawy] = await Promise.all([
    firma ? serverApi<{ orders: Zlecenie[] }>('/me/orders') : null,
    maProfil
      ? serverApi<{ offers: Array<{ status: string; order: Zlecenie }> }>('/me/offers')
      : null,
    maProfil ? serverApi<{ asLeader: Array<{ status: string }> }>('/me/inquiries') : null,
    staff
      ? serverApi<{ cases: Array<{ createdAt?: string }> }>('/moderation/cases?status=OPEN')
      : null,
  ]);
  if (firma && !zlecenia) throw new Error('Panel: API nie odpowiada');
  const orders = zlecenia?.orders ?? [];
  const listings = uslugi.listings;

  const widziane = new Set<string>();
  const doZrobienia: Dzialanie[] = [];
  const dodaj = (d: Dzialanie) => {
    if (widziane.has(d.href)) return;
    widziane.add(d.href);
    doZrobienia.push(d);
  };
  if (panelFirmy) {
    for (const o of orders) {
      const href = `/zlecenia/${o.id}`;
      if (o.status === 'PUBLISHED' && o.offersCount > 0)
        dodaj({
          ikona: 'scales',
          tytul: `${o.offersCount} ${plural(o.offersCount, 'oferta', 'oferty', 'ofert')} do zlecenia „${o.title}”`,
          opis: 'Porównaj je obok siebie, zanim wybierzesz Lidera',
          cta: 'Porównaj oferty',
          href,
          pilne: true,
        });
      if (o.status === 'DELIVERED')
        dodaj({
          ikona: 'package',
          tytul: `Lider oddał pracę: „${o.title}”`,
          opis: 'Sprawdź ją i potwierdź wykonanie — wtedy obie strony wystawiają oceny',
          cta: 'Sprawdź pracę',
          href,
          pilne: true,
        });
    }
  }
  // Zlecenia z branży potrafią przyjść w kilku naraz: jeden wiersz, żeby nie zepchnęły rozmów, na które ktoś czeka.
  const zBranzy = powiad.notifications.filter((n) => !n.readAt && n.type === 'order_matching');
  if (zBranzy.length > 1)
    dodaj({
      ikona: 'clipboard-text',
      tytul: `${zBranzy.length} ${plural(zBranzy.length, 'nowe zlecenie', 'nowe zlecenia', 'nowych zleceń')} w Twojej branży`,
      opis: 'Możesz złożyć do nich ofertę',
      cta: 'Zobacz zlecenia',
      href: profil.profile?.industry
        ? `/zlecenia?industryId=${profil.profile.industry.id}`
        : '/zlecenia',
      czas: kiedy(zBranzy[0]!.createdAt),
      nowe: true,
    });
  for (const n of powiad.notifications) {
    if (n.readAt || (n.type === 'order_matching' && zBranzy.length > 1)) continue;
    const d = zPowiadomienia(n);
    if (d)
      dodaj({
        ...d,
        href: notificationHref(n.type, n.payload),
        czas: kiedy(n.createdAt),
        nowe: true,
        pilne: ['offer_accepted', 'order_delivered', 'leader_invited'].includes(n.type),
      });
  }
  for (const o of orders.filter((x) => x.status === 'DRAFT'))
    dodaj({
      ikona: 'note-pencil',
      tytul: `Szkic zlecenia „${o.title}”`,
      opis: 'Nie jest jeszcze widoczny dla Liderów',
      cta: 'Dokończ',
      href: `/zlecenia/${o.id}`,
      czas: o.createdAt ? kiedy(o.createdAt) : undefined,
    });
  for (const l of listings.filter((x) => x.status === 'DRAFT'))
    dodaj({
      ikona: 'note-pencil',
      tytul: `Szkic usługi „${l.title}”`,
      opis: 'Opublikuj, żeby Firmy mogły ją znaleźć',
      cta: 'Dokończ',
      href: `/uslugi/${l.slug}/edytuj`,
      czas: l.updatedAt || l.createdAt ? kiedy((l.updatedAt ?? l.createdAt)!) : undefined,
    });
  // Jeden przycisk główny na ekran — pierwszy wiersz kolejki.
  if (doZrobienia[0]) doZrobienia[0] = { ...doZrobienia[0], glowny: true };

  const pusto = doZrobienia.length === 0 && !nowy;
  const branza = profil.profile?.industry;
  const otwarte =
    pusto && branza
      ? await publicApi<{ total?: number }>(`/orders?industryIds=${branza.id}`, 0)
      : null;

  const opublikowane = listings.filter((l) => l.status === 'PUBLISHED').length;
  const szkice = listings.filter((l) => l.status === 'DRAFT').length;
  const otwarteZapytania = zapytania?.asLeader.filter((z) => z.status === 'OPEN').length ?? 0;
  const zlozone = oferty?.offers.filter((o) => o.status === 'SUBMITTED') ?? [];
  const sprawyOtwarte = sprawy?.cases.length ?? 0;
  const najstarsza = sprawy?.cases
    .map((c) => c.createdAt)
    .filter((x): x is string => Boolean(x))
    .sort()[0];
  const rules = levelsOrFallback(levels?.levels);

  const bok = (
    <BokPanelu
      ja={ja}
      firma={firma}
      panelFirmy={panelFirmy}
      social={social}
      moja={moja}
      nowy={nowy}
      rules={rules}
    />
  );

  const kroki: Array<[boolean, string, string, string, string]> = [
    [
      maProfil,
      'Uzupełnij profil Lidera',
      'Branża i jedno zdanie o tym, w czym jesteś dobry',
      'Uzupełnij',
      '/panel/profil',
    ],
    [
      listings.length > 0,
      'Opublikuj pierwszą usługę',
      'Pakiety i widełki — Firmy szukają konkretów',
      'Dodaj usługę',
      '/uslugi/nowa',
    ],
    [
      false,
      'Zdobądź pierwszy szczebel',
      'Zrealizowane zlecenie albo uznana odpowiedź w pytaniach grupy',
      'Grupy',
      '/grupy',
    ],
  ];

  const handle = social?.handle ?? null;
  const profilHref = handle ? `/profil/${handle}` : '/panel/profil';
  const dojrzewa = moja ? moja.czekaRynek + moja.czekaSpol : 0;

  return (
    <Rama
      aktywny=""
      reszta
      ja={
        panelFirmy && firma
          ? { ...jaRamy(ja), firma: { nazwa: firma.name, branza: '' } }
          : jaRamy(ja)
      }
      boczna={
        <aside className="bok">
          <div className="bok-lepki">
            {bok}
            <Stopka />
          </div>
        </aside>
      }
    >
      <div className="naglowek">
        <h1>Dziś</h1>
      </div>
      <ZakladkiPanelu akt="/panel" firma={panelFirmy} />
      <div className="mj-powit">
        <h2>Cześć, {ja.displayName.split(' ')[0]}</h2>
        <p>{panelFirmy && firma ? `Konto firmy ${firma.name}` : user.email}</p>
      </div>
      {weryf && !weryf.verified ? <BanerAdresu email={weryf.email} /> : null}

      {staff ? (
        <Sekcja id="dm" tytul="Moderacja">
          <Wiersz
            ikona="shield-check"
            tytul={
              sprawyOtwarte === 0
                ? 'Brak otwartych spraw'
                : `${sprawyOtwarte} ${plural(sprawyOtwarte, 'otwarta sprawa czeka', 'otwarte sprawy czekają', 'otwartych spraw czeka')} na decyzję`
            }
            opis="Zgłoszenia treści i użytkowników"
            czas={najstarsza ? temu(najstarsza) : undefined}
            cta="Przejdź do moderacji"
            href="/panel/moderacja"
            pilne={sprawyOtwarte > 0}
          />
          {user.role === 'ADMIN' ? (
            <>
              <Wiersz
                ikona="users-three"
                tytul="Użytkownicy i role"
                opis="Zmiana roli, blokady, historia"
                cta="Użytkownicy"
                href="/panel/uzytkownicy"
              />
              <Wiersz
                ikona="chart-line"
                tytul="Ruch z ostatnich 14 dni"
                opis="Dla zespołu, nie dla użytkowników; liczby zbiorcze bez imion"
                cta="Ruch"
                href="/panel/analityka"
              />
            </>
          ) : null}
        </Sekcja>
      ) : null}

      {doZrobienia.length > 0 ? (
        <Sekcja id="d1" tytul="Do zrobienia">
          {doZrobienia.map((d) => (
            <Wiersz key={d.href} {...d} />
          ))}
        </Sekcja>
      ) : null}

      {nowy ? (
        <>
          <Sekcja id="dn" tytul="Trzy kroki na start" prawy={<UkryjListe />}>
            {kroki.map(([zrobione, tytul, opis, cta, href]) => (
              <li className="mj-w" key={href}>
                <span className="mj-ik" style={zrobione ? { color: 'var(--success)' } : undefined}>
                  <Ico n={zrobione ? 'check-circle' : 'circle-dashed'} />
                </span>
                <div className="mj-t">
                  <b>{tytul}</b>
                  <small>{opis}</small>
                </div>
                <div className="mj-p">
                  {zrobione ? (
                    <span className="mj-t">
                      <small className="mj-st ok">Zrobione</small>
                    </span>
                  ) : (
                    <Link className="vbtn obrys" href={href}>
                      {cta}
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </Sekcja>
          <p className="mj-pusta">
            <Ico n="seal-check" /> Te kroki nie dają punktów. Punkt może dać Ci tylko drugi
            człowiek: ocena po zleceniu albo uznana odpowiedź.
          </p>
        </>
      ) : null}

      {pusto ? (
        <>
          <Sekcja
            id="d1"
            tytul="Do zrobienia"
            pusta="Nic teraz nie czeka na Twoją reakcję. Gdy ktoś odpowie na zlecenie, zapyta o usługę albo oceni pracę, zobaczysz to tutaj."
          />
          <Sekcja id="d2" tytul="Jeśli chcesz coś zacząć">
            <Wiersz
              ikona="chats-circle"
              tytul="Zadaj pytanie w swojej grupie"
              opis="Punkt społeczności daje uznana odpowiedź (do +50) albo głos „Doceniam” członka grupy (do +10)"
              cta="Pytania"
              href="/pytania"
            />
            <Wiersz
              ikona="clipboard-text"
              tytul="Zobacz otwarte zlecenia w swojej branży"
              opis={
                branza
                  ? `${branza.name}${otwarte?.total != null ? ` · ${nf(otwarte.total)} ${plural(otwarte.total, 'otwarte', 'otwarte', 'otwartych')}` : ''}`
                  : 'Zlecenia, na które możesz złożyć ofertę'
              }
              cta="Zlecenia"
              href="/zlecenia"
            />
          </Sekcja>
        </>
      ) : null}

      {moja && !panelFirmy && !nowy ? (
        <div className="mj-tel">
          <Link className="pasek-drabinki" href="/drabinka">
            <Aw
              name={ja.displayName}
              size={40}
              ring
              level={moja.level}
              progress={progress(moja.level, moja.razem, rules)}
              src={ja.avatarFileId ? `/api/v1/files/${ja.avatarFileId}/thumb` : null}
            />
            <span className="t">
              <b>
                {moja.levelName ?? 'Nowy w Portalu'} · {nf(moja.razem)} pkt
              </b>
              <small>
                {moja.next
                  ? `${nf(moja.next.missingPoints)} do „${moja.next.name}”`
                  : 'Najwyższy szczebel'}
                {dojrzewa ? ` · +${nf(dojrzewa)} dojrzewa` : ''}
              </small>
            </span>
            <Ico n="caret-right" />
          </Link>
        </div>
      ) : null}

      {panelFirmy && orders.length > 0 ? (
        <Sekcja
          id="d2"
          tytul="Twoje zlecenia"
          prawy={<Link href="/panel/zlecenia">Wszystkie zlecenia firmy</Link>}
        >
          {orders.slice(0, 5).map((o) => (
            <Wiersz
              key={o.id}
              ikona="clipboard-text"
              tytul={o.title}
              opis={`${ORDER_STATUS_LABELS[o.status] ?? o.status}${o.status === 'PUBLISHED' ? ` · ${o.offersCount} ${plural(o.offersCount, 'oferta', 'oferty', 'ofert')}` : ''}`}
              cta="Otwórz"
              href={`/zlecenia/${o.id}`}
            />
          ))}
        </Sekcja>
      ) : null}

      {!panelFirmy && !nowy && !pusto ? (
        <Sekcja id="dw" tytul="W toku">
          {maProfil ? (
            <>
              <Wiersz
                ikona="paper-plane-tilt"
                tytul="Oferty czekające na decyzję"
                opis={
                  zlozone[0]
                    ? `${zlozone.length} ${plural(zlozone.length, 'złożona', 'złożone', 'złożonych')} · ostatnia: „${zlozone[0].order.title}”`
                    : 'Żadna oferta nie czeka'
                }
                cta="Moje oferty"
                href="/panel/oferty"
              />
              <Wiersz
                ikona="storefront"
                tytul="Usługi"
                opis={`${opublikowane} ${plural(opublikowane, 'opublikowana', 'opublikowane', 'opublikowanych')} · ${szkice} ${plural(szkice, 'szkic', 'szkice', 'szkiców')} · ${otwarteZapytania} ${plural(otwarteZapytania, 'otwarte zapytanie', 'otwarte zapytania', 'otwartych zapytań')}`}
                cta="Moje usługi"
                href="/panel/uslugi"
              />
            </>
          ) : null}
          <Wiersz
            ikona="bookmark-simple"
            tytul="Zapisane"
            opis="Wpisy i pytania, do których chcesz wrócić"
            cta="Otwórz"
            href="/panel/zapisane"
          />
        </Sekcja>
      ) : null}

      {panelFirmy ? (
        firma ? (
          <div className="mj-tel">
            <Sekcja id="dt" tytul="Twoja firma">
              <Wiersz
                ikona="buildings"
                tytul={firma.name}
                opis="Strona firmy widoczna dla Liderów"
                cta="Profil firmy"
                href={`/firmy/${firma.id}`}
              />
            </Sekcja>
          </div>
        ) : null
      ) : nowy ? null : (
        <div className="mj-tel">
          <Sekcja id="dt" tytul="Twoja strona">
            <Wiersz
              ikona="user-circle"
              tytul="Profil publiczny"
              opis={`${handle ? `@${handle} · ` : ''}${social?.followers ?? 0} obserwujących`}
              cta="Zobacz"
              href={profilHref}
            />
            <Wiersz
              ikona="identification-badge"
              tytul="Wizytówka na stronę i do maila"
              opis="Znaczek z Twoim szczeblem i ocenami od firm"
              cta="Otwórz"
              href="/panel/wizytowka"
            />
            <Wiersz
              ikona="paper-plane-tilt"
              tytul="Zaproś Lidera"
              opis="Zaproszenie nie daje punktów ani prowizji"
              cta="Zaproś"
              href="/panel/zapros"
            />
          </Sekcja>
        </div>
      )}

      <div className="mj-stopka-tel">
        <Stopka />
      </div>
    </Rama>
  );
}
