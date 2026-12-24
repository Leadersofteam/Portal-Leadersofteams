import type {
  CreateOfferInput,
  OfferMessageInput,
  CreateOrderInput,
  OrderFilters,
  UpdateOrderInput,
} from '@lot/contracts';
import type { OrderStatus, Prisma } from '@prisma/client';

import type { Cache } from '../../shared/cache';
import type { PrismaClient } from '../../shared/db';
import { toBooleanQuery } from '../../shared/fulltext';
import {
  ConflictError,
  DomainError,
  ForbiddenError,
  InvalidTransitionError,
  NotFoundError,
} from '../../shared/errors';
import { emitEvent } from '../../shared/outbox';
import { enforceFreshAccountQuota, FRESH_ACCOUNT_LIMITS } from '../../shared/quota';
import type { Redis } from '../../shared/redis';
import type { IdentityService } from '../identity/index';
import type { LadderService } from '../ladder/index';
import { createOrderInvitations } from './invitations';

// Cache publicznego listingu zleceń (D3) — TTL krótki, inwalidacja synchroniczna
// (bump wersji namespace) przy każdej zmianie widoczności zlecenia.
const ORDERS_CACHE_NS = 'orders';
const ORDERS_CACHE_TTL = 60;

export interface OrdersServiceDeps {
  prisma: PrismaClient;
  identity: Pick<
    IdentityService,
    | 'isCompanyMember'
    | 'getPublicCompanies'
    | 'getPublicUsers'
    | 'getUserCreatedAt'
    | 'getVerificationStatus'
    | 'getCompanyMemberUserIds'
    | 'isCompanyPublic'
  >;
  ladder: LadderService;
  // Walidacja własności zdjęć do zlecenia (moduł files); opcjonalna w testach i w workerze.
  files?: { assertOwned(fileId: string, ownerId: string, kind?: 'ORDER'): Promise<void> };
  cache?: Cache;
  redis?: Redis;
  // PL2 (D2): zlecenie gościa publikuje się dopiero po potwierdzeniu adresu.
  // Flaga zależy od środowiska: bez SMTP (dev/test) nie ma jak potwierdzić
  // adresu, więc bramka jest wyłączona — inaczej Portal bez poczty byłby
  // Portalem bez zleceń. Na produkcji (SMTP włączone) bramka działa dla
  // wszystkich publikacji: to też bariera anty-spam (R-03).
  publishRequiresVerifiedEmail?: boolean;
}

// Wątek przy ofercie żyje, dopóki obie strony mają o czym rozmawiać: oferta
// złożona albo przyjęta, zlecenie nieanulowane. Po wycofaniu/odrzuceniu oferty
// wątek zostaje do odczytu — nie kasujemy cudzych słów.
function offerThreadOpen(offerStatus: string, orderStatus: OrderStatus): boolean {
  return (offerStatus === 'SUBMITTED' || offerStatus === 'ACCEPTED') && orderStatus !== 'CANCELLED';
}

