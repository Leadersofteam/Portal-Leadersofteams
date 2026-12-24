// „Zlecenie trafia do Lidera” (24.12.2026): kto ma się dowiedzieć o zleceniu i kogo Firma zaprosiła imiennie.
//
// Powód istnienia: do 24.12 `marketplace.order_published` nie miało ŻADNEGO odbiorcy, a „Zaproponuj zlecenie” z profilu
// Lidera nigdy do niego nie docierało — Firma czekała na oferty od ludzi, którzy o zleceniu nie wiedzieli.
//
// GRANICE:
// - ADR-004: zaproszenie i bycie zaproszonym = 0 punktów. Zdarzenia konsumuje wyłącznie `notifications`.
// - ADR-010: zaproszenie nie jest wiadomością prywatną — nie ma treści. Odpowiedzią jest oferta albo „Nie tym razem”.
// - brief 3.2: zaproszenie NIE omija wymaganego poziomu. Lider poniżej progu dostałby link, z którym nic nie może zrobić.
import { MAX_ORDER_INVITATIONS } from '@lot/contracts';
import type { Prisma } from '@prisma/client';

import type { PrismaClient } from '../../shared/db';
import {
  ConflictError,
  DomainError,
  ForbiddenError,
  InvalidTransitionError,
  NotFoundError,
} from '../../shared/errors';
import { emitEvent } from '../../shared/outbox';
import {
  ACCOUNT_LIMITS,
  enforceAccountQuota,
  enforceFreshAccountQuota,
  FRESH_ACCOUNT_LIMITS,
} from '../../shared/quota';
import type { Redis } from '../../shared/redis';
import type { IdentityService } from '../identity/index';
import type { LadderService } from '../ladder/index';

// Bezpiecznik: ile profili branży czytamy na jedno zlecenie. Przy setkach Liderów w branży trzeba będzie porcjować.
const MAX_AUDIENCE = 500;
const MAX_MATCHING = 12;
// Odmowa zwalnia miejsce, ale nie bez końca — inaczej jedno zlecenie mogłoby obejść całą branżę po kolei.
const MAX_INVITATIONS_TOTAL = 15;

export interface OrderInvitationsDeps {
  prisma: PrismaClient;
  identity: Pick<
    IdentityService,
    | 'isCompanyMember'
    | 'getPublicCompanies'
    | 'getPublicUsers'
    | 'getUserCreatedAt'
    | 'getCompanyMemberUserIds'
  >;
  ladder: Pick<LadderService, 'getLevels'>;
  redis?: Redis;
}

export interface OrderAudience {
  orderTitle: string;
  industryName: string;
  /** Liderzy z tej branży, którzy mogą złożyć ofertę i nie wyłączyli powiadomień (bez zaproszonych imiennie). */
  userIds: string[];
}

