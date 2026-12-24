import type { PrismaClient } from '../../shared/db';
import type { AccountDataModule } from '../identity/index';

// RODO (D6): poradnik jest podpisany nazwiskiem, a jego zdjęcia znikają razem z kontem (moduł files). Tekst bez autora
// i z dziurami po zdjęciach nikomu nie służy, więc kasujemy całość zamiast anonimizować.
export function createAcademyAccountData(prisma: PrismaClient): AccountDataModule {
  return {
    async anonymizeUserContent(userId) {
      await prisma.guide.deleteMany({ where: { authorUserId: userId } });
    },

    async exportUserData(userId) {
      const guides = await prisma.guide.findMany({
        where: { authorUserId: userId },
        include: {
          lessons: { orderBy: { position: 'asc' }, include: { images: true } },
        },
      });
      return { guides };
    },
  };
}
