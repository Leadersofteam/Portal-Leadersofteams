import { guideDecisionSchema, guideFiltersSchema, guideInputSchema } from '@lot/contracts';
import type { FastifyInstance } from 'fastify';

import type { AuthHelpers } from '../../shared/auth';
import { parseBody } from '../../shared/validation';
import type { IdentityService } from '../identity/index';
import type { LadderService } from '../ladder/index';
import type { ProfilesService, ReviewsService } from '../marketplace/index';
import type { AcademyService } from './service';

export interface AcademyRoutesDeps {
  academy: AcademyService;
  identity: Pick<IdentityService, 'getPublicUsers'>;
  ladder: Pick<LadderService, 'getLevels'>;
  profiles: Pick<ProfilesService, 'getVisibleProfileIds'>;
  reviews: Pick<ReviewsService, 'getLeaderReviewStatsMany'>;
  auth: AuthHelpers;
}

export function academyRoutes({
  academy,
  identity,
  ladder,
  profiles,
  reviews,
  auth,
}: AcademyRoutesDeps) {
  return async function plugin(app: FastifyInstance) {
    // Autor DOŁĄCZANY w warstwie odczytu, hurtem — ten sam wzorzec co przy usługach i Liderach.
    async function withAuthor<T extends { authorUserId: string }>(rows: T[]) {
      const ids = [...new Set(rows.map((r) => r.authorUserId))];
      const [users, levels, stats, profileIds] = await Promise.all([
        identity.getPublicUsers(ids),
        ladder.getLevels(ids),
        reviews.getLeaderReviewStatsMany(ids),
        profiles.getVisibleProfileIds(ids),
      ]);
      return rows.map(({ authorUserId, ...r }) => ({
        ...r,
        author: {
          userId: authorUserId,
          // null = profil ukryty: strona nie proponuje wtedy zaproszenia do zlecenia.
          profileId: profileIds.get(authorUserId) ?? null,
          displayName: users.get(authorUserId)?.displayName ?? 'Lider',
          handle: users.get(authorUserId)?.handle ?? null,
          avatarFileId: users.get(authorUserId)?.avatarFileId ?? null,
          level: levels.get(authorUserId) ?? 0,
          averageRating: stats.get(authorUserId)?.averageRating ?? null,
          reviewCount: stats.get(authorUserId)?.reviewCount ?? 0,
          completedOrders: stats.get(authorUserId)?.completedOrders ?? 0,
        },
      }));
    }

    app.get('/guides', async (request, reply) => {
      const { guides, nextCursor } = await academy.list(
        parseBody(guideFiltersSchema, request.query),
      );
      return reply.send({ guides: await withAuthor(guides), nextCursor });
    });

    app.get<{ Params: { slug: string } }>('/guides/slug/:slug', async (request, reply) => {
      const [guide] = await withAuthor([await academy.getBySlug(request.params.slug)]);
      return reply.send({ guide });
    });

    app.post('/guides', async (request, reply) => {
      const user = await auth.requireUser(request);
      const input = parseBody(guideInputSchema, request.body);
      return reply.code(201).send(await academy.createDraft(user.id, input));
    });

    app.put<{ Params: { id: string } }>('/guides/:id', async (request, reply) => {
      const user = await auth.requireUser(request);
      const input = parseBody(guideInputSchema, request.body);
      return reply.send(await academy.save(user.id, request.params.id, input));
    });

    for (const action of ['submit', 'withdraw'] as const) {
      app.post<{ Params: { id: string } }>(`/guides/:id/${action}`, async (request, reply) => {
        const user = await auth.requireUser(request);
        return reply.send(await academy[action](user.id, request.params.id));
      });
    }

    app.delete<{ Params: { id: string } }>('/guides/:id', async (request, reply) => {
      const user = await auth.requireUser(request);
      await academy.remove(user.id, request.params.id);
      return reply.code(204).send();
    });

    app.get('/me/guides', async (request, reply) => {
      const user = await auth.requireUser(request);
      return reply.send(await academy.listMine(user.id));
    });

    app.get<{ Params: { id: string } }>('/me/guides/:id', async (request, reply) => {
      const user = await auth.requireUser(request);
      return reply.send({ guide: await academy.getMine(user.id, request.params.id) });
    });

    app.get('/moderation/guides', async (request, reply) => {
      await auth.requireRole(request, ['MODERATOR', 'ADMIN']);
      return reply.send({ guides: await academy.listPending() });
    });

    app.post<{ Params: { id: string } }>(
      '/moderation/guides/:id/decision',
      async (request, reply) => {
        await auth.requireRole(request, ['MODERATOR', 'ADMIN']);
        const input = parseBody(guideDecisionSchema, request.body);
        return reply.send(await academy.decide(request.params.id, input));
      },
    );
  };
}
