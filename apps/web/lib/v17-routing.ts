// Decyzja „czy przepisać żądanie na /v17/…” — czysta funkcja, żeby middleware i test
// (e2e/v17-routing.spec.ts) używały tego samego kodu.
//
// Wszystkie zaakceptowane ekrany V17 są domyślnie włączone: „Światło” od 25.11, „Rynek” od 26.11, a od 01.12 także reszta
// Rynku i strony publiczne P6+P5 (Maciej: „Tak, włącz oba”). Po akceptacji 01.12 stare widoki tras z poniższych list
// zostały USUNIĘTE: `?wyglad=off` ich nie wyłącza (nie ma do czego wracać, bez rewrite'u byłoby 404). „off” działa dalej
// tylko tam, gdzie stary widok jeszcze żyje (P2–P4, ekran offline).
// Kolejna paczka V17 przed akceptacją dostaje OSOBNĄ listę z opt-inem — dopisana tutaj byłaby publiczna od razu po wdrożeniu.

/** Nagłówek żądania ustawiany przez middleware przy opt-inie P2 (czyta go `/v17/feed`). */
export const NAGLOWEK_P2 = 'x-lot-p2';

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

/** P2 „Społeczność” — opt-in `?wyglad=v17p2` (makieta zaakceptowana 01.12). NIE dopisuj do list wyżej przed „tak”
 *  Macieja: byłyby publiczne od razu po wdrożeniu. Ta sama flaga włącza dwa nowe wiersze strumienia. */
export const V17_P2_ROUTES = [
  /^\/pytania$/,
  /^\/watki\/[^/]+$/,
  /^\/wpisy\/[^/]+$/,
  /^\/grupy$/,
  /^\/grupy\/nowa$/,
  /^\/grupy\/(?!nowa$)[^/]+$/,
  /^\/grupy\/[^/]+\/pytania$/,
  /^\/grupy\/[^/]+\/post\/[^/]+$/,
  /^\/tematy\/[^/]+$/,
];

// `v17` i `v17p6` to dawne opt-iny: zapisane ciasteczka i linki nadal działają i znaczą to samo co brak flagi.
export type WygladFlaga = 'v17' | 'off' | 'v17p6' | 'v17p2';

export interface WygladDecyzja {
  /** Czy przepisać żądanie; false = strona spod własnego adresu (trasa bez wersji V17). */
  rewrite: boolean;
  /** Ścieżka docelowa dla paczki P6 (`/v17p6…`) i adresów z końcowym ukośnikiem; brak = `/v17` + ścieżka. */
  cel?: string;
  /** Ciasteczko do ustawienia na odpowiedzi (tylko gdy użytkownik jawnie zmienił wybór parametrem). */
  set?: WygladFlaga;
  /** Opt-in paczki P2: strumień dostaje wtedy wiersze uznanej odpowiedzi i wpisu w grupie. */
  p2?: true;
}

export function decydujWyglad(
  adres: string,
  query: string | null,
  cookie: string | undefined,
): WygladDecyzja {
  // `skipTrailingSlashRedirect` (next.config, dla socket.io) przepuszcza `/regulamin/` do middleware. Bez obcięcia
  // ukośnika taki adres nie pasuje do list, a starej strony już nie ma — byłoby 404 na linkach, które ktoś zapisał.
  const path = adres.replace(/(?!^)\/+$/, '');
  const set: WygladFlaga | undefined =
    query === 'v17' || query === 'off' || query === 'v17p6' || query === 'v17p2'
      ? query
      : undefined;
  const flaga = set ?? cookie;
  const dodatek = {
    ...(set ? { set } : {}),
    ...(flaga === 'v17p2' ? { p2: true as const } : {}),
  };
  // Trasy zaakceptowane nie patrzą na flagę: mają już tylko widok V17, więc „off” sprzed roku nie może ich skierować w pustkę.
  if (V17P6_ROUTES.some((re) => re.test(path))) {
    return { rewrite: true, cel: path === '/' ? '/v17p6' : `/v17p6${path}`, ...dodatek };
  }
  // Bez `cel` middleware składa adres z surowej ścieżki, więc przy obciętym ukośniku podajemy go sami.
  const przyciety = path === adres ? {} : { cel: `/v17${path}` };
  if ([...V17_ROUTES, ...V17_RYNEK_ROUTES].some((re) => re.test(path))) {
    return { rewrite: true, ...przyciety, ...dodatek };
  }
  // Niżej trasy ze starym widokiem: V17 tylko za jawnym opt-inem, więc „off” (jak brak flagi) zostawia stary.
  const rewrite = flaga === 'v17p2' && V17_P2_ROUTES.some((re) => re.test(path));
  return { rewrite, ...(rewrite ? przyciety : {}), ...dodatek };
}
