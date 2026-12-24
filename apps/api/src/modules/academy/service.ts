import {
  GUIDE_MIN_LESSON_BODY,
  GUIDE_MIN_SUMMARY,
  GUIDE_PUBLISH_MIN_LEVEL,
  type GuideDecision,
  type GuideFilters,
  type GuideInput,
  type GuideStatus,
} from '@lot/contracts';
import type { Prisma } from '@prisma/client';

import type { PrismaClient } from '../../shared/db';
import { DomainError, InvalidTransitionError, NotFoundError } from '../../shared/errors';
import { toBooleanQuery } from '../../shared/fulltext';
import { emitEvent } from '../../shared/outbox';
import {
  ACCOUNT_LIMITS,
  FRESH_ACCOUNT_LIMITS,
  enforceAccountQuota,
  enforceFreshAccountQuota,
} from '../../shared/quota';
import type { Redis } from '../../shared/redis';
import { slugify } from '../../shared/slug';
import type { IdentityService } from '../identity/index';
import type { LadderService } from '../ladder/index';
import type { ProfilesService } from '../marketplace/index';

// Moduł academy — poradniki Liderów. Twarde granice:
// * ŻADNE zdarzenie academy.* nie trafia do ladder: pisanie i czytanie to nie jest praca oceniona przez drugiego
//   człowieka (ADR-004, ADR-012 dec. 3) — pilnują ladder/subscriptions.test.ts i academy.integration.test.ts;
// * lista jest chronologiczna, bez ocen, postępu i licznika czytelników (ADR-010);
// * poziom Drabinki jest tu tylko BRAMKĄ publikacji, tak samo jak przy grupach.

export interface AcademyDeps {
  prisma: PrismaClient;
  identity: Pick<IdentityService, 'getPublicUsers' | 'getUserCreatedAt'>;
  ladder: Pick<LadderService, 'getLevels'>;
  profiles: Pick<ProfilesService, 'getMyProfile'>;
  files?: { assertOwned(fileId: string, ownerId: string, kind?: string): Promise<void> };
  redis?: Redis;
}

/** Ile poradników jednego autora może naraz czekać na moderatora — jedna osoba nie zatka kolejki. */
const MAX_PENDING = 3;

const fullInclude = {
  industry: true,
  lessons: {
    orderBy: { position: 'asc' },
    include: { images: { orderBy: { position: 'asc' } } },
  },
} satisfies Prisma.GuideInclude;

type FullGuide = Prisma.GuideGetPayload<{ include: typeof fullInclude }>;

// Publiczny kształt wiersza: bez stanu i notatki moderatora — to rozmowa autora z moderatorem.
const publicSelect = {
  id: true,
  slug: true,
  title: true,
  summary: true,
  authorUserId: true,
  publishedAt: true,
  updatedAt: true,
  industry: { select: { id: true, name: true, slug: true } },
  _count: { select: { lessons: true } },
} satisfies Prisma.GuideSelect;

const mineSelect = {
  ...publicSelect,
  status: true,
  moderatorNote: true,
  submittedAt: true,
} satisfies Prisma.GuideSelect;

function toRow<T extends { _count: { lessons: number } }>({ _count, ...g }: T) {
  return { ...g, lessonCount: _count.lessons };
}

function toPublic(g: FullGuide) {
  return {
    id: g.id,
    slug: g.slug,
    title: g.title,
    summary: g.summary,
    authorUserId: g.authorUserId,
    publishedAt: g.publishedAt,
    updatedAt: g.updatedAt,
    industry: g.industry && { id: g.industry.id, name: g.industry.name, slug: g.industry.slug },
    lessons: g.lessons.map((l) => ({
      id: l.id,
      title: l.title,
      body: l.body,
      images: l.images.map((i) => i.fileId),
    })),
  };
}

function toFull(g: FullGuide) {
  return { ...toPublic(g), status: g.status as GuideStatus, moderatorNote: g.moderatorNote };
}

