// Dane z makiety P3 (docs/redesign-propozycje/v17/pro/moje.js) w bazie DEV — do par zrzutów makieta ↔ Portal
// (audyt/harness/v17-p3-app-zrzuty.sh). Uruchamiany PO seed-v17-p2-makieta.ts (bierze z niego konta i branże).
import { PrismaClient } from '@prisma/client';

import { hashPassword } from '../src/modules/identity/password';

const prisma = new PrismaClient();
const H = 3_600_000;
const temu = (godz: number) => new Date(Date.now() - godz * H);

async function main() {
  if (!/@(127\.0\.0\.1|localhost)[:/]/.test(process.env.DATABASE_URL ?? ''))
    throw new Error('seed-v17-p3-makieta: tylko lokalna baza dev');
  const haslo = await hashPassword('demo-portal-2026');
  const sanit = (
    await prisma.industry.upsert({
      where: { slug: 'instalacje-sanitarne' },
      update: {},
      create: { name: 'Instalacje sanitarne', slug: 'instalacje-sanitarne' },
    })
  ).id;

  const konto = async (klucz: string, nazwa: string, extra: object = {}) => {
    const email = `p3-${klucz}@demo.leadersofteams.pl`;
    const dane = {
      passwordHash: haslo,
      displayName: nazwa,
      handle: `p3-${klucz}`,
      emailVerifiedAt: temu(2000),
      createdAt: temu(2000),
      ...extra,
    };
    const u = await prisma.user.upsert({
      where: { email },
      update: dane,
      create: { email, ...dane },
    });
    return u.id;
  };
  const stan = async (userId: string, level: number, pkt: number) => {
    const d = {
      marketplacePoints: Math.round(pkt * 0.75),
      communityPoints: pkt - Math.round(pkt * 0.75),
      totalPoints: pkt,
      level,
      isLeader: level > 0,
      rulesetVersion: 'v1',
    };
    await prisma.ladderState.upsert({
      where: { userId },
      update: d,
      create: { userId, ...d },
    });
  };
  const lider = (userId: string, headline: string) =>
    prisma.leaderProfile.upsert({
      where: { userId },
      update: {},
      create: { userId, industryId: sanit, headline },
    });

  const dismissed = { checklistDismissedAt: temu(900), onboardingIntent: 'LEADER' };
  const ola = await konto('ola', 'Ola Wrzos', dismissed);
  const jan = await konto('jan', 'Jan Dąb', { onboardingIntent: 'COMPANY' });
  const nowy = await konto('nowy', 'Ola Wrzos', { onboardingIntent: 'LEADER' });
  const mod = await konto('mod', 'Ola Wrzos', { ...dismissed, role: 'MODERATOR' });
  const pusty = await konto('pusty', 'Ola Wrzos', dismissed);

  const olaL = await lider(ola, 'Instalatorka sanitarna i HVAC, Trójmiasto');
  for (const [title, url] of [
    ['Kotłownia w pensjonacie, Sopot', 'https://example.org/kotlownia'],
    ['Węzeł cieplny, kamienica w Gdyni', null],
  ] as const)
    await prisma.portfolioItem.create({ data: { leaderProfileId: olaL.id, title, url } });
  await lider(mod, 'Instalacje sanitarne i HVAC');
  await lider(pusty, 'Instalacje sanitarne i HVAC');
  for (const u of [ola, mod, pusty]) await stan(u, 3, 770);

  const firma = async (nazwa: string, owner: string) => {
    const c = await prisma.company.create({ data: { name: nazwa } });
    await prisma.companyMember.create({ data: { companyId: c.id, userId: owner } });
    return c.id;
  };
  const hotel = await firma('Hotel Nad Zatoką', jan);
  const zlecenie = (
    title: string,
    status: 'DRAFT' | 'PUBLISHED' | 'ACCEPTED' | 'DELIVERED' | 'CONFIRMED' | 'CANCELLED',
    i: number,
    companyId = hotel,
  ) =>
    prisma.order.create({
      data: {
        companyId,
        createdById: jan,
        industryId: sanit,
        title,
        description: 'Zakres prac opisany w zleceniu. Termin do uzgodnienia.',
        // Kwoty w złotych, jak w całej aplikacji (formatBudget, formularze) — nie w groszach.
        budgetMin: 8000,
        budgetMax: 24000,
        status: status as never,
        createdAt: temu(24 * (i + 1)),
      },
    });
  const pompy = await zlecenie('Wymiana pomp obiegowych w kotłowni', 'PUBLISHED', 0);
  const grzewcza = await zlecenie('Przegląd instalacji grzewczej', 'DELIVERED', 1);
  await zlecenie('Serwis klimatyzacji w recepcji', 'DRAFT', 2);
  await zlecenie('Remont łazienki w pokoju 12', 'CONFIRMED', 3);
  await zlecenie('Malowanie klatki schodowej', 'CANCELLED', 4);
  // Zlecenie pensjonatu należy do INNEJ firmy niż Hotel: w „Zleceniach firmy” Jana ma go nie być (makieta: 5 zleceń Hotelu),
  // a w ofertach Oli makieta podpisuje je „Pensjonat Leśna Cisza”.
  const pensjonat = await firma('Pensjonat Leśna Cisza', mod);
  const kotlownia = await zlecenie('Remont kotłowni w pensjonacie', 'PUBLISHED', 5, pensjonat);
  // Firma bez zleceń — stan „pusty” ekranu /panel/zlecenia (konto bez firmy dałoby stan „brak firmy”, nie pustą listę).
  const fp = await konto('fp', 'Jan Dąb', { onboardingIntent: 'COMPANY' });
  await firma('Hotel Nad Zatoką', fp);

  // Trzy oferty na pompach (Ola + dwóch z P2) i dwie złożone oferty Oli.
  const inni = await prisma.user.findMany({
    where: { email: { in: ['p2-bartek@demo.leadersofteams.pl', 'p2-iga@demo.leadersofteams.pl'] } },
  });
  const profile = [olaL];
  for (const u of inni) profile.push(await lider(u.id, 'Instalacje'));
  for (const p of profile)
    await prisma.offer.create({
      data: {
        orderId: pompy.id,
        leaderProfileId: p.id,
        message: 'Oferta z terminem 12 dni.',
        proposedBudget: 14800,
        proposedDays: 12,
      },
    });
  await prisma.offer.create({
    data: {
      orderId: kotlownia.id,
      leaderProfileId: olaL.id,
      message: 'Oferta z terminem 21 dni.',
      proposedBudget: 22500,
      proposedDays: 21,
    },
  });

  const usluga = async (title: string, status: string, i: number, priceFrom: number) =>
    prisma.serviceListing.create({
      data: {
        leaderProfileId: olaL.id,
        industryId: sanit,
        title,
        slug: `p3-usluga-${i}`,
        description: 'Opis usługi: zakres, terminy i warunki.',
        status: status as never,
        priceFrom,
        createdAt: temu(100 + i),
      },
    });
  const przeglad = await usluga('Przegląd instalacji HVAC przed sezonem', 'PUBLISHED', 1, 450);
  await usluga('Montaż pompy ciepła powietrze–woda', 'PUBLISHED', 2, 2400);
  await usluga('Serwis klimatyzacji kasetonowej', 'DRAFT', 3, 380);
  // Półka Oli (/panel/zapisane, /panel/ulubione): dwa wpisy grup i wpis ze strumienia z seeda P2, dwie usługi — własna i cudza.
  // Makieta rysuje na półce PYTANIA; zakładka w produkcie obejmuje tylko wpisy (BookmarkSubjectType), więc bierzemy wpisy grup.
  const watki = await prisma.post.findMany({
    where: {
      title: {
        in: [
          'Wentylacja piekarni bez zatrzymania produkcji',
          'Wspólna lista kontrolna przeglądu przed sezonem',
        ],
      },
    },
    select: { id: true },
  });
  const wpis = await prisma.socialPost.findFirst({
    where: { authorUserId: { not: ola } },
    orderBy: { createdAt: 'desc' },
    select: { id: true },
  });
  if (watki.length < 2 || !wpis) throw new Error('seed P3: brak treści P2 do zakładek Oli');
  let nr = 0;
  for (const w of watki)
    await prisma.bookmark.create({
      data: { userId: ola, subjectType: 'POST', subjectId: w.id, createdAt: temu(4 + 30 * nr++) },
    });
  await prisma.bookmark.create({
    data: { userId: ola, subjectType: 'SOCIAL_POST', subjectId: wpis.id, createdAt: temu(200) },
  });
  const bartek = inni.find((u) => u.email.startsWith('p2-bartek'));
  const bartekL = bartek
    ? await prisma.leaderProfile.findUnique({ where: { userId: bartek.id } })
    : null;
  if (!bartekL) throw new Error('seed P3: brak profilu Bartka do ulubionej usługi');
  const rekuperacja = await prisma.serviceListing.create({
    data: {
      leaderProfileId: bartekL.id,
      industryId: sanit,
      title: 'Montaż rekuperacji w domu jednorodzinnym',
      slug: 'p3-usluga-rekuperacja',
      description: 'Opis usługi: zakres, terminy i warunki.',
      status: 'PUBLISHED',
      priceFrom: 5800,
      createdAt: temu(300),
    },
  });
  await prisma.listingFavorite.create({
    data: { userId: ola, listingId: przeglad.id, createdAt: temu(10) },
  });
  await prisma.listingFavorite.create({
    data: { userId: ola, listingId: rekuperacja.id, createdAt: temu(20) },
  });

  const piekarnia = await firma('Piekarnia Złoty Kłos', jan === ola ? jan : mod);
  await prisma.inquiry.create({
    data: { listingId: przeglad.id, companyId: piekarnia, createdById: mod },
  });

  const pow = async (userId: string, type: string, payload: object, godz: number, i: number) =>
    prisma.notification.create({
      data: { userId, type, payload, dedupeKey: `p3-${type}-${i}`, createdAt: temu(godz) },
    });
  for (const u of [ola, mod]) {
    await pow(u, 'offer_accepted', { orderId: pompy.id, orderTitle: pompy.title }, 2, 1);
    await pow(u, 'inquiry_created', { listingTitle: przeglad.title, inquiryId: 'x' }, 26, 2);
    await pow(
      u,
      'order_confirmed',
      { orderId: kotlownia.id, orderTitle: 'Kamienica Pod Lipą' },
      74,
      3,
    );
    await pow(u, 'answer_received', { threadId: 'x' }, 98, 4);
  }
  // Historia punktów Oli jak w makiecie /panel/punkty: 23 wpisy, dwa najnowsze dojrzewają (razem +150, jak dotąd na /panel).
  // Pięć pierwszych ma PRAWDZIWE źródła (ocena, odpowiedź, głos), bo ekran bierze nazwy i tytuły z publicznej Osi światła.
  const [ewa, tomek] = await Promise.all(
    ['ewa', 'tomek'].map((k) =>
      prisma.user.findUniqueOrThrow({ where: { email: `p2-${k}@demo.leadersofteams.pl` } }),
    ),
  );
  const formalnosci = await prisma.group.findFirstOrThrow({
    where: { name: 'Formalności i odbiory' },
  });
  const ocena = async (orderId: string, autor: string, companyId: string, rating: number) =>
    (
      await prisma.review.create({
        data: {
          orderId,
          direction: 'COMPANY_TO_LEADER',
          authorUserId: autor,
          rating,
          subjectLeaderUserId: ola,
          subjectCompanyId: companyId,
          publishedAt: temu(24),
        },
      })
    ).id;
  const odpowiedz = async (autorPytania: string, title: string, uznana: boolean) => {
    const t = await prisma.thread.create({
      data: {
        groupId: formalnosci.id,
        authorUserId: autorPytania,
        title,
        body: 'Pytanie z praktyki, szczegóły w odpowiedziach.',
        status: (uznana ? 'ANSWERED' : 'OPEN') as never,
        createdAt: temu(24 * 40),
      },
    });
    return prisma.answer.create({
      data: {
        threadId: t.id,
        authorUserId: ola,
        body: 'Odpowiedź z własnej realizacji.',
        isAccepted: uznana,
      },
    });
  };
  const kamienica = await firma('Kamienica Pod Lipą', mod);
  const wezel = await zlecenie('Modernizacja węzła cieplnego', 'CONFIRMED', 20, kamienica);
  const zaplecze = await zlecenie('Wentylacja zaplecza', 'CONFIRMED', 33, piekarnia);
  const uznana = await odpowiedz(ewa.id, 'Jaki czynnik do jednostek kasetonowych?', true);
  const doceniona = await odpowiedz(tomek.id, 'Kto podpisuje protokół odbioru częściowego?', false);
  const glos = await prisma.answerVote.create({
    data: { answerId: doceniona.id, userId: tomek.id },
  });
  const pkt = (
    type: string,
    points: number,
    dni: number,
    status: string,
    zrodlo: [string, string],
    extra: object = {},
  ) =>
    prisma.pointEvent.create({
      data: {
        userId: ola,
        type: type as never,
        points,
        status: status as never,
        meta: {},
        sourceType: zrodlo[0],
        sourceId: zrodlo[1],
        rulesetVersion: 'v1',
        createdAt: temu(dni * 24),
        ...extra,
      },
    });
  await pkt('ORDER_COMPLETED_RATED', 100, 2, 'PENDING', [
    'Review',
    await ocena(grzewcza.id, jan, hotel, 5),
  ]);
  await pkt('ANSWER_ACCEPTED', 50, 5, 'PENDING', ['Answer', uznana.id], {
    grantedByUserId: ewa.id,
  });
  await pkt('ORDER_COMPLETED_RATED', 80, 19, 'CONFIRMED', [
    'Review',
    await ocena(wezel.id, mod, kamienica, 4),
  ]);
  await pkt('ANSWER_UPVOTED_QUALIFIED', 10, 23, 'CONFIRMED', ['AnswerVote', glos.id], {
    grantedByUserId: tomek.id,
  });
  await pkt('ORDER_COMPLETED_RATED', 100, 32, 'CONFIRMED', [
    'Review',
    await ocena(zaplecze.id, mod, piekarnia, 5),
  ]);
  for (let i = 5; i < 23; i++)
    await pkt(
      'ANSWER_UPVOTED_QUALIFIED',
      10,
      30 + i * 4,
      'CONFIRMED',
      ['AnswerVote', `p3-pkt-${i}`],
      {
        grantedByUserId: tomek.id,
      },
    );
  for (let i = 0; i < 5; i++)
    await prisma.moderationCase.create({
      data: { source: 'REPORT' as never, createdAt: temu(72 + i) },
    });

  console.log('P3OK', nowy);
}

main().finally(() => prisma.$disconnect());