export function createOrdersService({
  prisma,
  identity,
  ladder,
  files,
  cache,
  redis,
  publishRequiresVerifiedEmail = false,
}: OrdersServiceDeps) {
  const invitations = createOrderInvitations({ prisma, identity, ladder, redis });

  // „Do wyceny”: praca na miejscu bez miejscowości i termin z przeszłości to zlecenie, którego nie da się wycenić.
  // Sprawdzane przy zapisie szkicu ORAZ przy publikacji — szkic potrafi przeleżeć swój termin.
  function assertPriceable(o: {
    workMode?: string | null;
    city?: string | null;
    deadlineAt?: Date | null;
  }) {
    if ((o.workMode === 'ONSITE' || o.workMode === 'HYBRID') && !o.city) {
      throw new DomainError(
        'CITY_REQUIRED',
        'Podaj miejscowość — przy pracy na miejscu Lider musi wiedzieć, gdzie dojechać',
        400,
      );
    }
    const dzis = new Date();
    dzis.setUTCHours(0, 0, 0, 0);
    if (o.deadlineAt && o.deadlineAt < dzis) {
      throw new DomainError(
        'DEADLINE_PAST',
        'Termin wykonania już minął — podaj późniejszą datę',
        400,
      );
    }
  }

  const naDzien = (d: string) => new Date(`${d}T00:00:00.000Z`);

  async function assertAttachments(userId: string, fileIds: string[]) {
    if (new Set(fileIds).size !== fileIds.length) {
      throw new DomainError('DUPLICATE_FILE', 'To samo zdjęcie dodano dwa razy', 400);
    }
    if (files) await Promise.all(fileIds.map((id) => files.assertOwned(id, userId, 'ORDER')));
  }

  async function requireOrder(orderId: string) {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundError('Zlecenie nie istnieje');
    return order;
  }

  async function requireCompanyMember(userId: string, companyId: string) {
    if (!(await identity.isCompanyMember(userId, companyId))) {
      throw new ForbiddenError('NOT_COMPANY_MEMBER', 'Nie należysz do tej firmy');
    }
  }

  async function requireIndustry(industryId: string) {
    const industry = await prisma.industry.findUnique({ where: { id: industryId } });
    if (!industry) throw new DomainError('UNKNOWN_INDUSTRY', 'Nieznana branża', 400);
  }

  // Przejście statusu z blokadą optymistyczną: update trafia tylko wtedy,
  // gdy zlecenie wciąż jest w oczekiwanym stanie (żadnych wyścigów).
  async function transition(
    tx: Prisma.TransactionClient,
    orderId: string,
    from: OrderStatus[],
    data: Prisma.OrderUpdateManyMutationInput,
  ) {
    const result = await tx.order.updateMany({
      where: { id: orderId, status: { in: from } },
      data,
    });
    if (result.count === 0) throw new InvalidTransitionError();
  }

  async function getAwardedLeaderUserId(orderId: string): Promise<string | null> {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { awardedOffer: { select: { leaderProfile: { select: { userId: true } } } } },
    });
    return order?.awardedOffer?.leaderProfile.userId ?? null;
  }

  // Właściwy odczyt listingu (owinięty cache-aside w listPublished).
  async function loadPublished(filters: OrderFilters) {
    // FULLTEXT w trybie boolowskim (prefiksy: „rekrut" znajduje „rekrutację").
    // Wyrażenie idzie jako PARAMETR — nigdy przez sklejanie stringów.
    // Gdy fraza jest zbyt krótka na indeks (innodb_ft_min_token_size = 3),
    // toBooleanQuery zwraca null i schodzimy na LIKE, zamiast pokazywać pustkę.
    let fulltextIds: string[] | null = null;
    let likeQ: string | null = null;
    if (filters.q) {
      const expr = toBooleanQuery(filters.q);
      if (expr) {
        const rows = await prisma.$queryRaw<Array<{ id: string }>>`
            SELECT id FROM orders
            WHERE MATCH(title, description) AGAINST(${expr} IN BOOLEAN MODE)
              AND status = 'PUBLISHED'
            LIMIT 200`;
        fulltextIds = rows.map((r) => r.id);
        if (fulltextIds.length === 0)
          return {
            orders: [],
            nextCursor: null,
            total: 0,
            industryCounts: {},
            budgetCounts: {},
            levelCounts: {},
          };
      } else {
        likeQ = filters.q;
      }
    }

    // Branże: `industryId` (stare trasy) + `industryIds` (lista po przecinku, V17 „Rynek”).
    const industryIds = [
      ...(filters.industryId ? [filters.industryId] : []),
      ...(filters.industryIds ?? '')
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean)
        .slice(0, 20),
    ];
    // Filtr składa się z trzech niezależnych części. Licznik przy opcji danego filtra (checkbox branży, przedział budżetu,
    // przedział poziomu) liczymy z pozostałych DWÓCH — pokazuje, ILE zleceń dałoby zaznaczenie opcji przy reszcie filtrów.
    const wspolne: Prisma.OrderWhereInput = {
      status: 'PUBLISHED',
      ...(fulltextIds ? { id: { in: fulltextIds } } : {}),
      ...(likeQ ? { title: { contains: likeQ } } : {}),
      // Tryb mieszany pasuje do obu wyborów: Lider zdalny zrobi część, miejscowy też. Zlecenia bez podanego trybu
      // (sprzed 24.12) nie udają żadnego z nich — widać je bez filtra.
      ...(filters.workMode ? { workMode: { in: [filters.workMode, 'HYBRID'] } } : {}),
      ...(filters.city ? { city: { contains: filters.city } } : {}),
    };
    const levelW: Prisma.OrderWhereInput =
      filters.maxMinLevel !== undefined || filters.minLevelFrom !== undefined
        ? {
            minLevel: {
              ...(filters.maxMinLevel !== undefined ? { lte: filters.maxMinLevel } : {}),
              ...(filters.minLevelFrom !== undefined ? { gte: filters.minLevelFrom } : {}),
            },
          }
        : {};
    const budgetW: Prisma.OrderWhereInput = {
      ...(filters.budgetMin !== undefined ? { budgetMax: { gte: filters.budgetMin } } : {}),
      ...(filters.budgetMax !== undefined ? { budgetMin: { lte: filters.budgetMax } } : {}),
    };
    const industryW: Prisma.OrderWhereInput = industryIds.length
      ? { industryId: { in: industryIds } }
      : {};
    const where: Prisma.OrderWhereInput = { ...wspolne, ...levelW, ...budgetW, ...industryW };

    const rows = await prisma.order.findMany({
      where,
      include: { industry: true },
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      take: filters.limit + 1,
      ...(filters.cursor ? { cursor: { id: filters.cursor }, skip: 1 } : {}),
    });

    // Przedziały jak w filtrach V17 „Rynek” (te same granice co parametry budgetMin/budgetMax/minLevelFrom/maxMinLevel).
    const BUDGET_BUCKETS: Record<string, Prisma.OrderWhereInput> = {
      '': {},
      do5: { budgetMin: { lte: 5000 } },
      '5-20': { budgetMax: { gte: 5000 }, budgetMin: { lte: 20000 } },
      '20-60': { budgetMax: { gte: 20000 }, budgetMin: { lte: 60000 } },
      '60+': { budgetMax: { gte: 60000 } },
    };
    const LEVEL_BUCKETS: Record<string, Prisma.OrderWhereInput> = {
      bez: { minLevel: 0 },
      do3: { minLevel: { gte: 1, lte: 3 } },
      l4: { minLevel: { gte: 4 } },
    };
    const countBuckets = async (
      buckets: Record<string, Prisma.OrderWhereInput>,
      rest: Prisma.OrderWhereInput,
    ) =>
      Object.fromEntries(
        await Promise.all(
          Object.entries(buckets).map(
            async ([k, w]) => [k, await prisma.order.count({ where: { AND: [rest, w] } })] as const,
          ),
        ),
      );
    const [total, byIndustry, budgetCounts, levelCounts] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.groupBy({
        by: ['industryId'],
        where: { ...wspolne, ...levelW, ...budgetW },
        _count: { _all: true },
      }),
      countBuckets(BUDGET_BUCKETS, { ...wspolne, ...levelW, ...industryW }),
      countBuckets(LEVEL_BUCKETS, { ...wspolne, ...budgetW, ...industryW }),
    ]);
    const hasMore = rows.length > filters.limit;
    const page = hasMore ? rows.slice(0, filters.limit) : rows;
    const companies = await identity.getPublicCompanies(page.map((o) => o.companyId));
    // V17 „Światło” (expand-only): licznik złożonych ofert i znacznik firmy ze
    // sprawdzonym NIP. Jedno groupBy na stronę — bez N+1. Wycofane oferty nie liczą się.
    const offerCounts = await prisma.offer.groupBy({
      by: ['orderId'],
      where: { orderId: { in: page.map((o) => o.id) }, status: { not: 'WITHDRAWN' } },
      _count: { _all: true },
    });
    const offersByOrder = new Map(offerCounts.map((c) => [c.orderId, c._count._all]));
    return {
      orders: page.map((o) => ({
        id: o.id,
        title: o.title,
        industry: o.industry,
        budgetMin: o.budgetMin,
        budgetMax: o.budgetMax,
        minLevel: o.minLevel,
        workMode: o.workMode,
        city: o.city,
        deadlineAt: o.deadlineAt,
        publishedAt: o.publishedAt,
        companyName: companies.get(o.companyId)?.name ?? 'Firma',
        companyVerified: Boolean(companies.get(o.companyId)?.nipVerifiedAt),
        offersCount: offersByOrder.get(o.id) ?? 0,
      })),
      nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
      // V17 „Rynek”: „N z M” i liczniki przy branżach (addytywnie — stare trasy je ignorują).
      total,
      industryCounts: Object.fromEntries(byIndustry.map((g) => [g.industryId, g._count._all])),
      budgetCounts,
      levelCounts,
    };
  }

  return {
    ...invitations.api,

    async createDraft(userId: string, input: CreateOrderInput) {
      await requireCompanyMember(userId, input.companyId);
      await requireIndustry(input.industryId);
      const wycena = {
        workMode: input.workMode ?? null,
        // Miejscowość przy pracy zdalnej nic nie znaczy, a na karcie wyglądałaby jak wymaganie.
        city: input.workMode === 'REMOTE' ? null : input.city || null,
        deadlineAt: input.deadline ? naDzien(input.deadline) : null,
      };
      assertPriceable(wycena);
      const attachments = input.attachmentFileIds ?? [];
      await assertAttachments(userId, attachments);
      const invited = await invitations.assertInvitable(
        input.companyId,
        input.minLevel,
        input.inviteLeaderProfileIds ?? [],
      );
      await invitations.countInvites(userId, invited.length);
      const order = await prisma.order.create({
        data: {
          companyId: input.companyId,
          createdById: userId,
          industryId: input.industryId,
          title: input.title,
          description: input.description,
          budgetMin: input.budgetMin,
          budgetMax: input.budgetMax,
          minLevel: input.minLevel,
          ...wycena,
          attachments: { create: attachments.map((fileId, position) => ({ fileId, position })) },
          // Zaproszony Lider dowie się dopiero przy publikacji (invitations.emitForPublished).
          invitations: {
            create: invited.map((leaderProfileId) => ({
              leaderProfileId,
              invitedByUserId: userId,
            })),
          },
        },
      });
      return { id: order.id, status: order.status };
    },

    async updateDraft(userId: string, orderId: string, input: UpdateOrderInput) {
      const order = await requireOrder(orderId);
      await requireCompanyMember(userId, order.companyId);
      if (order.status !== 'DRAFT') {
        throw new InvalidTransitionError('Edytować można tylko szkic zlecenia');
      }
      if (input.industryId) await requireIndustry(input.industryId);
      const { deadline, attachmentFileIds, ...pola } = input;
      const workMode = pola.workMode === undefined ? order.workMode : pola.workMode;
      const city =
        workMode === 'REMOTE' ? null : pola.city === undefined ? order.city : pola.city || null;
      const deadlineAt =
        deadline === undefined ? order.deadlineAt : deadline ? naDzien(deadline) : null;
      assertPriceable({ workMode, city, deadlineAt });
      if (attachmentFileIds) await assertAttachments(userId, attachmentFileIds);
      if (pola.minLevel !== undefined && pola.minLevel > order.minLevel) {
        await invitations.assertThresholdFits(orderId, pola.minLevel);
      }
      await prisma.$transaction(async (tx) => {
        // Status w warunku: publikacja w drugiej karcie nie może zostać nadpisana spóźnioną edycją szkicu.
        await transition(tx, orderId, ['DRAFT'], { ...pola, workMode, city, deadlineAt });
        if (attachmentFileIds) {
          await tx.orderAttachment.deleteMany({ where: { orderId } });
          await tx.orderAttachment.createMany({
            data: attachmentFileIds.map((fileId, position) => ({ orderId, fileId, position })),
          });
        }
      });
      return { id: orderId };
    },

    async publish(userId: string, orderId: string) {
      const order = await requireOrder(orderId);
      await requireCompanyMember(userId, order.companyId);
      if (publishRequiresVerifiedEmail) {
        const verification = await identity.getVerificationStatus(userId);
        if (!verification?.verified) {
          throw new ForbiddenError(
            'EMAIL_NOT_VERIFIED',
            'Potwierdź adres e-mail, żeby opublikować zlecenie — link wysłaliśmy przy rejestracji, nowy znajdziesz w panelu.',
          );
        }
      }
      assertPriceable(order);
      // Limit publikacji dla świeżych kont (D7) — bariera anty-spam.
      await enforceFreshAccountQuota(
        redis,
        identity.getUserCreatedAt,
        userId,
        FRESH_ACCOUNT_LIMITS.order_publish,
      );
      await prisma.$transaction(async (tx) => {
        await transition(tx, orderId, ['DRAFT'], {
          status: 'PUBLISHED',
          publishedAt: new Date(),
        });
        await emitEvent(tx, 'marketplace.order_published', {
          orderId,
          companyId: order.companyId,
          minLevel: order.minLevel,
        });
        await invitations.emitForPublished(tx, order);
      });
      await cache?.bump(ORDERS_CACHE_NS); // listing zleceń nieaktualny
      return { id: orderId, status: 'PUBLISHED' as const };
    },

    async cancel(userId: string, orderId: string) {
      const order = await requireOrder(orderId);
      await requireCompanyMember(userId, order.companyId);
      await prisma.$transaction(async (tx) => {
        // Anulować można do momentu rozpoczęcia pracy.
        await transition(tx, orderId, ['DRAFT', 'PUBLISHED', 'AWARDED'], {
          status: 'CANCELLED',
        });
        await emitEvent(tx, 'marketplace.order_cancelled', { orderId });
      });
      await cache?.bump(ORDERS_CACHE_NS);
      return { id: orderId, status: 'CANCELLED' as const };
    },

    // Listing publiczny. Decyzja projektowa: wszystkie opublikowane zlecenia
    // są WIDOCZNE (SEO + transparentność), ale ofertowanie wymaga poziomu
    // >= minLevel (bramka w submitOffer) — brief 3.2.
    async listPublished(filters: OrderFilters) {
      // Cache-aside (D3): widok w pełni publiczny, klucz = filtry. NIGDY dla
      // danych punktowych. Brak cache (część testów) → odczyt bezpośredni.
      if (!cache) return loadPublished(filters);
      return cache.getOrSet(ORDERS_CACHE_NS, filters, ORDERS_CACHE_TTL, () =>
        loadPublished(filters),
      );
    },

    async getOrder(orderId: string, viewerId: string | null) {
      const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: {
          industry: true,
          attachments: { orderBy: { position: 'asc' }, include: { file: true } },
        },
      });
      if (!order) throw new NotFoundError('Zlecenie nie istnieje');

      const isCompanyMember = viewerId
        ? await identity.isCompanyMember(viewerId, order.companyId)
        : false;
      const awardedLeaderUserId = await getAwardedLeaderUserId(orderId);
      const isAwardedLeader = viewerId !== null && viewerId === awardedLeaderUserId;

      // Szkice widzi tylko firma — także szkic anulowany przed publikacją (`publishedAt = null`), który nigdy nie był publiczny.
      const nigdyNieopublikowane =
        order.status === 'DRAFT' || (order.status === 'CANCELLED' && !order.publishedAt);
      if (nigdyNieopublikowane && !isCompanyMember) {
        throw new NotFoundError('Zlecenie nie istnieje');
      }

      const companies = await identity.getPublicCompanies([order.companyId]);
      // V17 „Rynek”: licznik ofert (fakt zlecenia, nie popularność) i ślad firmy; goście i inni Liderzy
      // dostają same liczby — treść ofert zostaje widoczna wyłącznie dla firmy.
      const [offersCount, companyOrdersCount] = await Promise.all([
        prisma.offer.count({ where: { orderId, status: { not: 'WITHDRAWN' } } }),
        prisma.order.count({
          where: { companyId: order.companyId, status: { notIn: ['DRAFT', 'CANCELLED'] } },
        }),
      ]);
      const myOffer =
        viewerId && !isCompanyMember
          ? await prisma.offer.findFirst({
              where: { orderId, leaderProfile: { userId: viewerId } },
              select: { id: true, status: true, message: true, proposedBudget: true },
            })
          : null;
      // Zlecenie bez ani jednej publicznej strony (firma usunięta lub ukryta, wykonawca niewidoczny) widzą już tylko
      // uczestnicy. Do 24.12 zostawało pod swoim adresem razem z ocenami i nazwiskami. Otwartego (PUBLISHED) nie
      // chowamy: jest na liście /zlecenia, więc link z listy prowadziłby donikąd.
      if (order.status !== 'PUBLISHED' && !isCompanyMember && !isAwardedLeader && !myOffer) {
        const jawne =
          (await identity.isCompanyPublic(order.companyId)) ||
          (await prisma.offer.count({
            where: { awardedFor: { id: orderId }, leaderProfile: { isVisible: true } },
          })) > 0;
        if (!jawne) throw new NotFoundError('Zlecenie nie istnieje');
      }
      const myInvitation =
        viewerId && !isCompanyMember && !myOffer && order.status === 'PUBLISHED'
          ? await prisma.orderInvitation.findFirst({
              where: { orderId, leaderProfile: { userId: viewerId } },
              select: { id: true, status: true },
            })
          : null;

      // Bez profilu nie da się złożyć oferty — ekran mówi o tym przed formularzem, nie po jego wysłaniu.
      const hasLeaderProfile = viewerId
        ? (await prisma.leaderProfile.count({ where: { userId: viewerId } })) > 0
        : false;

      return {
        order: {
          id: order.id,
          title: order.title,
          description: order.description,
          industry: order.industry,
          budgetMin: order.budgetMin,
          budgetMax: order.budgetMax,
          minLevel: order.minLevel,
          workMode: order.workMode,
          city: order.city,
          deadlineAt: order.deadlineAt,
          attachments: order.attachments.map((a) => ({
            fileId: a.fileId,
            width: a.file.width,
            height: a.file.height,
          })),
          status: order.status,
          publishedAt: order.publishedAt,
          companyId: order.companyId,
          companyName: companies.get(order.companyId)?.name ?? 'Firma',
          companyVerified: Boolean(companies.get(order.companyId)?.nipVerifiedAt),
          companyOrdersCount,
          offersCount,
        },
        viewer: { isCompanyMember, isAwardedLeader, myOffer, myInvitation, hasLeaderProfile },
      };
    },

    async submitOffer(userId: string, orderId: string, input: CreateOfferInput) {
      const profile = await prisma.leaderProfile.findUnique({ where: { userId } });
      if (!profile) {
        throw new DomainError(
          'PROFILE_REQUIRED',
          'Aby złożyć ofertę, najpierw utwórz profil Lidera',
          400,
        );
      }
      const order = await requireOrder(orderId);
      if (order.status !== 'PUBLISHED') {
        throw new InvalidTransitionError('Oferty można składać tylko do opublikowanych zleceń');
      }
      // Konflikt interesów: członek firmy nie ofertuje własnego zlecenia
      // (guardrail antyfraudowy — ADR-004: powiązania osoba↔firma).
      if (await identity.isCompanyMember(userId, order.companyId)) {
        throw new ForbiddenError('OWN_COMPANY', 'Nie możesz ofertować zlecenia własnej firmy');
      }
      // Bramka zaufania stopniowanego (brief 3.2): poziom z Drabinki.
      const level = await ladder.getLevel(userId);
      if (level < order.minLevel) {
        throw new ForbiddenError(
          'LEVEL_TOO_LOW',
          `To zlecenie wymaga poziomu ${order.minLevel} w Drabince Lidera (Twój poziom: ${level})`,
        );
      }
      try {
        return await prisma.$transaction(async (tx) => {
          const offer = await tx.offer.create({
            data: {
              orderId,
              leaderProfileId: profile.id,
              message: input.message,
              proposedBudget: input.proposedBudget ?? null,
              proposedDays: input.proposedDays ?? null,
            },
          });
          await emitEvent(tx, 'marketplace.offer_submitted', {
            offerId: offer.id,
            orderId,
            orderTitle: order.title,
            leaderUserId: userId,
            companyId: order.companyId,
          });
          return { id: offer.id };
        });
      } catch (err: unknown) {
        if (typeof err === 'object' && err !== null && 'code' in err && err.code === 'P2002') {
          throw new ConflictError('OFFER_EXISTS', 'Złożyłeś już ofertę do tego zlecenia');
        }
        throw err;
      }
    },

    async withdrawOffer(userId: string, offerId: string) {
      const result = await prisma.offer.updateMany({
        where: { id: offerId, status: 'SUBMITTED', leaderProfile: { userId } },
        data: { status: 'WITHDRAWN' },
      });
      if (result.count === 0) {
        throw new InvalidTransitionError('Nie można wycofać tej oferty');
      }
    },

    async listOffersForOrder(userId: string, orderId: string) {
      const order = await requireOrder(orderId);
      await requireCompanyMember(userId, order.companyId);
      const offers = await prisma.offer.findMany({
        where: { orderId, status: { in: ['SUBMITTED', 'ACCEPTED'] } },
        include: {
          leaderProfile: { include: { industry: true } },
          _count: { select: { messages: true } },
        },
        orderBy: { createdAt: 'asc' },
      });
      const users = await identity.getPublicUsers(offers.map((o) => o.leaderProfile.userId));
      return offers.map((o) => ({
        id: o.id,
        message: o.message,
        proposedBudget: o.proposedBudget,
        proposedDays: o.proposedDays,
        status: o.status,
        createdAt: o.createdAt,
        messagesCount: o._count.messages,
        leader: {
          profileId: o.leaderProfile.id,
          // V17 „Rynek”: handle → punkty i poziom oferenta z publicznej Osi światła (to samo źródło co profil).
          handle: users.get(o.leaderProfile.userId)?.handle ?? null,
          displayName: users.get(o.leaderProfile.userId)?.displayName ?? 'Lider',
          headline: o.leaderProfile.headline,
          industry: o.leaderProfile.industry.name,
        },
      }));
    },

    async acceptOffer(userId: string, offerId: string) {
      const offer = await prisma.offer.findUnique({
        where: { id: offerId },
        include: { order: true, leaderProfile: { select: { userId: true } } },
      });
      if (!offer) throw new NotFoundError('Oferta nie istnieje');
      await requireCompanyMember(userId, offer.order.companyId);
      if (offer.status !== 'SUBMITTED') {
        throw new InvalidTransitionError('Ta oferta nie jest już aktywna');
      }
      await prisma.$transaction(async (tx) => {
        await transition(tx, offer.orderId, ['PUBLISHED'], { status: 'AWARDED' });
        // updateMany nie przyjmuje pól relacyjnych — connect po udanym przejściu.
        await tx.order.update({
          where: { id: offer.orderId },
          data: { awardedOffer: { connect: { id: offerId } } },
        });
        await tx.offer.update({ where: { id: offerId }, data: { status: 'ACCEPTED' } });
        await tx.offer.updateMany({
          where: { orderId: offer.orderId, status: 'SUBMITTED' },
          data: { status: 'REJECTED' },
        });
        await emitEvent(tx, 'marketplace.offer_accepted', {
          offerId,
          orderId: offer.orderId,
          orderTitle: offer.order.title,
          leaderUserId: offer.leaderProfile.userId,
        });
      });
      await cache?.bump(ORDERS_CACHE_NS); // zlecenie opuszcza listing PUBLISHED
      return { orderId: offer.orderId };
    },

    async start(userId: string, orderId: string) {
      const awardedLeader = await getAwardedLeaderUserId(orderId);
      if (awardedLeader !== userId) {
        throw new ForbiddenError('NOT_AWARDED_LEADER', 'Tylko wybrany Lider może rozpocząć pracę');
      }
      await prisma.$transaction(async (tx) => {
        await transition(tx, orderId, ['AWARDED'], { status: 'IN_PROGRESS' });
        await emitEvent(tx, 'marketplace.order_started', { orderId, leaderUserId: userId });
      });
    },

    async deliver(userId: string, orderId: string) {
      const awardedLeader = await getAwardedLeaderUserId(orderId);
      if (awardedLeader !== userId) {
        throw new ForbiddenError('NOT_AWARDED_LEADER', 'Tylko wybrany Lider może oddać pracę');
      }
      const order = await requireOrder(orderId);
      await prisma.$transaction(async (tx) => {
        await transition(tx, orderId, ['IN_PROGRESS'], { status: 'DELIVERED' });
        // companyId + tytuł w payloadzie: do 04.09 oddanie pracy NIE
        // powiadamiało Firmy (jedyny krok cyklu bez adresata), a to Firma ma
        // teraz zrobić kolejny ruch — potwierdzić wykonanie.
        await emitEvent(tx, 'marketplace.order_delivered', {
          orderId,
          orderTitle: order.title,
          companyId: order.companyId,
          leaderUserId: userId,
        });
      });
    },

    // Obustronne domknięcie (ADR-006): potwierdzenie firmy kończy zlecenie.
    // Zdarzenie order_confirmed otworzy w sprincie 2–3 okno ocen (Review),
    // z których dopiero naliczą się punkty (PENDING → CONFIRMED, ADR-004).
    async confirm(userId: string, orderId: string) {
      const order = await requireOrder(orderId);
      await requireCompanyMember(userId, order.companyId);
      const leaderUserId = await getAwardedLeaderUserId(orderId);
      await prisma.$transaction(async (tx) => {
        await transition(tx, orderId, ['DELIVERED'], { status: 'CONFIRMED' });
        await emitEvent(tx, 'marketplace.order_confirmed', {
          orderId,
          orderTitle: order.title,
          companyId: order.companyId,
          leaderUserId,
        });
      });
    },

    async dispute(userId: string, orderId: string) {
      const order = await requireOrder(orderId);
      const isMember = await identity.isCompanyMember(userId, order.companyId);
      const awardedLeader = await getAwardedLeaderUserId(orderId);
      if (!isMember && awardedLeader !== userId) {
        throw new ForbiddenError('NOT_PARTICIPANT', 'Nie jesteś stroną tego zlecenia');
      }
      await prisma.$transaction(async (tx) => {
        await transition(tx, orderId, ['IN_PROGRESS', 'DELIVERED'], { status: 'DISPUTED' });
        await emitEvent(tx, 'marketplace.order_disputed', { orderId, raisedBy: userId });
      });
    },

    async myOffers(userId: string) {
      const offers = await prisma.offer.findMany({
        where: { leaderProfile: { userId } },
        include: {
          // Nazwa Firmy i dni: panel V17 (P3) pokazuje „kto · status · kwota, dni” — pola już były w bazie.
          order: {
            select: { id: true, title: true, status: true, company: { select: { name: true } } },
          },
          _count: { select: { messages: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
      return offers.map((o) => ({
        id: o.id,
        status: o.status,
        proposedBudget: o.proposedBudget,
        proposedDays: o.proposedDays,
        createdAt: o.createdAt,
        messagesCount: o._count.messages,
        order: o.order,
      }));
    },

    // --- Wątek przy ofercie (PL1) -------------------------------------------
    //
    // Lustro Inquiry/InquiryMessage z modułu listings. Uczestnicy: członkowie
    // Firmy zlecenia i oferent. Wątek jest ŻYWY, dopóki oferta nie została
    // wycofana/odrzucona, a zlecenie anulowane — po tym zostaje do odczytu.
    // To NIE jest komunikator (ADR-010): nie ma wątku bez oferty.

    async getOfferThread(userId: string, offerId: string) {
      const offer = await prisma.offer.findUnique({
        where: { id: offerId },
        include: {
          order: { include: { industry: true } },
          leaderProfile: { select: { id: true, userId: true } },
          messages: { orderBy: { createdAt: 'asc' } },
        },
      });
      if (!offer) throw new NotFoundError('Oferta nie istnieje');
      const isLeader = offer.leaderProfile.userId === userId;
      const isCompany = await identity.isCompanyMember(userId, offer.order.companyId);
      if (!isLeader && !isCompany) throw new ForbiddenError();

      const [users, companies] = await Promise.all([
        identity.getPublicUsers([
          ...new Set([offer.leaderProfile.userId, ...offer.messages.map((m) => m.authorId)]),
        ]),
        identity.getPublicCompanies([offer.order.companyId]),
      ]);
      return {
        offer: {
          id: offer.id,
          status: offer.status,
          message: offer.message,
          proposedBudget: offer.proposedBudget,
          proposedDays: offer.proposedDays,
          createdAt: offer.createdAt,
        },
        order: {
          id: offer.order.id,
          title: offer.order.title,
          status: offer.order.status,
          budgetMin: offer.order.budgetMin,
          budgetMax: offer.order.budgetMax,
          industryName: offer.order.industry.name,
          companyId: offer.order.companyId,
          companyName: companies.get(offer.order.companyId)?.name ?? 'Firma',
        },
        leader: {
          profileId: offer.leaderProfile.id,
          displayName: users.get(offer.leaderProfile.userId)?.displayName ?? 'Lider',
          handle: users.get(offer.leaderProfile.userId)?.handle ?? null,
        },
        // Wyłącznie dla trasy (dokłada szczebel) — nie wychodzi w odpowiedzi.
        leaderUserId: offer.leaderProfile.userId,
        viewer: { isLeader, isCompany },
        canReply: offerThreadOpen(offer.status, offer.order.status),
        messages: offer.messages.map((m) => ({
          id: m.id,
          body: m.body,
          createdAt: m.createdAt,
          authorName: users.get(m.authorId)?.displayName ?? 'Użytkownik',
          isOwn: m.authorId === userId,
          // Strona rozmowy: widok V17 podpisuje wiadomości firmy jej nazwą, a po imieniu nie da się tego rozstrzygnąć.
          fromLeader: m.authorId === offer.leaderProfile.userId,
        })),
      };
    },

    async addOfferMessage(userId: string, offerId: string, input: OfferMessageInput) {
      const offer = await prisma.offer.findUnique({
        where: { id: offerId },
        include: { order: true, leaderProfile: { select: { userId: true } } },
      });
      if (!offer) throw new NotFoundError('Oferta nie istnieje');
      const isLeader = offer.leaderProfile.userId === userId;
      const isCompany = await identity.isCompanyMember(userId, offer.order.companyId);
      if (!isLeader && !isCompany) throw new ForbiddenError();
      if (!offerThreadOpen(offer.status, offer.order.status)) {
        throw new InvalidTransitionError('Ta rozmowa jest zamknięta');
      }
      await prisma.$transaction(async (tx) => {
        await tx.offerMessage.create({ data: { offerId, authorId: userId, body: input.body } });
        // GRANICA ANTY-MLM: to zdarzenie konsumuje WYŁĄCZNIE notifications
        // (ladder/subscriptions.test.ts pilnuje, że `message` nie wchodzi
        // do Drabinki). Rozmowa o ofercie nie jest pracą.
        await emitEvent(tx, 'marketplace.offer_message', {
          offerId,
          orderId: offer.orderId,
          orderTitle: offer.order.title,
          authorUserId: userId,
          authorIsLeader: isLeader,
          leaderUserId: offer.leaderProfile.userId,
          companyId: offer.order.companyId,
        });
      });
      return { ok: true };
    },

    // Publiczne API pod antyfraud (ADR-004): czy Lider ma firmę, która
    // zlecała pracę członkom firmy-kontrahenta (wzajemne podbijanie).
    async hasReciprocalRelationship(leaderUserId: string, companyId: string): Promise<boolean> {
      const count = await prisma.order.count({
        where: {
          company: { members: { some: { userId: leaderUserId } } },
          status: { in: ['AWARDED', 'IN_PROGRESS', 'DELIVERED', 'CONFIRMED'] },
          awardedOffer: {
            leaderProfile: { user: { companyMemberships: { some: { companyId } } } },
          },
        },
      });
      return count > 0;
    },

    async myCompanyOrders(userId: string) {
      // Odczyt członkostw przez publiczne API identity byłby tu N+1;
      // filtrowanie po relacji members jest odczytem przez własną relację
      // zlecenia (company należy do zlecenia) — akceptowalny kompromis
      // udokumentowany w ADR-002 (odczyty przez relacje własnych encji).
      const orders = await prisma.order.findMany({
        where: { company: { members: { some: { userId } } } },
        include: { industry: true, _count: { select: { offers: true } } },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
      const companies = await identity.getPublicCompanies(orders.map((o) => o.companyId));
      return orders.map((o) => ({
        id: o.id,
        title: o.title,
        status: o.status,
        industry: o.industry.name,
        offersCount: o._count.offers,
        companyName: companies.get(o.companyId)?.name ?? 'Firma',
        createdAt: o.createdAt,
      }));
    },

    /** Publiczna historia zleceń Firmy — do jej profilu. Bez szkiców. */
    async listPublicByCompany(companyId: string, limit = 10) {
      const rows = await prisma.order.findMany({
        where: { companyId, publishedAt: { not: null } },
        orderBy: [{ publishedAt: 'desc' }],
        take: limit,
        select: {
          id: true,
          title: true,
          status: true,
          publishedAt: true,
          industry: { select: { name: true } },
        },
      });
      return rows.map((o) => ({
        id: o.id,
        title: o.title,
        status: o.status,
        publishedAt: o.publishedAt,
        industry: o.industry.name,
      }));
    },

    // Analityka (S12) — moduł liczy własną tabelę i oddaje samą liczbę (ADR-002).
    // Po `publishedAt`: zlecenie w szkicu nie jest jeszcze popytem na rynku.
    async countOrdersPublishedBetween(from: Date, to: Date): Promise<number> {
      return prisma.order.count({ where: { publishedAt: { gte: from, lt: to } } });
    },

    // Lejek (PL0): oferta to „pierwsza akcja" Lidera po stronie marketplace —
    // sama LICZBA w oknie, bez danych osoby.
    async countOffersBetween(from: Date, to: Date): Promise<number> {
      return prisma.offer.count({ where: { createdAt: { gte: from, lt: to } } });
    },
  };
}

export type OrdersService = ReturnType<typeof createOrdersService>;
