// Które listy grup są puste. Strony grup bez treści różnią się tylko nazwą branży (Google zgłosił duplikaty), więc do
// czasu pierwszego wpisu albo pytania mają `noindex` i nie ma ich w sitemapie. Wracają same — nic nie trzeba przełączać.
// Jedno kryterium dla metadanych stron i dla sitemapy: strona z noindex w sitemapie to kolejny błąd w Search Console.

export const PUSTA_LISTA = { index: false, follow: true } as const;

interface Okno {
  rows: unknown[];
  pierwsza?: Record<string, unknown>;
  /** Awaria API to nie pustka: chwilowy błąd nie może wyrzucić strony z indeksu. */
  blad: boolean;
}

/** Przypięty wpis API oddaje osobno, a on też jest treścią. */
export const bezWpisow = (o: Okno): boolean =>
  !o.blad && o.rows.length === 0 && !o.pierwsza?.pinned;

export const bezPytan = (o: Okno): boolean => !o.blad && o.rows.length === 0;
