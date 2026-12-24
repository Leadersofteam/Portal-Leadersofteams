// Poradniki Liderów (/wiedza): kształty z API i prosty podział tekstu na bloki.
import type { GuideStatus } from '@lot/contracts';

export interface AutorPoradnika {
  userId: string;
  profileId: string | null;
  displayName: string;
  handle: string | null;
  avatarFileId: string | null;
  level: number;
  averageRating: number | null;
  reviewCount: number;
  completedOrders: number;
}
export interface PoradnikWiersz {
  id: string;
  slug: string;
  title: string;
  summary: string;
  publishedAt: string | null;
  updatedAt: string;
  industry: { id: string; name: string; slug: string } | null;
  lessonCount: number;
  author: AutorPoradnika;
}
export interface Czesc {
  id: string;
  title: string;
  body: string;
  images: string[];
}
export interface Poradnik extends Omit<PoradnikWiersz, 'lessonCount'> {
  lessons: Czesc[];
}
export interface MojPoradnik {
  id: string;
  slug: string;
  title: string;
  summary: string;
  status: GuideStatus;
  moderatorNote: string | null;
  publishedAt: string | null;
  submittedAt?: string | null;
  updatedAt: string;
  industry: { id: string; name: string; slug: string } | null;
}

export type Blok =
  { typ: 'akapit'; tekst: string } | { typ: 'lista'; numery: boolean; punkty: string[] };

/**
 * Tekst autora → akapity i listy. Bez Markdownu: Lider pisze jak w mailu, a „- ” i „1. ” na początku linii to jedyny
 * zapis, który ludzie stosują sami z siebie. Zwraca dane, nie HTML — nie ma czego wstrzyknąć.
 */
export function bloki(tekst: string): Blok[] {
  const wynik: Blok[] = [];
  for (const kawalek of tekst.replace(/\r\n/g, '\n').split(/\n{2,}/)) {
    let akapit: string[] = [];
    const domknij = () => {
      if (akapit.length) wynik.push({ typ: 'akapit', tekst: akapit.join('\n') });
      akapit = [];
    };
    let lista: { numery: boolean; punkty: string[] } | null = null;
    for (const linia of kawalek.split('\n')) {
      const m = /^\s*(?:[-•–]|(\d{1,2})[.)])\s+(.+)$/.exec(linia);
      if (!m) {
        lista = null;
        if (linia.trim()) akapit.push(linia.trim());
        continue;
      }
      domknij();
      const numery = Boolean(m[1]);
      if (!lista || lista.numery !== numery) {
        lista = { numery, punkty: [] };
        wynik.push({ typ: 'lista', ...lista, punkty: lista.punkty });
      }
      lista.punkty.push(m[2]!);
    }
    domknij();
  }
  return wynik;
}

/** 200 słów na minutę to tempo czytania ze zrozumieniem; zaokrąglamy w górę, żeby nie obiecywać za mało. */
export const minutyCzytania = (czesci: Array<{ body: string }>) =>
  Math.max(1, Math.ceil(czesci.reduce((n, c) => n + c.body.split(/\s+/).length, 0) / 200));

export const STATUS_PORADNIKA: Record<GuideStatus, readonly [string, '' | 'ok' | 'zle']> = {
  DRAFT: ['Szkic · widzisz go tylko Ty', ''],
  PENDING: ['Czeka na sprawdzenie przez moderatora', ''],
  PUBLISHED: ['Opublikowany', 'ok'],
  HIDDEN: ['Zdjęty przez moderatora', 'zle'],
};
