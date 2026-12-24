// STRAŻNIK ANTY-MLM warstwy społecznościowej (ADR-004, brief §6).
//
// Test jest strukturalny, nie kosmetyczny: przechodzi PEŁNĄ ścieżkę społeczną
// (wpis → komentarz → docenienie → wzmianka → obserwowanie), zbiera WSZYSTKIE
// zdarzenia, jakie ta ścieżka wypuściła do outboxa, i sprawdza, że żadne z nich
// nie jest kluczem w subskrypcjach ladder. Dzięki temu złamanie granicy przez
// dodanie nowego zdarzenia w przyszłości wywali się TUTAJ, a nie w produkcji.
//
// Kluczowe zabezpieczenie: asercja `types.length > 0`. Bez niej test przechodziłby
// także wtedy, gdyby ścieżka nie wygenerowała żadnego zdarzenia — czyli zieleniłby
// się z niewłaściwego powodu.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildServer } from '../../server';
import type { AppContext } from '../../server';
import { loadConfig } from '../../shared/config';
import { createAcademyService } from '../academy/index';
import { createIdentityService } from '../identity/index';
import { ladderSubscriptions } from '../ladder/events';
import { createLadderService } from '../ladder/index';
import type { LadderService } from '../ladder/index';
import { createProfilesService } from '../marketplace/index';

async function academyDecyzja(ctx: AppContext, guideId: string) {
  const identity = createIdentityService(ctx.prisma);
  const academy = createAcademyService({
    prisma: ctx.prisma,
    identity,
    ladder: createLadderService(ctx.prisma),
    profiles: createProfilesService(ctx.prisma, identity),
  });
  const guide = await ctx.prisma.guide.findUniqueOrThrow({ where: { id: guideId } });
  await academy.decide(guideId, {
    decision: 'APPROVE',
    note: '',
    version: guide.updatedAt.toISOString(),
  });
}

const hasInfra = Boolean(process.env.DATABASE_URL && process.env.REDIS_URL);
const run = Date.now();

