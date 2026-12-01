// Decyzja „czy przepisać żądanie na /v17/…” — czysta funkcja, żeby middleware i test
// (e2e/v17-routing.spec.ts) używały tego samego kodu.
//
// Wszystkie zaakceptowane ekrany V17 są domyślnie włączone: „Światło” od 25.11, „Rynek” od 26.11, a od 01.12 także reszta
// Rynku i strony publiczne P6+P5 (Maciej: „Tak, włącz oba”). Po akceptacji 01.12 stare widoki tras z poniższych list
// zostały USUNIĘTE: `?wyglad=off` ich nie wyłącza (nie ma do czego wracać, bez rewrite'u byłoby 404). „off” działa dalej
// tylko tam, gdzie stary widok jeszcze żyje (P2–P4, ekran offline).
// Kolejna paczka V17 przed akceptacją dostaje OSOBNĄ listę z opt-inem — dopisana tutaj byłaby publiczna od razu po wdrożeniu.

export const V17_ROUTES = [
  /^\/feed$/,
  /^\/drabinka$/,
  /^\/profil\/[^/]+$/,
  /^\/zlecenia$/,
  /^\/zlecenia\/(?!nowe$|branza$)[^/]+$/,
  /^\/uslugi$/,
  /^\/uslugi\/(?!nowa$|branza$)[^/]+$/,
];

/** Reszta Rynku: formularze, branże, wątki, porównanie, firma. */
export const V17_RYNEK_ROUTES = [
  /^\/zlecenia\/nowe$/,
  /^\/zlecenia\/branza\/[^/]+$/,
  /^\/uslugi\/nowa$/,
  /^\/uslugi\/branza\/[^/]+$/,
  /^\/uslugi\/[^/]+\/edytuj$/,
  /^\/oferty\/[^/]+$/,
  /^\/zapytania\/[^/]+$/,
  /^\/porownanie\/[^/]+$/,
  /^\/firmy\/[^/]+$/,
  /^\/firma\/nowa$/,
  /^\/dla-firm$/,
];

/** P6 (strona główna, /start, dokumenty, wypis) i P5 (logowanie, rejestracja, hasło) — osobne drzewo `/v17p6`. */
export const V17P6_ROUTES = [
  /^\/$/,
  /^\/start$/,
  /^\/regulamin$/,
  /^\/prywatnosc$/,
  /^\/wypis-digest$/,
  /^\/logowanie$/,
  /^\/rejestracja$/,
  /^\/nie-pamietam-hasla$/,
  /^\/reset-hasla$/,
];

// `v17` i `v17p6` to dawne opt-iny: zapisane ciasteczka i linki nadal działają i znaczą to samo co brak flagi.
export type WygladFlaga = 'v17' | 'off' | 'v17p6';

export interface WygladDecyzja {
  /** Czy przepisać żądanie; false = strona spod własnego adresu (trasa bez wersji V17). */
  rewrite: boolean;
  /** Ścieżka docelowa, gdy to paczka P6 (`/v17p6…`); brak = `/v17` + ścieżka. */
  cel?: string;
  /** Ciasteczko do ustawienia na odpowiedzi (tylko gdy użytkownik jawnie zmienił wybór parametrem). */
  set?: WygladFlaga;
}

export function decydujWyglad(
  path: string,
  query: string | null,
  cookie: string | undefined,
): WygladDecyzja {
  const set: WygladFlaga | undefined =
    query === 'v17' || query === 'off' || query === 'v17p6' ? query : undefined;
  const dodatek = set ? { set } : {};
  // Listy PRZED „off”: te trasy mają już tylko widok V17, więc ciasteczko sprzed roku nie może ich skierować w pustkę.
  if (V17P6_ROUTES.some((re) => re.test(path))) {
    return { rewrite: true, cel: path === '/' ? '/v17p6' : `/v17p6${path}`, ...dodatek };
  }
  if ([...V17_ROUTES, ...V17_RYNEK_ROUTES].some((re) => re.test(path))) {
    return { rewrite: true, ...dodatek };
  }
  // Niżej trasy ze starym widokiem. Nowa paczka za opt-inem dochodzi POD tym warunkiem, żeby „off” ją wyłączał.
  if ((set ?? cookie) === 'off') return { rewrite: false, ...dodatek };
  return { rewrite: false, ...dodatek };
}
