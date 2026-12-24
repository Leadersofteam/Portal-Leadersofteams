import {
  createLeaderProfileInputSchema,
  createOfferInputSchema,
  createOrderInputSchema,
  inviteLeaderInputSchema,
  leaderFiltersSchema,
  offerMessageInputSchema,
  orderFiltersSchema,
  portfolioItemInputSchema,
  reviewInputSchema,
  updateLeaderProfileInputSchema,
  updateOrderInputSchema,
} from '@lot/contracts';
import type { FastifyInstance } from 'fastify';

import type { AuthHelpers } from '../../shared/auth';
import { NotFoundError } from '../../shared/errors';
import { parseBody } from '../../shared/validation';
import type { IdentityService } from '../identity/index';
import type { LadderService } from '../ladder/index';
import type { OrdersService } from './orders.service';
import type { ProfilesService } from './profiles.service';
import type { ReviewsService } from './reviews.service';

export interface MarketplaceRoutesDeps {
  profiles: ProfilesService;
  orders: OrdersService;
  reviews: ReviewsService;
  ladder: Pick<LadderService, 'getLevel' | 'getLevels' | 'getAchievements' | 'getReviewPoints'>;
  // Dane firmy do publicznego profilu — przez publiczne API identity (ADR-002),
  // marketplace nie czyta tabeli `companies`.
  identity: Pick<
    IdentityService,
    'getCompanyMeta' | 'getPublicUsers' | 'getUserCreatedAt' | 'isCompanyPublic'
  >;
  auth: AuthHelpers;
}