export function createAcademyService({
  prisma,
  identity,
  ladder,
  profiles,
  files,
  redis,
}: AcademyDeps) {
  async function requireOwn(userId: string, guideId: string) {
    const guide = await prisma.guide.findUnique({ where: { id: guideId }, include: fullInclude });
    // Cudzy szkic = 404, nie 403: odmowa zdradzałaby, że taki poradnik istnieje.
    if (!guide || guide.authorUserId !== userId) throw new NotFoundError('Poradnik nie istnieje');
    return guide;
  }

  async function checkInput(userId: string, input: GuideInput) {
    if (input.industryId) {
      const industry = await prisma.industry.findUnique({ where: { id: input.industryId } });
      if (!industry) throw new DomainError('UNKNOWN_INDUSTRY', 'Nieznana branża', 400);
    }
    for (const fileId of new Set(input.lessons.flatMap((l) => l.imageFileIds))) {
      await files?.assertOwned(fileId, userId, 'ACADEMY');
    }
  }

  const lessonsCreate = (input: GuideInput) =>
    input.lessons.map((l, position) => ({
      position,
      title: l.title,
      body: l.body,
      images: { create: l.imageFileIds.map((fileId, i) => ({ fileId, position: i })) },
    }));

  async function canPublishAlone(userId: string) {
    return ((await ladder.getLevels([userId])).get(userId) ?? 0) >= GUIDE_PUBLISH_MIN_LEVEL;
  }

  function assertReady(guide: Pick<FullGuide, 'summary' | 'lessons'>) {
    if (guide.summary.trim().length < GUIDE_MIN_SUMMARY) {
      throw new DomainError(
        'GUIDE_NOT_READY',
        `Wstęp jest za krótki — napisz w min. ${GUIDE_MIN_SUMMARY} znakach, komu i w czym pomoże ten poradnik`,
        400,
      );
    }
    const pusta = guide.lessons.findIndex((l) => l.body.trim().length < GUIDE_MIN_LESSON_BODY);
    if (pusta !== -1) {
      throw new DomainError(
        'GUIDE_NOT_READY',
        `Część ${pusta + 1} jest za krótka — opisz ją w min. ${GUIDE_MIN_LESSON_BODY} znakach`,
        400,
      );
    }
  }

  return {
    async createDraft(userId: string, input: GuideInput) {
      const profile = await profiles.getMyProfile(userId);
      if (!profile) {
        throw new DomainError(
          'PROFILE_REQUIRED',
          'Najpierw utwórz profil Lidera — poradnik podpisujesz swoim nazwiskiem i branżą',
          400,
        );
      }
      await checkInput(userId, input);
      const guide = await prisma.guide.create({
        data: {
          authorUserId: userId,
          industryId: input.industryId,
          title: input.title,
          slug: slugify(input.title, 'poradnik'),
          summary: input.summary,
          lessons: { create: lessonsCreate(input) },
        },
      });
      return { id: guide.id, slug: guide.slug, status: guide.status as GuideStatus };
    },

    // Zapis całości. Adres (slug) zostaje ten sam także po zmianie tytułu — linki i Google mają działać dalej.
    async save(userId: string, guideId: string, input: GuideInput) {
      const guide = await requireOwn(userId, guideId);
      await checkInput(userId, input);
      // Opublikowany poradnik osoby, której publikację zatwierdzał moderator, wraca do niego po każdej zmianie.
      // Inaczej zatwierdzony tekst dałoby się podmienić na dowolny inny.
      const wraca =
        guide.status === 'PUBLISHED' &&
        (guide.hiddenAt !== null || !(await canPublishAlone(userId)));
      if (guide.status === 'PUBLISHED' || guide.status === 'PENDING') {
        assertReady({
          summary: input.summary,
          lessons: input.lessons as unknown as FullGuide['lessons'],
        });
      }
      await prisma.$transaction(async (tx) => {
        await tx.guideLesson.deleteMany({ where: { guideId } });
        await tx.guide.update({
          where: { id: guideId },
          data: {
            title: input.title,
            summary: input.summary,
            industryId: input.industryId,
            lessons: { create: lessonsCreate(input) },
            ...(wraca ? { status: 'PENDING', submittedAt: new Date() } : {}),
          },
        });
        if (wraca) {
          await emitEvent(tx, 'academy.guide_submitted', {
            guideId,
            title: input.title,
            submittedAt: new Date().toISOString(),
          });
        }
      });
      return {
        id: guideId,
        slug: guide.slug,
        status: (wraca ? 'PENDING' : guide.status) as GuideStatus,
      };
    },

    // Od poziomu 1 publikacja od razu, niżej — do moderatora. Zdjęty wcześniej poradnik zawsze do moderatora.
    async submit(userId: string, guideId: string) {
      const guide = await requireOwn(userId, guideId);
      if (guide.status !== 'DRAFT' && guide.status !== 'HIDDEN') {
        throw new InvalidTransitionError(
          'Ten poradnik jest już opublikowany albo czeka na sprawdzenie',
        );
      }
      assertReady(guide);
      const sam = guide.hiddenAt === null && (await canPublishAlone(userId));
      const now = new Date();
      if (!sam) {
        const czeka = await prisma.guide.count({
          where: { authorUserId: userId, status: 'PENDING' },
        });
        if (czeka >= MAX_PENDING) {
          throw new DomainError(
            'GUIDE_PENDING_LIMIT',
            `Na sprawdzenie czekają już ${MAX_PENDING} Twoje poradniki — kolejny wyślesz, gdy któryś zostanie rozpatrzony`,
            409,
          );
        }
      }
      // Wysłanie do moderatora to mail do człowieka, więc limit obejmuje każdego, także stare konto: pętla
      // „wyślij → wycofaj → wyślij” zasypywałaby mu skrzynkę.
      if (sam) {
        await enforceFreshAccountQuota(
          redis,
          identity.getUserCreatedAt,
          userId,
          FRESH_ACCOUNT_LIMITS.guide_submit,
        );
      } else await enforceAccountQuota(redis, userId, ACCOUNT_LIMITS.guide_review);
      await prisma.$transaction(async (tx) => {
        await tx.guide.update({
          where: { id: guideId },
          data: sam
            ? {
                status: 'PUBLISHED',
                publishedAt: guide.publishedAt ?? now,
                moderatorNote: null,
              }
            : { status: 'PENDING', submittedAt: now },
        });
        // Zdarzenie dla powiadomień — ladder go NIE subskrybuje (ADR-012 dec. 3).
        if (sam) await emitEvent(tx, 'academy.guide_published', { guideId, authorUserId: userId });
        else {
          await emitEvent(tx, 'academy.guide_submitted', {
            guideId,
            title: guide.title,
            submittedAt: now.toISOString(),
          });
        }
      });
      return {
        id: guideId,
        slug: guide.slug,
        status: (sam ? 'PUBLISHED' : 'PENDING') as GuideStatus,
      };
    },

    async withdraw(userId: string, guideId: string) {
      const guide = await requireOwn(userId, guideId);
      if (guide.status !== 'PUBLISHED' && guide.status !== 'PENDING') {
        throw new InvalidTransitionError('Wycofać można poradnik opublikowany albo czekający');
      }
      await prisma.guide.update({ where: { id: guideId }, data: { status: 'DRAFT' } });
      return { id: guideId, slug: guide.slug, status: 'DRAFT' as GuideStatus };
    },

    async remove(userId: string, guideId: string) {
      const guide = await requireOwn(userId, guideId);
      // Opublikowany najpierw się wycofuje: dwa kroki chronią przed skasowaniem żywej strony jednym kliknięciem.
      if (guide.status === 'PUBLISHED') {
        throw new InvalidTransitionError('Najpierw wycofaj poradnik z publikacji');
      }
      await prisma.guide.delete({ where: { id: guideId } });
    },

    async list(filters: GuideFilters) {
      let ids: string[] | null = null;
      let like: string | null = null;
      if (filters.q) {
        const expr = toBooleanQuery(filters.q);
        if (expr) {
          const rows = await prisma.$queryRaw<Array<{ id: string }>>`
              SELECT id FROM guides
              WHERE MATCH(title, summary) AGAINST(${expr} IN BOOLEAN MODE)
                AND status = 'PUBLISHED'
              LIMIT 200`;
          ids = rows.map((r) => r.id);
          if (ids.length === 0) return { guides: [], nextCursor: null };
        } else like = filters.q;
      }
      const rows = await prisma.guide.findMany({
        where: {
          status: 'PUBLISHED',
          ...(ids ? { id: { in: ids } } : {}),
          ...(like ? { title: { contains: like } } : {}),
          ...(filters.industryId ? { industryId: filters.industryId } : {}),
          ...(filters.authorUserId ? { authorUserId: filters.authorUserId } : {}),
        },
        select: publicSelect,
        // Chronologicznie i tylko tak (ADR-010): żadnych „popularnych” ani „polecanych”.
        orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
        take: filters.limit + 1,
        ...(filters.cursor ? { cursor: { id: filters.cursor }, skip: 1 } : {}),
      });
      const page = rows.slice(0, filters.limit);
      return {
        guides: page.map(toRow),
        nextCursor: rows.length > filters.limit ? (page.at(-1)?.id ?? null) : null,
      };
    },

    async getBySlug(slug: string) {
      const guide = await prisma.guide.findUnique({ where: { slug }, include: fullInclude });
      if (!guide || guide.status !== 'PUBLISHED') throw new NotFoundError('Poradnik nie istnieje');
      return toPublic(guide);
    },

    async listMine(userId: string) {
      const rows = await prisma.guide.findMany({
        where: { authorUserId: userId },
        select: mineSelect,
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      });
      return { guides: rows.map(toRow), publishesAlone: await canPublishAlone(userId) };
    },

    async getMine(userId: string, guideId: string) {
      const guide = await requireOwn(userId, guideId);
      return {
        ...toFull(guide),
        // Edytor musi uprzedzić PRZED zapisem, że zmiana zdejmie poradnik do ponownego sprawdzenia.
        publishesAlone: guide.hiddenAt === null && (await canPublishAlone(userId)),
      };
    },

    // Kolejka moderatora: najstarsze pierwsze — kto dłużej czeka, ten wcześniej dostaje odpowiedź.
    async listPending() {
      const rows = await prisma.guide.findMany({
        where: { status: 'PENDING' },
        include: fullInclude,
        orderBy: [{ submittedAt: 'asc' }, { id: 'asc' }],
        take: 50,
      });
      const authors = await identity.getPublicUsers([...new Set(rows.map((r) => r.authorUserId))]);
      return rows.map((r) => ({
        ...toFull(r),
        submittedAt: r.submittedAt,
        wasHidden: r.hiddenAt !== null,
        authorDisplayName: authors.get(r.authorUserId)?.displayName ?? 'Lider',
      }));
    },

    async decide(guideId: string, input: GuideDecision) {
      const guide = await prisma.guide.findUnique({ where: { id: guideId } });
      if (!guide) throw new NotFoundError('Poradnik nie istnieje');
      if (guide.status !== 'PENDING') {
        throw new InvalidTransitionError('Ten poradnik nie czeka już na sprawdzenie');
      }
      const now = new Date();
      const zatwierdz = input.decision === 'APPROVE';
      await prisma.$transaction(async (tx) => {
        // Stan i wersja w warunku, nie w osobnym odczycie: autor mógł wycofać albo zmienić poradnik, gdy moderator go czytał.
        const zmiana = await tx.guide.updateMany({
          where: { id: guideId, status: 'PENDING', updatedAt: new Date(input.version) },
          data: zatwierdz
            ? {
                status: 'PUBLISHED',
                publishedAt: guide.publishedAt ?? now,
                moderatorNote: null,
                hiddenAt: null,
              }
            : { status: 'DRAFT', moderatorNote: input.note },
        });
        if (zmiana.count === 0) {
          throw new InvalidTransitionError(
            'Autor zmienił albo wycofał ten poradnik. Odśwież stronę i przeczytaj nową wersję.',
          );
        }
        await emitEvent(tx, zatwierdz ? 'academy.guide_approved' : 'academy.guide_returned', {
          guideId,
          slug: guide.slug,
          title: guide.title,
          authorUserId: guide.authorUserId,
          decidedAt: now.toISOString(),
          ...(zatwierdz ? {} : { note: input.note }),
        });
      });
      return { id: guideId, status: (zatwierdz ? 'PUBLISHED' : 'DRAFT') as GuideStatus };
    },

    // Analityka (S12): sama liczba w oknie, moduł liczy własną tabelę (ADR-002).
    async countGuidesPublishedBetween(from: Date, to: Date): Promise<number> {
      return prisma.guide.count({ where: { publishedAt: { gte: from, lt: to } } });
    },
  };
}

export type AcademyService = ReturnType<typeof createAcademyService>;