describe.skipIf(!hasInfra)('anty-MLM: aktywność społeczna nie daje ani jednego punktu', () => {
  let ctx: AppContext;
  const emails = [`antimlm-a-${run}@test.local`, `antimlm-b-${run}@test.local`];
  let aCookie = '';
  let bCookie = '';
  let aId = '';
  let bId = '';
  let bHandle = '';
  let companyId = '';
  let startedAt: Date;

  async function register(email: string, displayName: string) {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: { email, password: 'super-tajne-haslo-1', displayName },
    });
    expect(res.statusCode).toBe(201);
    return {
      cookie: res.headers['set-cookie'] as string,
      userId: (res.json() as { user: { id: string } }).user.id,
    };
  }

  beforeAll(async () => {
    ctx = await buildServer(loadConfig({ ...process.env, NODE_ENV: 'test', LOG_LEVEL: 'error' }));
    const a = await register(emails[0]!, 'Antymlm Aleksandra');
    const b = await register(emails[1]!, 'Antymlm Bartosz');
    aCookie = a.cookie;
    bCookie = b.cookie;
    aId = a.userId;
    bId = b.userId;
    startedAt = new Date();
  }, 120_000);

  afterAll(async () => {
    if (!ctx) return;
    await ctx.prisma.bookmark.deleteMany({ where: { userId: { in: [aId, bId] } } });
    await ctx.prisma.socialReaction.deleteMany({ where: { userId: { in: [aId, bId] } } });
    await ctx.prisma.socialComment.deleteMany({ where: { authorUserId: { in: [aId, bId] } } });
    await ctx.prisma.socialPost.deleteMany({ where: { authorUserId: { in: [aId, bId] } } });
    await ctx.prisma.topic.deleteMany({ where: { slug: { startsWith: 'antymlm' } } });
    await ctx.prisma.activityItem.deleteMany({ where: { actorId: { in: [aId, bId] } } });
    await ctx.prisma.guide.deleteMany({ where: { authorUserId: { in: [aId, bId] } } });
    await ctx.prisma.order.deleteMany({ where: { companyId } });
    await ctx.prisma.company.deleteMany({ where: { id: companyId } });
    await ctx.prisma.user.deleteMany({ where: { email: { in: emails } } });
    await ctx.prisma.industry.deleteMany({ where: { slug: `antymlm-${run}` } });
    await ctx.close();
  });

  it('pełna ścieżka społeczna nie tworzy PointEvent ani stanu Drabinki', async () => {
    // A obserwuje B (to nadaje B handle — potrzebny do wzmianki).
    const follow = await ctx.app.inject({
      method: 'PUT',
      url: `/api/v1/users/${bId}/follow`,
      headers: { cookie: aCookie },
    });
    expect(follow.statusCode).toBe(200);
    bHandle = (await ctx.prisma.user.findUnique({ where: { id: bId } }))?.handle ?? '';
    expect(bHandle).toBeTruthy();

    // B publikuje wpis.
    const post = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/social/posts',
      headers: { cookie: bCookie },
      payload: { body: 'Domykam właśnie wdrożenie panelu — wnioski w komentarzu.' },
    });
    expect(post.statusCode).toBe(201);
    const postId = (post.json() as { id: string }).id;

    // A komentuje ze wzmianką, docenia i dopisuje odpowiedź w wątku.
    const comment = await ctx.app.inject({
      method: 'POST',
      url: `/api/v1/social/posts/${postId}/comments`,
      headers: { cookie: aCookie },
      payload: { body: `Świetna robota @${bHandle} — jak rozwiązałeś kwestię migracji?` },
    });
    expect(comment.statusCode).toBe(201);

    const appreciate = await ctx.app.inject({
      method: 'PUT',
      url: `/api/v1/social/posts/${postId}/appreciate`,
      headers: { cookie: aCookie },
    });
    expect(appreciate.statusCode).toBe(200);

    // A PODAJE DALEJ wpis B z własnym komentarzem. Ten krok MUSI tu być: bez
    // niego zdarzenie `social.post_quoted` nigdy nie trafiłoby do zebranej listy
    // i test strzegłby ścieżki sprzed dodania cytowania, zieleniąc się przez
    // pominięcie nowej funkcji zamiast przez jej sprawdzenie.
    const quote = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/social/posts',
      headers: { cookie: aCookie },
      payload: {
        body: 'Warto przeczytać — dokładnie ten problem mieliśmy u siebie.',
        quotedPostId: postId,
      },
    });
    expect(quote.statusCode).toBe(201);

    // Wpis z #TEMATEM. Ten krok dołożony w S17 z tego samego powodu co krok
    // z cytowaniem: tematy to nowa powierzchnia społeczna, a test strzeże
    // WYŁĄCZNIE tego, przez co realnie przeszedł. Bez tego kroku zieleniłby się
    // przez pominięcie nowej funkcji.
    const tagged = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/social/posts',
      headers: { cookie: bCookie },
      payload: { body: `Podsumowanie tygodnia #antymlm${run} — wnioski w komentarzu.` },
    });
    expect(tagged.statusCode).toBe(201);

    // ODBIÓR NAGRODY DRABINKI (22.08, aktualizacja ADR-010). Panel nagrody na
    // /panel/punkty czyta WYŁĄCZNIE /me/ladder + /ladder/levels — ścieżka
    // odbioru nie ma prawa niczego emitować, inaczej „nagroda" stałaby się
    // trzecim źródłem punktów obok pracy i mentoringu. Krok dołożony do
    // ścieżki z tego samego powodu co cytowanie: strażnik strzeże tylko tego,
    // przez co realnie przeszedł.
    // ZAPROSZENIE LIDERA (PL5): jedyna funkcja z granicy anty-MLM w tym
    // programie. Krok MUSI tu być — inaczej strażnik zieleniłby się przez
    // pominięcie: zaproszenie nie tworzy zdarzenia, punktu ani wiersza w bazie.
    const invite = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/me/invitations',
      headers: { cookie: aCookie },
      payload: { email: `zaproszony-${run}@example.com`, message: 'Zobacz, warto.' },
    });
    expect(invite.statusCode).toBe(200);

    // ZAPROSZENIE DO ZLECENIA (24.12): publikacja, imienne zaproszenie i odmowa. Prefiks `marketplace.` jest dla laddera
    // dozwolony, więc sam prefiks tu NIE chroni — strażnik musi zobaczyć te zdarzenia na własne oczy.
    // Własna branża, nie „pierwsza z bazy”: na świeżej bazie bez seeda strażnik padał, zanim cokolwiek sprawdził.
    const branza = await ctx.prisma.industry.create({
      data: { name: `Strażnik anty-MLM ${run}`, slug: `antymlm-${run}` },
    });
    const profilB = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/me/leader-profile',
      headers: { cookie: bCookie },
      payload: { industryId: branza.id, headline: 'Prowadzę wdrożenia od A do Z' },
    });
    expect(profilB.statusCode).toBe(201);
    const firmaA = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/companies',
      headers: { cookie: aCookie },
      payload: { name: `Antymlm ${run}` },
    });
    companyId = firmaA.json().company.id;
    const szkic = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/orders',
      headers: { cookie: aCookie },
      payload: {
        companyId,
        industryId: branza.id,
        title: 'Zlecenie strażnika anty-MLM',
        description: 'Zaproszenie i odmowa nie są pracą, więc nie dają punktów.',
        budgetMin: 1000,
        budgetMax: 2000,
        inviteLeaderProfileIds: [profilB.json().id],
      },
    });
    expect(szkic.statusCode).toBe(201);
    const publikacja = await ctx.app.inject({
      method: 'POST',
      url: `/api/v1/orders/${szkic.json().id}/publish`,
      headers: { cookie: aCookie },
    });
    expect(publikacja.statusCode).toBe(200);
    const zaproszenia = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/me/order-invitations',
      headers: { cookie: bCookie },
    });
    const odmowa = await ctx.app.inject({
      method: 'POST',
      url: `/api/v1/order-invitations/${zaproszenia.json().invitations[0].id}/decline`,
      headers: { cookie: bCookie },
    });
    expect(odmowa.statusCode).toBe(200);

    // PORADNIK (24.12, ADR-012): napisanie, wysłanie do moderatora, zatwierdzenie i przeczytanie. Nauczanie jest blisko
    // mentoringu, który punkty daje — dlatego strażnik musi zobaczyć, że tu nie daje ich NIC.
    const poradnik = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/guides',
      headers: { cookie: bCookie },
      payload: {
        title: `Poradnik strażnika ${run}`,
        summary: 'Dla kogoś, kto pierwszy raz zleca wdrożenie i chce porównać oferty.',
        lessons: [{ title: 'Pierwsza część', body: 'Spisz, co dziś robicie ręcznie. '.repeat(10) }],
      },
    });
    expect(poradnik.statusCode, poradnik.body).toBe(201);
    const { id: poradnikId, slug: poradnikSlug } = poradnik.json() as { id: string; slug: string };
    const wyslany = await ctx.app.inject({
      method: 'POST',
      url: `/api/v1/guides/${poradnikId}/submit`,
      headers: { cookie: bCookie },
    });
    expect(wyslany.json().status).toBe('PENDING');
    // Decyzja przez serwis, nie przez rolę w sesji: ważne są zdarzenia, które wypuszcza, a nie to, kto kliknął.
    await academyDecyzja(ctx, poradnikId);
    const czytanie = await ctx.app.inject({
      method: 'GET',
      url: `/api/v1/guides/slug/${poradnikSlug}`,
      headers: { cookie: aCookie },
    });
    expect(czytanie.statusCode).toBe(200);

    const przedNagroda = await ctx.prisma.outboxEvent.count({
      where: { createdAt: { gte: startedAt } },
    });
    const ladderRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/me/ladder',
      headers: { cookie: aCookie },
    });
    expect(ladderRes.statusCode).toBe(200);
    const levelsRes = await ctx.app.inject({ method: 'GET', url: '/api/v1/ladder/levels' });
    expect(levelsRes.statusCode).toBe(200);
    // Definicje poziomów NIOSĄ flagi nagród — panel czyta je stąd, nie z widoku.
    const poziomy = (levelsRes.json() as { levels: Array<{ unlocksAppAccess: boolean }> }).levels;
    if (poziomy.length > 0) expect(poziomy.some((l) => l.unlocksAppAccess)).toBe(true);
    expect(await ctx.prisma.outboxEvent.count({ where: { createdAt: { gte: startedAt } } })).toBe(
      przedNagroda,
    );

    // Zbierz WSZYSTKIE zdarzenia wypuszczone przez ścieżkę DO TEJ PORY —
    // punkt odniesienia dla kroku z zakładką (niżej).
    const beforeBookmark = await ctx.prisma.outboxEvent.findMany({
      where: { createdAt: { gte: startedAt } },
      select: { type: true },
    });
    const typesBeforeBookmark = [...new Set(beforeBookmark.map((e) => e.type))];

    // ZAKŁADKA (S17). Krok dołożony z tego samego powodu co cytowanie i tematy:
    // strażnik strzeże wyłącznie tego, przez co realnie przeszedł.
    const bookmarked = await ctx.app.inject({
      method: 'PUT',
      url: `/api/v1/me/bookmarks/SOCIAL_POST/${postId}`,
      headers: { cookie: aCookie },
    });
    expect(bookmarked.statusCode).toBe(200);

    // STRUMIEŃ V17: nowe parametry odczytu (`types`, branża autora, szczebel w cytacie). To czysty odczyt —
    // krok jest w ścieżce, żeby strażnik widział go, gdyby kiedyś zaczął coś emitować.
    for (const url of [
      '/api/v1/feed?scope=all&types=SOCIAL_POST_PUBLISHED,LEVEL_ACHIEVED',
      '/api/v1/feed?scope=following&types=LISTING_PUBLISHED&limit=1',
      `/api/v1/social/posts/${postId}`,
    ]) {
      const read = await ctx.app.inject({ method: 'GET', url, headers: { cookie: aCookie } });
      expect(read.statusCode).toBe(200);
    }

    // Zbierz WSZYSTKIE zdarzenia wypuszczone przez tę ścieżkę.
    const events = await ctx.prisma.outboxEvent.findMany({
      where: { createdAt: { gte: startedAt } },
      select: { type: true },
    });
    const types = [...new Set(events.map((e) => e.type))];

    // Zakładka ma NIE emitować żadnego zdarzenia — tak jak onboarding. Brak
    // zdarzenia to brak drogi do laddera, czyli zabezpieczenie z architektury,
    // a nie z konfiguracji subskrypcji. Asercja jest tu zamiast `toContain`,
    // bo pilnujemy CISZY, a ciszy nie da się sprawdzić listą typów.
    expect(
      types.sort(),
      'zapisanie do zakładek wypuściło zdarzenie — prywatna półka nie może mieć drogi do laddera',
    ).toEqual(typesBeforeBookmark.sort());
    expect(
      types.length,
      'ścieżka społeczna nie wypuściła ŻADNEGO zdarzenia — test zieleniłby się z niewłaściwego powodu',
    ).toBeGreaterThan(0);

    // Kontrola pokrycia: skoro ścieżka zawiera cytowanie, jego zdarzenie MUSI
    // być na liście. Gdyby kiedyś zniknęło, chcemy czerwonego testu tutaj,
    // a nie cichego zawężenia tego, czego pilnujemy.
    expect(types).toContain('social.post_quoted');
    expect(types).toContain('marketplace.leader_invited');
    expect(types).toContain('marketplace.invitation_declined');
    expect(types).toContain('academy.guide_submitted');
    expect(types).toContain('academy.guide_approved');

    // Żadne z nich nie może być konsumowane przez ladder.
    const ladderTypes = Object.keys(ladderSubscriptions({} as LadderService));
    for (const type of types) {
      expect(ladderTypes, `ladder subskrybuje "${type}" — to złamanie ADR-004`).not.toContain(type);
    }

    // I twardy dowód po stronie danych: zero punktów, zero stanu Drabinki.
    expect(await ctx.prisma.pointEvent.count({ where: { userId: { in: [aId, bId] } } })).toBe(0);
    const states = await ctx.prisma.ladderState.findMany({ where: { userId: { in: [aId, bId] } } });
    for (const state of states) {
      expect(state.totalPoints).toBe(0);
    }
  });
});
