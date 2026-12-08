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
    status: 'DRAFT' | 'PUBLISHED' | 'ACCEPTED' | 'DELIVERED' | 'CONFIRMED',
    i: number,
  ) =>
    prisma.order.create({
      data: {
        companyId: hotel,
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
  await zlecenie('Przegląd instalacji grzewczej', 'DELIVERED', 1);
  await zlecenie('Serwis klimatyzacji w recepcji', 'DRAFT', 2);
  await zlecenie('Remont łazienki w pokoju 12', 'CONFIRMED', 3);
  const kotlownia = await zlecenie('Remont kotłowni w pensjonacie', 'PUBLISHED', 4);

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
  await prisma.pointEvent.create({
    data: {
      userId: ola,
      type: 'ORDER_COMPLETED_RATED',
      points: 150,
      meta: {},
      sourceType: 'review',
      sourceId: 'p3-pending',
      rulesetVersion: 'v1',
      createdAt: temu(48),
    },
  });
  for (let i = 0; i < 5; i++)
    await prisma.moderationCase.create({
      data: { source: 'REPORT' as never, createdAt: temu(72 + i) },
    });

  console.log('P3OK', nowy);
}

main().finally(() => prisma.$disconnect());
