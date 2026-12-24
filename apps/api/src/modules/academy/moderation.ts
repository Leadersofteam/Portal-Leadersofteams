import type { PrismaClient } from '../../shared/db';
import { excerpt } from '../antifraud/index';
import type { ModerationSubjectModule } from '../antifraud/index';
import type { IdentityService } from '../identity/index';

// Podgląd i zdjęcie zgłoszonego PORADNIKA. Moduł czyta wyłącznie własne tabele (ADR-002).
export function createAcademyModerationSubject(
  prisma: PrismaClient,
  identity: Pick<IdentityService, 'getPublicUsers'>,
): ModerationSubjectModule {
  return {
    subjectType: 'GUIDE',

    async loadMany(ids) {
      const guides = await prisma.guide.findMany({
        where: { id: { in: ids } },
        select: {
          id: true,
          slug: true,
          title: true,
          summary: true,
          status: true,
          authorUserId: true,
        },
      });
      const authors = await identity.getPublicUsers(guides.map((g) => g.authorUserId));
      return new Map(
        guides.map((g) => [
          g.id,
          {
            exists: true,
            hidden: g.status !== 'PUBLISHED',
            title: g.title,
            excerpt: excerpt(g.summary),
            authorUserId: g.authorUserId,
            authorDisplayName: authors.get(g.authorUserId)?.displayName ?? null,
            // Adres poradnika to slug, nie id — bez niego moderator nie otworzy zgłoszonej strony.
            context: { slug: g.slug },
          },
        ]),
      );
    },

    async hide(id) {
      const now = new Date();
      await prisma.guide.updateMany({
        where: { id, status: { in: ['PUBLISHED', 'PENDING'] } },
        data: {
          status: 'HIDDEN',
          hiddenAt: now,
          moderatorNote:
            'Poradnik zdjęty po zgłoszeniu czytelnika. Możesz go poprawić i wysłać ponownie — sprawdzi go moderator.',
        },
      });
    },
  };
}
