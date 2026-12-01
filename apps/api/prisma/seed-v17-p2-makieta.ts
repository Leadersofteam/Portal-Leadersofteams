// Dane z makiety P2 (docs/redesign-propozycje/v17/pro/spolecznosc.js) w bazie DEV — do par zrzutów makieta ↔ Portal
// (audyt/harness/v17-p2-app-zrzuty.sh). Kasuje grupy i treści społeczności, więc NIGDY poza lokalną bazą.
import { PrismaClient } from '@prisma/client';

import { hashPassword } from '../src/modules/identity/password';

const prisma = new PrismaClient();
const H = 3_600_000;
const temu = (godz: number) => new Date(Date.now() - godz * H);

async function main() {
  if (!/@(127\.0\.0\.1|localhost)[:/]/.test(process.env.DATABASE_URL ?? ''))
    throw new Error('seed-v17-p2-makieta: tylko lokalna baza dev');
  await prisma.activityItem.deleteMany();
  await prisma.group.deleteMany();
  await prisma.socialPost.deleteMany();
  await prisma.topic.deleteMany();

  const haslo = await hashPassword('demo-portal-2026');
  const konto = async (klucz: string, nazwa: string, level: number, pkt: number) => {
    const email = `p2-${klucz}@demo.leadersofteams.pl`;
    const dane = {
      passwordHash: haslo,
      displayName: nazwa,
      handle: `p2-${klucz}`,
      emailVerifiedAt: temu(2000),
      createdAt: temu(2000),
    };
    const u = await prisma.user.upsert({
      where: { email },
      update: dane,
      create: { email, ...dane },
    });
    const stan = {
      marketplacePoints: Math.round(pkt * 0.75),
      communityPoints: pkt - Math.round(pkt * 0.75),
      totalPoints: pkt,
      level,
      isLeader: level > 0,
      rulesetVersion: 'v1',
    };
    await prisma.ladderState.upsert({
      where: { userId: u.id },
      update: stan,
      create: { userId: u.id, ...stan },
    });
    return u.id;
  };
  const ola = await konto('ola', 'Ola Wrzos', 3, 770);
  const tomek = await konto('tomek', 'Tomek Brzoza', 2, 410);
  const bartek = await konto('bartek', 'Bartek Lis', 4, 1900);
  const iga = await konto('iga', 'Iga Sosna', 2, 380);
  const ewa = await konto('ewa', 'Ewa Cis', 3, 900);
  const pawel = await konto('pawel', 'Paweł Klon', 1, 120);
  const kuba = await konto('kuba', 'Kuba Grab', 2, 320);
  const marta = await konto('marta', 'Marta Jodła', 3, 760);
  const adept = await konto('adept', 'Ala Lipa', 1, 120);

  const branze = await prisma.industry.findMany();
  const branza = (re: RegExp) => branze.find((b) => re.test(b.name))?.id ?? null;
  const grupa = (
    name: string,
    type: 'OPEN' | 'MODERATED',
    industryId: string | null,
    description: string,
    i: number,
  ) =>
    prisma.group.create({
      data: { name, type, industryId, description, createdById: ewa, createdAt: temu(900 + i) },
    });
  // Lista od najnowszej — jak kolejność w makiecie.
  const hvac = await grupa(
    'HVAC i chłodnictwo',
    'OPEN',
    branza(/HVAC|Instalac/i),
    'Klimatyzacja, wentylacja i chłodnictwo: dobór, serwis, odbiory i rozmowy o czynnikach.',
    0,
  );
  const form = await grupa(
    'Formalności i odbiory',
    'OPEN',
    null,
    'Protokoły, uprawnienia, umowy i odbiory. Pytaj, zanim podpiszesz.',
    1,
  );
  const pv = await grupa(
    'Fotowoltaika w praktyce',
    'MODERATED',
    branza(/Fotowolt|Energ/i),
    'Montaż, przyłączenia i magazyny energii. Dołączenie zatwierdza moderator grupy.',
    2,
  );
  const wyk = await grupa(
    'Wykończenia lokali usługowych',
    'OPEN',
    branza(/Wyko|Remont|Budow/i),
    'Harmonogramy, etapy i odbiory częściowe przy pracach w działających lokalach.',
    3,
  );
  const rozl = await grupa(
    'Rozliczenia i umowy',
    'MODERATED',
    null,
    'Zaliczki, aneksy, terminy płatności i spory o zakres.',
    4,
  );
  await grupa(
    'Elektrycy',
    'OPEN',
    branza(/Elektr/i),
    'Pomiary, przeglądy i instalacje w obiektach usługowych.',
    5,
  );

  const czlonek = (
    groupId: string,
    userId: string,
    role: 'MEMBER' | 'MODERATOR' = 'MEMBER',
    status: 'ACTIVE' | 'PENDING' | 'BANNED' = 'ACTIVE',
  ) => prisma.groupMembership.create({ data: { groupId, userId, role, status } });
  // Ewa moderuje HVAC; Ola jest członkiem Formalności i HVAC, czeka w Fotowoltaice.
  await czlonek(hvac.id, ewa, 'MODERATOR');
  for (const u of [ola, bartek, kuba, iga]) await czlonek(hvac.id, u);
  await czlonek(hvac.id, pawel, 'MEMBER', 'PENDING');
  await czlonek(form.id, ewa, 'MODERATOR');
  for (const u of [ola, tomek, bartek, iga, marta]) await czlonek(form.id, u);
  await czlonek(pv.id, ola, 'MEMBER', 'PENDING');
  await czlonek(rozl.id, ola);
  await czlonek(rozl.id, adept, 'MEMBER', 'BANNED');

  const watek = async (
    groupId: string,
    authorUserId: string,
    title: string,
    godz: number,
    odp: Array<[string, string, number]>,
    status: 'OPEN' | 'ANSWERED' | 'CLOSED',
    body = 'Wymiana instalacji w lokalu usługowym po poprzednim najemcy, odbiór z zarządcą budynku w przyszłym tygodniu. Poprzednio zarządca odrzucił protokół i nie napisał dlaczego.',
  ) => {
    const t = await prisma.thread.create({
      data: { groupId, authorUserId, title, body, status, createdAt: temu(godz) },
    });
    for (const [i, [autor, tresc, g]] of odp.entries()) {
      const a = await prisma.answer.create({
        data: {
          threadId: t.id,
          authorUserId: autor,
          body: tresc,
          isAccepted: status === 'ANSWERED' && i === 0,
          createdAt: temu(g),
        },
      });
      if (status === 'ANSWERED' && i === 0)
        await prisma.thread.update({ where: { id: t.id }, data: { acceptedAnswerId: a.id } });
    }
    return t;
  };
  const O1 =
    'Minimum: dane obiektu i obwodów, wyniki ciągłości przewodów, rezystancji izolacji, impedancji pętli zwarcia i zadziałania wyłączników różnicowoprądowych, do tego przyrząd z datą wzorcowania.\n\nNajczęściej odbiór pada na braku numeru świadectwa kwalifikacyjnego przy podpisie — dopisz go od razu.';
  const O2 =
    'Dołóż szkic z numeracją obwodów zgodną z opisami w rozdzielnicy. Inspektor porównuje to na miejscu.';
  const Q = 'Co musi być w protokole pomiarów, żeby odbiór przeszedł za pierwszym razem?';
  const glowny = await watek(
    form.id,
    tomek,
    Q,
    4,
    [
      [bartek, O1, 3],
      [iga, O2, 2],
    ],
    'ANSWERED',
  );
  const otwarty = await watek(
    form.id,
    ola,
    Q,
    5,
    [
      [bartek, O1, 3],
      [iga, O2, 2],
    ],
    'OPEN',
  );
  await watek(
    rozl.id,
    ola,
    'Przy jakiej wartości zlecenia podpisujecie aneks z zaliczką?',
    26,
    [],
    'OPEN',
  );
  const wiele = (n: number): Array<[string, string, number]> =>
    Array.from(
      { length: n },
      (_, i) => [[bartek, iga, kuba, marta, tomek][i % 5]!, O2, 20] as [string, string, number],
    );
  const czynnik = await watek(
    hvac.id,
    ewa,
    'Jaki czynnik do starszych jednostek kasetonowych przy wymianie sprężarki?',
    80,
    wiele(4),
    'ANSWERED',
  );
  await watek(
    wyk.id,
    iga,
    'Jak rozpisujecie harmonogram, gdy lokal musi działać w trakcie prac?',
    130,
    wiele(3),
    'ANSWERED',
  );
  await watek(
    pv.id,
    pawel,
    'Magazyn energii w pomieszczeniu technicznym: jakie odstępy przyjmujecie?',
    180,
    wiele(1),
    'OPEN',
  );
  await watek(
    rozl.id,
    kuba,
    'Czy firma może wymagać przeglądu przed sezonem w umowie serwisowej?',
    250,
    wiele(5),
    'ANSWERED',
  );
  const zamkniety = await watek(
    form.id,
    marta,
    'Kto podpisuje odbiór, gdy inwestor wysyła zastępcę bez pełnomocnictwa?',
    300,
    wiele(2),
    'CLOSED',
  );
  const pusty = await watek(form.id, tomek, Q, 400, [], 'OPEN');
  await watek(
    hvac.id,
    kuba,
    'Jak liczycie strumień powietrza dla kuchni z jednym okapem?',
    30,
    [],
    'OPEN',
  );

  const wpisG = async (
    groupId: string,
    authorUserId: string,
    type: 'DISCUSSION' | 'CASE_STUDY' | 'IDEA',
    title: string,
    body: string,
    godz: number,
    przypiety = false,
  ) =>
    prisma.post.create({
      data: {
        groupId,
        authorUserId,
        type,
        title,
        body,
        createdAt: temu(godz),
        pinnedAt: przypiety ? temu(godz) : null,
      },
    });
  const przyp = await wpisG(
    hvac.id,
    ewa,
    'DISCUSSION',
    'Zacznij tutaj: jak pytać, żeby dostać odpowiedź',
    'Podaj obiekt, urządzenie i to, co masz już sprawdzone. Pytania zadawaj w zakładce „Pytania” — tam odpowiedź można uznać.',
    700,
    true,
  );
  const piekarnia = await wpisG(
    hvac.id,
    bartek,
    'CASE_STUDY',
    'Wentylacja piekarni bez zatrzymania produkcji',
    'Zlecenie na wentylację zaplecza w działającej piekarni. Najtrudniejsze były okna czasowe, nie sama instalacja: pracowaliśmy między 5:00 a 7:00 i po zamknięciu. #HVAC',
    3,
  );
  const lista = await wpisG(
    hvac.id,
    kuba,
    'IDEA',
    'Wspólna lista kontrolna przeglądu przed sezonem',
    'Zbierzmy w jednym wpisie punkty, które każdy z nas sprawdza przed zimą. Zacznę od odpływu skroplin i filtrów.',
    25,
  );
  await wpisG(
    hvac.id,
    iga,
    'DISCUSSION',
    'Ile czasu rezerwujecie na pierwszy przegląd nowego obiektu?',
    'U nas pierwszy przegląd trwa dwa razy dłużej niż kolejne. Czy wpisujecie to w ofertę osobno?',
    90,
  );
  const swoj = await wpisG(
    hvac.id,
    ola,
    'DISCUSSION',
    'Skraplacz na dachu: kto odpowiada za dostęp?',
    'Zbieram zapisy z umów o dostępie serwisowym na dachy. Jak to rozwiązujecie?',
    200,
  );
  const odbior = await wpisG(
    form.id,
    iga,
    'DISCUSSION',
    'Odbiór częściowy: co wpisujecie w protokole?',
    'Przy etapach rozliczanych osobno warto mieć jeden wzór. #Formalności',
    27,
  );
  const umowa = await wpisG(
    form.id,
    bartek,
    'DISCUSSION',
    'Umowa serwisowa — zapis o dostępie do rozdzielni',
    'Bez tego zapisu dwa razy czekaliśmy pod zamkniętymi drzwiami. #Formalności',
    180,
  );
  await prisma.reaction.create({ data: { postId: przyp.id, userId: ola } });

  const komentarze = async (postId: string, autor: string) => {
    const a = await prisma.comment.create({
      data: {
        postId,
        authorUserId: iga,
        body: 'Okna czasowe to u nas to samo. Jak ustaliliście z piekarnią, kto otwiera zaplecze o piątej?',
        createdAt: temu(2),
      },
    });
    await prisma.comment.create({
      data: {
        postId,
        authorUserId: autor,
        parentId: a.id,
        body: 'Kierownik zmiany, z imienia i nazwiska w harmonogramie. Bez tego pierwszy dzień by przepadł.',
        createdAt: temu(1.5),
      },
    });
    await prisma.comment.create({
      data: { postId, authorUserId: tomek, body: '—', deletedAt: temu(1), createdAt: temu(1) },
    });
    await prisma.comment.create({
      data: { postId, authorUserId: kuba, body: 'Dobry opis. #HVAC', createdAt: temu(0.7) },
    });
  };
  await komentarze(piekarnia.id, bartek);

  const social = (authorUserId: string, body: string, godz: number, quotedPostId?: string) =>
    prisma.socialPost.create({ data: { authorUserId, body, createdAt: temu(godz), quotedPostId } });
  const cytat = await social(
    marta,
    'Odbiór etapami uratował nam termin na hotelu. Warto to wpisać do umowy.',
    90,
  );
  const T =
    'Skończyliśmy wentylację piekarni bez jednego dnia przerwy w wypieku. Trzy rzeczy, które to umożliwiły: harmonogram z godzinami pieców, osobne wejście dla ekipy i odbiór etapami. #HVAC';
  const wpis = await social(bartek, T, 3, cytat.id);
  const wlasny = await social(ola, T, 4, cytat.id);
  const bezKom = await social(kuba, 'Przegląd przed sezonem zaczynamy w tym tygodniu. #HVAC', 50);
  const t1 = await social(
    tomek,
    'Po trzecim odrzuconym protokole mam swoją listę załączników. Najczęściej brakowało świadectwa wzorcowania miernika. #Formalności',
    5,
  );
  const t2 = await social(
    marta,
    'Zgłoszenie przyłączenia mikroinstalacji: sprawdźcie moc umowną, zanim wyślecie dokumenty. #Formalności',
    80,
  );
  for (const [postId, autor] of [
    [wpis.id, bartek],
    [wlasny.id, ola],
  ] as const) {
    const a = await prisma.socialComment.create({
      data: {
        postId,
        authorUserId: iga,
        body: 'Okna czasowe to u nas to samo. Jak ustaliliście z piekarnią, kto otwiera zaplecze o piątej?',
        createdAt: temu(2),
      },
    });
    await prisma.socialComment.create({
      data: {
        postId,
        authorUserId: autor,
        parentId: a.id,
        body: 'Kierownik zmiany, z imienia i nazwiska w harmonogramie. Bez tego pierwszy dzień by przepadł.',
        createdAt: temu(1.5),
      },
    });
    await prisma.socialComment.create({
      data: { postId, authorUserId: tomek, body: '—', deletedAt: temu(1), createdAt: temu(1) },
    });
    await prisma.socialComment.create({
      data: { postId, authorUserId: kuba, body: 'Dobry opis. #HVAC', createdAt: temu(0.7) },
    });
  }
  await prisma.socialReaction.create({ data: { postId: wpis.id, userId: ola } });

  const temat = async (name: string) =>
    prisma.topic.create({
      data: {
        name,
        slug: name
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/ł/g, 'l')
          .toLowerCase()
          .replace(/ /g, '-'),
      },
    });
  const tf = await temat('Formalności');
  const th = await temat('HVAC');
  await temat('Pompy ciepła');
  const tfot = await temat('Fotowoltaika');
  await prisma.postTopic.create({ data: { postId: swoj.id, topicId: tfot.id } });
  await temat('Rozliczenia');
  await prisma.topic.create({ data: { name: 'Elektryka', slug: 'elektryka' } });
  for (const p of [t1, t2])
    await prisma.socialPostTopic.create({ data: { postId: p.id, topicId: tf.id } });
  for (const p of [odbior, umowa])
    await prisma.postTopic.create({ data: { postId: p.id, topicId: tf.id } });
  await prisma.socialPostTopic.create({ data: { postId: wpis.id, topicId: th.id } });
  await prisma.postTopic.create({ data: { postId: piekarnia.id, topicId: th.id } });
  // Pozostałe tematy dostają po jednym wpisie, żeby lista „Tematy” wyglądała jak w makiecie.
  for (const slug of ['pompy-ciepla', 'rozliczenia', 'elektryka']) {
    const t = await prisma.topic.findUniqueOrThrow({ where: { slug } });
    await prisma.postTopic.create({ data: { postId: swoj.id, topicId: t.id } });
  }
  const pustyTemat = await temat('Wykończenia');

  await prisma.activityItem.createMany({
    data: [
      {
        actorId: bartek,
        type: 'ANSWER_ACCEPTED',
        subjectId: `p2-${czynnik.id}`,
        meta: { threadId: czynnik.id, threadTitle: czynnik.title },
        createdAt: temu(0.08),
      },
      {
        actorId: kuba,
        type: 'POST_PUBLISHED',
        subjectId: lista.id,
        meta: { title: lista.title, groupId: hvac.id, groupName: hvac.name },
        createdAt: temu(0.15),
      },
      { actorId: bartek, type: 'SOCIAL_POST_PUBLISHED', subjectId: wpis.id, createdAt: temu(3) },
    ],
  });

  // Adresy dla skryptu zrzutów (jedna linia JSON).
  console.log(
    'P2IDS ' +
      JSON.stringify({
        watek: glowny.id,
        watekAutor: otwarty.id,
        watekZamkniety: zamkniety.id,
        watekPusty: pusty.id,
        wpis: wpis.id,
        wpisWlasny: wlasny.id,
        wpisPusty: bezKom.id,
        grupa: hvac.id,
        grupaModerowana: pv.id,
        grupaWyproszony: rozl.id,
        grupaForm: form.id,
        post: piekarnia.id,
        postWlasny: swoj.id,
        tematPusty: pustyTemat.slug,
      }),
  );
}

main().finally(() => prisma.$disconnect());
