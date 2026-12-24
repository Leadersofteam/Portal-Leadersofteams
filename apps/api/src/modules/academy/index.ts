// Publiczne API modułu academy (granice modułów — ADR-002). Poradniki Liderów, część darmowa ADR-012.
export { createAcademyService } from './service';
export type { AcademyService, AcademyDeps } from './service';
export { academyRoutes } from './routes';
export type { AcademyRoutesDeps } from './routes';
export { createAcademyAccountData } from './account';
export { createAcademyModerationSubject } from './moderation';