export function createOrderInvitations({ prisma, identity, ladder, redis }: OrderInvitationsDeps) {
  async function requireOwnOrder(userId: string, orderId: string) {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundError('Zlecenie nie istnieje');
    if (!(await identity.isCompanyMember(userId, order.companyId))) {
      throw new ForbiddenError('NOT_COMPANY_MEMBER', 'Nie należysz do tej firmy');
    }
    return order;
  }

  /** Czy tych Liderów da się zaprosić: profil widoczny, spoza firmy, poziom ≥ próg zlecenia. */
  async function assertInvitable(companyId: string, minLevel: number, leaderProfileIds: string[]) {
    const ids = [...new Set(leaderProfileIds)];
    if (ids.length === 0) return ids;
    const profiles = await prisma.leaderProfile.findMany({
      where: { id: { in: ids }, isVisible: true },
      select: { id: true, userId: true },
    });
    if (profiles.length !== ids.length) {
      throw new DomainError('LEADER_NOT_AVAILABLE', 'Ten profil Lidera jest niedostępny', 400);
    }
    const members = new Set(await identity.getCompanyMemberUserIds(companyId));
    if (profiles.some((p) => members.has(p.userId))) {
      throw new ForbiddenError('OWN_COMPANY', 'Nie możesz zaprosić osoby z własnej firmy');
    }
    await assertLevels(
      profiles.map((p) => p.userId),
      minLevel,
    );
    return ids;
  }

  async function assertLevels(userIds: string[], minLevel: number) {
    if (minLevel === 0 || userIds.length === 0) return;
    const levels = await ladder.getLevels(userIds);
    if (userIds.some((u) => (levels.get(u) ?? 0) < minLevel)) {
      throw new DomainError(
        'LEADER_BELOW_LEVEL',
        `Zaproszony Lider nie ma jeszcze poziomu ${minLevel}, którego wymaga to zlecenie. Obniż próg albo zaproś kogoś innego.`,
        400,
      );
    }
  }

  async function assertRoom(db: Prisma.TransactionClient, orderId: string) {
    const [pending, total] = await Promise.all([
      db.orderInvitation.count({ where: { orderId, status: 'PENDING' } }),
      db.orderInvitation.count({ where: { orderId } }),
    ]);
    if (pending >= MAX_ORDER_INVITATIONS || total >= MAX_INVITATIONS_TOTAL) {
      throw new DomainError(
        'INVITATION_LIMIT',
        `Na odpowiedź może czekać najwyżej ${MAX_ORDER_INVITATIONS} zaproszeń do jednego zlecenia`,
        400,
      );
    }
  }

  /** Każde zaproszenie liczy się osobno, także te zapisane razem ze szkicem — inaczej 10 zleceń po 5 osób omijałoby limit. */
  async function countInvites(userId: string, ile: number) {
    for (let i = 0; i < ile; i += 1) {
      await enforceFreshAccountQuota(
        redis,
        identity.getUserCreatedAt,
        userId,
        FRESH_ACCOUNT_LIMITS.order_invite,
      );
      await enforceAccountQuota(redis, userId, ACCOUNT_LIMITS.order_invite);
    }
  }

  async function emitInvited(
    tx: Prisma.TransactionClient,
    order: { id: string; title: string; companyId: string },
    invitations: Array<{ id: string; leaderProfile: { userId: string } }>,
  ) {
    for (const i of invitations) {
      await emitEvent(tx, 'marketplace.leader_invited', {
        invitationId: i.id,
        orderId: order.id,
        orderTitle: order.title,
        companyId: order.companyId,
        leaderUserId: i.leaderProfile.userId,
      });
    }
  }

  return {
    /** Dla orders.service: walidacja przed utworzeniem szkicu z zaproszeniami. */
    assertInvitable,
    countInvites,

    /** Podniesienie progu w szkicu nie może po cichu wykluczyć kogoś już zaproszonego. */
    async assertThresholdFits(orderId: string, minLevel: number) {
      const pending = await prisma.orderInvitation.findMany({
        where: { orderId, status: 'PENDING' },
        select: { leaderProfile: { select: { userId: true } } },
      });
      await assertLevels(
        pending.map((p) => p.leaderProfile.userId),
        minLevel,
      );
    },

    /** Przy publikacji: zaproszenia zapisane przy szkicu dopiero teraz wychodzą do Liderów. */
    async emitForPublished(
      tx: Prisma.TransactionClient,
      order: { id: string; title: string; companyId: string },
    ) {
      const pending = await tx.orderInvitation.findMany({
        where: { orderId: order.id, status: 'PENDING' },
        select: { id: true, leaderProfile: { select: { userId: true } } },
      });
      await emitInvited(tx, order, pending);
    },

    api: {
      async inviteLeader(userId: string, orderId: string, leaderProfileId: string) {
        const order = await requireOwnOrder(userId, orderId);
        if (order.status !== 'DRAFT' && order.status !== 'PUBLISHED') {
          throw new InvalidTransitionError(
            'Zapraszać można tylko do zlecenia, które czeka na oferty',
          );
        }
        await assertInvitable(order.companyId, order.minLevel, [leaderProfileId]);
        const offer = await prisma.offer.findUnique({
          where: { orderId_leaderProfileId: { orderId, leaderProfileId } },
          select: { id: true },
        });
        if (offer) throw new ConflictError('OFFER_EXISTS', 'Ten Lider złożył już ofertę');
        await assertRoom(prisma, orderId);
        await countInvites(userId, 1);
        try {
          return await prisma.$transaction(async (tx) => {
            // Blokada wiersza zlecenia, potem liczenie: inaczej kilka kliknięć naraz przeszłoby limit razem.
            await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`;
            await assertRoom(tx, orderId);
            const invitation = await tx.orderInvitation.create({
              data: { orderId, leaderProfileId, invitedByUserId: userId },
              select: { id: true, leaderProfile: { select: { userId: true } } },
            });
            if (order.status === 'PUBLISHED') await emitInvited(tx, order, [invitation]);
            return { id: invitation.id };
          });
        } catch (err: unknown) {
          if (typeof err === 'object' && err !== null && 'code' in err && err.code === 'P2002') {
            throw new ConflictError(
              'ALREADY_INVITED',
              'Ten Lider ma już zaproszenie do tego zlecenia',
            );
          }
          throw err;
        }
      },

      async declineInvitation(userId: string, invitationId: string) {
        const invitation = await prisma.orderInvitation.findFirst({
          where: { id: invitationId, leaderProfile: { userId } },
          include: { order: { select: { id: true, title: true, companyId: true } } },
        });
        if (!invitation) throw new NotFoundError('Zaproszenie nie istnieje');
        await prisma.$transaction(async (tx) => {
          const result = await tx.orderInvitation.updateMany({
            where: { id: invitationId, status: 'PENDING' },
            data: { status: 'DECLINED', respondedAt: new Date() },
          });
          if (result.count === 0)
            throw new InvalidTransitionError('Na to zaproszenie już odpowiedziano');
          await emitEvent(tx, 'marketplace.invitation_declined', {
            invitationId,
            orderId: invitation.order.id,
            orderTitle: invitation.order.title,
            companyId: invitation.order.companyId,
          });
        });
        return { id: invitationId, status: 'DECLINED' as const };
      },

      /** Zaproszenia czekające na mój ruch: zlecenie nadal otwarte i nie złożyłem jeszcze oferty. */
      async listMyInvitations(userId: string) {
        const rows = await prisma.orderInvitation.findMany({
          where: {
            status: 'PENDING',
            leaderProfile: { userId },
            order: { status: 'PUBLISHED', offers: { none: { leaderProfile: { userId } } } },
          },
          include: { order: { include: { industry: true } } },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: 50,
        });
        const companies = await identity.getPublicCompanies(rows.map((r) => r.order.companyId));
        return rows.map((r) => ({
          id: r.id,
          createdAt: r.createdAt,
          order: {
            id: r.order.id,
            title: r.order.title,
            industry: r.order.industry.name,
            budgetMin: r.order.budgetMin,
            budgetMax: r.order.budgetMax,
            workMode: r.order.workMode,
            city: r.order.city,
            deadlineAt: r.order.deadlineAt,
            companyName: companies.get(r.order.companyId)?.name ?? 'Firma',
          },
        }));
      },

      /** Dla Firmy: kogo zaprosiła i co odpowiedział. */
      async listOrderInvitations(userId: string, orderId: string) {
        await requireOwnOrder(userId, orderId);
        const rows = await prisma.orderInvitation.findMany({
          where: { orderId },
          include: { leaderProfile: { select: { id: true, userId: true, headline: true } } },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        });
        const [users, offers] = await Promise.all([
          identity.getPublicUsers(rows.map((r) => r.leaderProfile.userId)),
          prisma.offer.findMany({
            where: { orderId, status: { not: 'WITHDRAWN' } },
            select: { id: true, leaderProfileId: true },
          }),
        ]);
        const offerOf = new Map(offers.map((o) => [o.leaderProfileId, o.id]));
        return rows.map((r) => ({
          id: r.id,
          state: offerOf.has(r.leaderProfile.id)
            ? ('OFFER' as const)
            : r.status === 'DECLINED'
              ? ('DECLINED' as const)
              : ('PENDING' as const),
          offerId: offerOf.get(r.leaderProfile.id) ?? null,
          createdAt: r.createdAt,
          leader: {
            profileId: r.leaderProfile.id,
            userId: r.leaderProfile.userId,
            displayName: users.get(r.leaderProfile.userId)?.displayName ?? 'Lider',
            handle: users.get(r.leaderProfile.userId)?.handle ?? null,
            avatarFileId: users.get(r.leaderProfile.userId)?.avatarFileId ?? null,
            headline: r.leaderProfile.headline,
          },
        }));
      },

      /**
       * Kogo Firma może zaprosić: branża zlecenia, wymagany poziom, spoza firmy, jeszcze bez zaproszenia i bez oferty.
       * Kolejność jak w katalogu Liderów (najnowsze profile) — żadnego ukrytego rankingu.
       */
      async listMatchingLeaders(userId: string, orderId: string) {
        const order = await requireOwnOrder(userId, orderId);
        const members = await identity.getCompanyMemberUserIds(order.companyId);
        const rows = await prisma.leaderProfile.findMany({
          where: {
            industryId: order.industryId,
            isVisible: true,
            userId: { notIn: members },
            orderInvitations: { none: { orderId } },
            offers: { none: { orderId } },
          },
          select: { id: true, userId: true, headline: true },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: MAX_AUDIENCE,
        });
        const levels = await ladder.getLevels(rows.map((r) => r.userId));
        const pasuja = rows.filter((r) => (levels.get(r.userId) ?? 0) >= order.minLevel);
        const page = pasuja.slice(0, MAX_MATCHING);
        const users = await identity.getPublicUsers(page.map((r) => r.userId));
        return {
          total: pasuja.length,
          leaders: page.map((r) => ({
            profileId: r.id,
            userId: r.userId,
            displayName: users.get(r.userId)?.displayName ?? 'Lider',
            handle: users.get(r.userId)?.handle ?? null,
            avatarFileId: users.get(r.userId)?.avatarFileId ?? null,
            headline: r.headline,
            level: levels.get(r.userId) ?? 0,
          })),
        };
      },

      /**
       * Odbiorcy powiadomienia o nowym zleceniu (konsument: notifications). Liczone w chwili obsługi zdarzenia:
       * zlecenie zdjęte z listy, zanim worker zdążył, nie budzi już nikogo.
       * Ukryty profil = przerwa w szukaniu zleceń, więc też cisza (konta usunięte mają profil ukryty z definicji).
       */
      async getOrderAudience(orderId: string): Promise<OrderAudience | null> {
        const order = await prisma.order.findUnique({
          where: { id: orderId },
          include: { industry: true, invitations: { select: { leaderProfileId: true } } },
        });
        if (!order || order.status !== 'PUBLISHED') return null;
        const members = await identity.getCompanyMemberUserIds(order.companyId);
        const rows = await prisma.leaderProfile.findMany({
          where: {
            industryId: order.industryId,
            isVisible: true,
            orderAlertsOptOutAt: null,
            userId: { notIn: members },
            // Zaproszony imiennie dostaje zaproszenie — drugie powiadomienie o tym samym zleceniu to szum.
            id: { notIn: order.invitations.map((i) => i.leaderProfileId) },
          },
          select: { userId: true },
          orderBy: { createdAt: 'desc' },
          take: MAX_AUDIENCE,
        });
        const userIds = rows.map((r) => r.userId);
        const levels = order.minLevel > 0 ? await ladder.getLevels(userIds) : null;
        return {
          orderTitle: order.title,
          industryName: order.industry.name,
          userIds: levels ? userIds.filter((u) => (levels.get(u) ?? 0) >= order.minLevel) : userIds,
        };
      },
    },
  };
}
