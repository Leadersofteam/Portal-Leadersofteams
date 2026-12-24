// Buildery structured data (schema.org / JSON-LD) dla publicznych stron — dają
// rich results w Google (Q&A, oceny, oferty pracy). Czysto prezentacyjne: żadnych
// danych prywatnych, tylko to, co i tak jest publiczne na stronie.
import { ECOSYSTEM_OTHERS } from '@/lib/ecosystem';
import { SITE_URL } from '@/lib/site';

type Json = Record<string, unknown>;

export function organizationJsonLd(): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Leaders of Teams',
    url: SITE_URL,
    description:
      'Marketplace usług B2B, społeczność mentoringowa i Drabinka Lidera — status zdobywany realną pracą i mentoringiem.',
    // sameAs: pozostałe trzy właściwości sieci z jednej listy (ecosystem.ts) —
    // wyszukiwarka skleja je w jedną markę zamiast czterech obcych domen.
    sameAs: ECOSYSTEM_OTHERS.map((link) => link.href),
  };
}

export function websiteJsonLd(): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Leaders of Teams',
    url: SITE_URL,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${SITE_URL}/szukaj?q={query}`,
      'query-input': 'required name=query',
    },
  };
}

export function leaderProfileJsonLd(p: {
  id: string;
  displayName: string;
  headline: string;
  bio: string | null;
  level: number;
  averageRating: number | null;
  reviewCount: number;
  industryName: string;
}): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: p.displayName,
    url: `${SITE_URL}/liderzy/${p.id}`,
    jobTitle: p.headline,
    description: p.bio ?? p.headline,
    knowsAbout: p.industryName,
    ...(p.reviewCount > 0 && p.averageRating
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: p.averageRating,
            reviewCount: p.reviewCount,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
  };
}

export function orderJsonLd(o: {
  id: string;
  title: string;
  description: string;
  industryName: string;
  budgetMin: number;
  budgetMax: number;
  companyName: string;
  publishedAt: string | null;
  workMode?: string | null;
  city?: string | null;
  deadlineAt?: string | null;
}): Json {
  const polska = { '@type': 'Country', name: 'Polska' };
  return {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: o.title,
    description: o.description,
    datePosted: o.publishedAt ?? undefined,
    industry: o.industryName,
    employmentType: 'CONTRACTOR',
    hiringOrganization: { '@type': 'Organization', name: o.companyName },
    url: `${SITE_URL}/zlecenia/${o.id}`,
    // Wyszukiwarka pokazuje ogłoszenie ludziom z okolicy tylko wtedy, gdy zna miejsce albo wie, że praca jest zdalna.
    ...(o.workMode === 'REMOTE'
      ? { jobLocationType: 'TELECOMMUTE', applicantLocationRequirements: polska }
      : {}),
    ...(o.city
      ? {
          jobLocation: {
            '@type': 'Place',
            address: { '@type': 'PostalAddress', addressLocality: o.city, addressCountry: 'PL' },
          },
        }
      : {}),
    // Po dniu, na który praca ma być gotowa, ogłoszenie na pewno jest nieaktualne.
    ...(o.deadlineAt ? { validThrough: o.deadlineAt } : {}),
    baseSalary: {
      '@type': 'MonetaryAmount',
      currency: 'PLN',
      value: {
        '@type': 'QuantitativeValue',
        minValue: o.budgetMin,
        maxValue: o.budgetMax,
        unitText: 'PROJECT',
      },
    },
  };
}

export function threadQaJsonLd(t: {
  id: string;
  title: string;
  body: string;
  authorName: string;
  createdAt: string;
  answers: Array<{ body: string; authorName: string; votesCount: number; isAccepted: boolean }>;
}): Json {
  const toAnswer = (a: (typeof t.answers)[number]) => ({
    '@type': 'Answer',
    text: a.body,
    upvoteCount: a.votesCount,
    author: { '@type': 'Person', name: a.authorName },
  });
  const accepted = t.answers.find((a) => a.isAccepted);
  const suggested = t.answers.filter((a) => !a.isAccepted);
  return {
    '@context': 'https://schema.org',
    '@type': 'QAPage',
    mainEntity: {
      '@type': 'Question',
      name: t.title,
      text: t.body,
      answerCount: t.answers.length,
      dateCreated: t.createdAt,
      author: { '@type': 'Person', name: t.authorName },
      ...(accepted ? { acceptedAnswer: toAnswer(accepted) } : {}),
      ...(suggested.length ? { suggestedAnswer: suggested.map(toAnswer) } : {}),
    },
  };
}

/** Poradnik Lidera: Article z autorem. Bez ocen i liczby czytelników — nie zbieramy ich (ADR-010). */
export function guideJsonLd(g: {
  slug: string;
  title: string;
  summary: string;
  publishedAt: string | null;
  updatedAt: string;
  industry: { name: string } | null;
  lessons: Array<{ images: string[] }>;
  author: { displayName: string; handle: string | null };
}): Json {
  const zdjecie = g.lessons.flatMap((l) => l.images)[0];
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: g.title,
    description: g.summary,
    mainEntityOfPage: `${SITE_URL}/wiedza/${g.slug}`,
    inLanguage: 'pl',
    isAccessibleForFree: true,
    ...(g.publishedAt ? { datePublished: g.publishedAt } : {}),
    dateModified: g.updatedAt,
    ...(g.industry ? { articleSection: g.industry.name } : {}),
    ...(zdjecie ? { image: `${SITE_URL}/api/v1/files/${zdjecie}` } : {}),
    author: {
      '@type': 'Person',
      name: g.author.displayName,
      ...(g.author.handle ? { url: `${SITE_URL}/profil/${g.author.handle}` } : {}),
    },
    publisher: { '@type': 'Organization', name: 'Leaders of Teams', url: SITE_URL },
  };
}

/**
 * Treść znacznika JSON-LD. Tytuły, opisy i nazwy wpisują użytkownicy, a JSON.stringify nie koduje „<”: do 24.12 tytuł
 * z `</script><script>…` wykonywał się u każdego czytelnika. `\u003c` to w JSON ten sam znak — Google czyta dane bez zmian.
 */
export const jsonLdTekst = (data: Record<string, unknown>) =>
  JSON.stringify(data).replace(/</g, '\\u003c');