export function marketplaceRoutes({
  identity,
  profiles,
  orders,
  reviews,
  ladder,
  auth,
}: MarketplaceRoutesDeps) {
  return async function plugin(app: FastifyInstance) {
    // --- słownik branż -----------------------------------------------------
    app.get('/industries', async (_request, reply) => {
      return reply.send({ industries: await profiles.listIndustries() });
    });

    /**
     * Publiczny profil Firmy (/firmy/:id).
     *
     * Powstał, bo Lider składający ofertę widział DO TEJ PORY wyłącznie nazwę
     * firmy — czyli decydował w ciemno, komu poświęci czas na przygotowanie
     * oferty. Tu dostaje staż, historię zleceń i oceny z OBU stron.
     */
    app.get<{ Params: { id: string } }>('/companies/:id', async (request, reply) => {
      const company = await identity.getCompanyMeta(request.params.id);
      if (!company || !(await identity.isCompanyPublic(company.id)))
        throw new NotFoundError('Firma nie istnieje');
      const [stats, recentReviews, recentOrders] = await Promise.all([
        reviews.getCompanyPublicStats(company.id),
        reviews.getCompanyReviews(company.id),
        orders.listPublicByCompany(company.id),
      ]);
      const authors = await identity.getPublicUsers(recentReviews.map((r) => r.authorUserId));
      return reply.send({
        company: {
          id: company.id,
          name: company.name,
          createdAt: company.createdAt,
          nipVerifiedAt: company.nipVerifiedAt ?? null,
          description: company.description ?? null,
        },
        stats,
        reviews: recentReviews.map((r) => ({
          id: r.id,
          rating: r.rating,
          comment: r.comment,
          publishedAt: r.publishedAt,
          orderTitle: r.order?.title ?? null,
          orderId: r.order?.id ?? null,
          author: {
            displayName: authors.get(r.authorUserId)?.displayName ?? 'Lider',
            handle: authors.get(r.authorUserId)?.handle ?? null,
          },
        })),
        orders: recentOrders,
      });
    });

    // --- profile Liderów ---------------------------------------------------
    // Publiczny katalog Liderów (/liderzy): profile + DOŁĄCZONY poziom Drabinki
    // i oceny (batch, bez logiki punktowej w marketplace).
    app.get('/leaders', async (request, reply) => {
      const filters = parseBody(leaderFiltersSchema, request.query);
      const { leaders, nextCursor } = await profiles.listPublicLeaders(filters);
      const userIds = leaders.map((l) => l.userId);
      const [levels, stats] = await Promise.all([
        ladder.getLevels(userIds),
        reviews.getLeaderReviewStatsMany(userIds),
      ]);
      return reply.send({
        leaders: leaders.map((l) => ({
          id: l.id,
          displayName: l.displayName,
          avatarFileId: l.avatarFileId,
          headline: l.headline,
          industry: l.industry,
          level: levels.get(l.userId) ?? 0,
          averageRating: stats.get(l.userId)?.averageRating ?? null,
          reviewCount: stats.get(l.userId)?.reviewCount ?? 0,
          completedOrders: stats.get(l.userId)?.completedOrders ?? 0,
        })),
        nextCursor,
      });
    });

    // Opinie o Liderze (D8): lista + rozkład ocen na profilu publicznym.
    // V17 „Światło”: publiczny strumień realizacji (opublikowane oceny Firma→Lider).
    app.get('/realizations', async (request, reply) => {
      const q = (request.query ?? {}) as { limit?: string; cursor?: string };
      const limit = Math.min(Math.max(Number.parseInt(q.limit ?? '10', 10) || 10, 1), 50);
      const page = await reviews.listRealizations(limit, q.cursor);
      // Poziom Lidera dokładamy tu (jak w /leaders): moduł reviews nie zna ladder.
      const [levels, points] = await Promise.all([
        ladder.getLevels(page.realizations.map((r) => r.leader.userId)),
        // Punkty po wagach (decyzja 25.11): tylko przyznane i dojrzewające, bez cofniętych.
        ladder.getReviewPoints(page.realizations.map((r) => r.id)),
      ]);
      return reply.send({
        ...page,
        realizations: page.realizations.map((r) => ({
          ...r,
          leader: { ...r.leader, level: levels.get(r.leader.userId) ?? 0 },
          points: points.get(r.id)?.points ?? null,
          weight: points.get(r.id)?.weight ?? null,
          maturesAt: points.get(r.id)?.maturesAt ?? null,
        })),
      });
    });

    app.get('/leaders/:id/reviews', async (request, reply) => {
      const { id } = request.params as { id: string };
      const profile = (await profiles.getPublicProfile(id)) as { userId: string };
      const list = await reviews.listLeaderReviews(profile.userId);
      // Punkty po wagach przy każdej ocenie (decyzja 25.11: publiczne); null = brak zdarzenia / cofnięte.
      const pts = await ladder.getReviewPoints(list.reviews.map((r) => r.id));
      return reply.send({
        ...list,
        reviews: list.reviews.map((r) => ({
          ...r,
          points: pts.get(r.id)?.points ?? null,
          weight: pts.get(r.id)?.weight ?? null,
          maturesAt: pts.get(r.id)?.maturesAt ?? null,
        })),
      });
    });

    app.get('/leaders/:id', async (request, reply) => {
      const { id } = request.params as { id: string };
      const profile = (await profiles.getPublicProfile(id)) as { userId: string };
      // Droga Lidera (PL3): daty awansów + data dołączenia składają się na
      // publiczną oś na profilu. Równolegle z poziomem i ocenami — jedno
      // żądanie, zero dodatkowego TTFB dla odwiedzającego.
      const [level, stats, achievements, joinedAt] = await Promise.all([
        ladder.getLevel(profile.userId),
        reviews.getLeaderReviewStats(profile.userId),
        ladder.getAchievements(profile.userId),
        identity.getUserCreatedAt(profile.userId),
      ]);
      return reply.send({
        profile: { ...profile, level, ...stats },
        journey: { joinedAt, achievements },
      });
    });

    app.get('/me/leader-profile', async (request, reply) => {
      const user = await auth.requireUser(request);
      return reply.send({ profile: await profiles.getMyProfile(user.id) });
    });

    app.post('/me/leader-profile', async (request, reply) => {
      const user = await auth.requireUser(request);
      const input = parseBody(createLeaderProfileInputSchema, request.body);
      return reply.code(201).send(await profiles.createProfile(user.id, input));
    });

    app.patch('/me/leader-profile', async (request, reply) => {
      const user = await auth.requireUser(request);
      const input = parseBody(updateLeaderProfileInputSchema, request.body);
      return reply.send(await profiles.updateProfile(user.id, input));
    });

    app.post('/me/leader-profile/portfolio', async (request, reply) => {
      const user = await auth.requireUser(request);
      const input = parseBody(portfolioItemInputSchema, request.body);
      return reply.code(201).send(await profiles.addPortfolioItem(user.id, input));
    });

    app.delete('/me/leader-profile/portfolio/:itemId', async (request, reply) => {
      const user = await auth.requireUser(request);
      const { itemId } = request.params as { itemId: string };
      await profiles.removePortfolioItem(user.id, itemId);
      return reply.send({ ok: true });
    });

    // --- zlecenia: listing i szczegóły (publiczne) --------------------------
    app.get('/orders', async (request, reply) => {
      const filters = parseBody(orderFiltersSchema, request.query ?? {});
      return reply.send(await orders.listPublished(filters));
    });

    app.get('/orders/:id', async (request, reply) => {
      const { id } = request.params as { id: string };
      const viewer = await auth.currentUser(request);
      return reply.send(await orders.getOrder(id, viewer?.id ?? null));
    });

    // --- zlecenia: strona Firmy ---------------------------------------------
    app.post('/orders', async (request, reply) => {
      const user = await auth.requireUser(request);
      const input = parseBody(createOrderInputSchema, request.body);
      return reply.code(201).send(await orders.createDraft(user.id, input));
    });

    app.patch('/orders/:id', async (request, reply) => {
      const user = await auth.requireUser(request);
      const { id } = request.params as { id: string };
      const input = parseBody(updateOrderInputSchema, request.body);
      return reply.send(await orders.updateDraft(user.id, id, input));
    });

    app.post('/orders/:id/publish', async (request, reply) => {
      const user = await auth.requireUser(request);
      const { id } = request.params as { id: string };
      return reply.send(await orders.publish(user.id, id));
    });

    // --- zaproszenia Liderów (24.12) — strona Firmy ------------------------------
    app.get('/orders/:id/invitations', async (request, reply) => {
      const user = await auth.requireUser(request);
      const { id } = request.params as { id: string };
      const invitations = await orders.listOrderInvitations(user.id, id);
      const levels = await ladder.getLevels(invitations.map((i) => i.leader.userId));
      return reply.send({
        invitations: invitations.map(({ leader: { userId, ...leader }, ...i }) => ({
          ...i,
          leader: { ...leader, level: levels.get(userId) ?? 0 },
        })),
      });
    });

    app.get('/orders/:id/matching-leaders', async (request, reply) => {
      const user = await auth.requireUser(request);
      const { id } = request.params as { id: string };
      const { total, leaders } = await orders.listMatchingLeaders(user.id, id);
      const stats = await reviews.getLeaderReviewStatsMany(leaders.map((l) => l.userId));
      return reply.send({
        total,
        leaders: leaders.map(({ userId, ...l }) => ({
          ...l,
          averageRating: stats.get(userId)?.averageRating ?? null,
          reviewCount: stats.get(userId)?.reviewCount ?? 0,
          completedOrders: stats.get(userId)?.completedOrders ?? 0,
        })),
      });
    });

    app.post('/orders/:id/invitations', async (request, reply) => {
      const user = await auth.requireUser(request);
      const { id } = request.params as { id: string };
      const { leaderProfileId } = parseBody(inviteLeaderInputSchema, request.body);
      return reply.code(201).send(await orders.inviteLeader(user.id, id, leaderProfileId));
    });

    // --- zaproszenia — strona Lidera. `/me/order-invitations`, bo `/me/invitations` to „Zaproś Lidera” do Portalu.
    app.get('/me/order-invitations', async (request, reply) => {
      const user = await auth.requireUser(request);
      return reply.send({ invitations: await orders.listMyInvitations(user.id) });
    });

    app.post('/order-invitations/:id/decline', async (request, reply) => {
      const user = await auth.requireUser(request);
      const { id } = request.params as { id: string };
      return reply.send(await orders.declineInvitation(user.id, id));
    });

    app.post('/orders/:id/cancel', async (request, reply) => {
      const user = await auth.requireUser(request);
      const { id } = request.params as { id: string };
      return reply.send(await orders.cancel(user.id, id));
    });

    app.get('/orders/:id/offers', async (request, reply) => {
      const user = await auth.requireUser(request);
      const { id } = request.params as { id: string };
      return reply.send({ offers: await orders.listOffersForOrder(user.id, id) });
    });

    app.post('/offers/:id/accept', async (request, reply) => {
      const user = await auth.requireUser(request);
      const { id } = request.params as { id: string };
      return reply.send(await orders.acceptOffer(user.id, id));
    });

    app.post('/orders/:id/confirm', async (request, reply) => {
      const user = await auth.requireUser(request);
      const { id } = request.params as { id: string };
      await orders.confirm(user.id, id);
      return reply.send({ ok: true });
    });

    // --- zlecenia: strona Lidera ---------------------------------------------
    app.post('/orders/:id/offers', async (request, reply) => {
      const user = await auth.requireUser(request);
      const { id } = request.params as { id: string };
      const input = parseBody(createOfferInputSchema, request.body);
      return reply.code(201).send(await orders.submitOffer(user.id, id, input));
    });

    app.post('/offers/:id/withdraw', async (request, reply) => {
      const user = await auth.requireUser(request);
      const { id } = request.params as { id: string };
      await orders.withdrawOffer(user.id, id);
      return reply.send({ ok: true });
    });

    // --- wątek przy ofercie (PL1): obie strony ---------------------------------
    app.get('/offers/:id/messages', async (request, reply) => {
      const user = await auth.requireUser(request);
      const { id } = request.params as { id: string };
      const { leaderUserId, ...thread } = await orders.getOfferThread(user.id, id);
      // Szczebel oferenta dokładany tutaj (jak w katalogu): marketplace nie liczy punktów.
      const level = await ladder.getLevel(leaderUserId);
      return reply.send({ thread: { ...thread, leader: { ...thread.leader, level } } });
    });

    app.post('/offers/:id/messages', async (request, reply) => {
      const user = await auth.requireUser(request);
      const { id } = request.params as { id: string };
      const input = parseBody(offerMessageInputSchema, request.body);
      return reply.code(201).send(await orders.addOfferMessage(user.id, id, input));
    });

    app.post('/orders/:id/start', async (request, reply) => {
      const user = await auth.requireUser(request);
      const { id } = request.params as { id: string };
      await orders.start(user.id, id);
      return reply.send({ ok: true });
    });

    app.post('/orders/:id/deliver', async (request, reply) => {
      const user = await auth.requireUser(request);
      const { id } = request.params as { id: string };
      await orders.deliver(user.id, id);
      return reply.send({ ok: true });
    });

    // --- oceny (po CONFIRMED, publikacja symultaniczna) ------------------------
    app.post('/orders/:id/reviews', async (request, reply) => {
      const user = await auth.requireUser(request);
      const { id } = request.params as { id: string };
      const input = parseBody(reviewInputSchema, request.body);
      return reply.code(201).send(await reviews.submitReview(user.id, id, input));
    });

    app.get('/orders/:id/reviews', async (request, reply) => {
      const { id } = request.params as { id: string };
      const viewer = await auth.currentUser(request);
      // Oceny widzi ten, kto widzi zlecenie — getOrder rzuca 404 dla niepublicznych.
      await orders.getOrder(id, viewer?.id ?? null);
      return reply.send(await reviews.listReviews(id, viewer?.id ?? null));
    });

    // --- obie strony -----------------------------------------------------------
    app.post('/orders/:id/dispute', async (request, reply) => {
      const user = await auth.requireUser(request);
      const { id } = request.params as { id: string };
      await orders.dispute(user.id, id);
      return reply.send({ ok: true });
    });

    app.get('/me/offers', async (request, reply) => {
      const user = await auth.requireUser(request);
      return reply.send({ offers: await orders.myOffers(user.id) });
    });

    app.get('/me/orders', async (request, reply) => {
      const user = await auth.requireUser(request);
      return reply.send({ orders: await orders.myCompanyOrders(user.id) });
    });
  };
}
