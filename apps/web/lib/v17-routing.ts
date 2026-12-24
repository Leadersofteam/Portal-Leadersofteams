// Decyzja „czy przepisać żądanie na /v17/…” — czysta funkcja, żeby middleware i test
// (e2e/v17-routing.spec.ts) używały tego samego kodu.
//
// Wszystkie zaakceptowane ekrany V17 są domyślnie włączone: „Światło” od 25.11, „Rynek” od 26.11, a od 01.12 także reszta
// Rynku i strony publiczne P6+P5 (Maciej: „Tak, włącz oba”). Po akceptacji 01.12 stare widoki tras z poniższych list
// zostały USUNIĘTE: `?wyglad=off` ich nie wyłącza (nie ma do czego wracać, bez rewrite'u byłoby 404). „off” działa dalej
// tylko tam, gdzie stary widok jeszcze żyje (ekran offline i P3 „moje”; P4 nie ma jeszcze własnych tras).
// P2 „Społeczność” też jest włączone od 01.12 (Maciej: „Włącz nowe widoki dla całego portalu i dopracuj audytem”,
// „Akceptuję wszystkie”) i jej stare widoki zostały usunięte tego samego dnia: „off” nie wraca też do nich.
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
  /^\/zlecenia\/[^/]+\/edytuj$/,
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

/** P2 „Społeczność” — stały V17, stare widoki usunięte (01.12). */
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

/**
 * P3 „moje” — dla wszystkich od 24.12 (Maciej: „Wdróż całość … nowy panel dla wszystkich”). Stare widoki jeszcze żyją
 * i wracają przez `?wyglad=off`: to wyjście awaryjne bez rollbacku obrazu. Po zgodzie na ich usunięcie przenieś listę
 * do tras stałych. Moderacja, analityka i użytkownicy to P4 i tu nie należą.
 */
export const V17_P3_ROUTES = [
  /^\/panel$/,
  /^\/panel\/konto$/,
  /^\/panel\/profil$/,
  /^\/panel\/uslugi$/,
  /^\/panel\/oferty$/,
  /^\/panel\/zlecenia$/,
  /^\/panel\/zapisane$/,
  /^\/panel\/ulubione$/,
  /^\/panel\/punkty$/,
  /^\/panel\/zapros$/,
  /^\/powiadomienia$/,
  /^\/weryfikacja$/,
];

/** Ekrany napisane od razu w V17 (24.12): starego widoku nigdy nie było, więc nie zależą od żadnej flagi. */
export const V17_NOWE_ROUTES = [
  /^\/wiedza$/,
  /^\/wiedza\/[^/]+$/,
  /^\/panel\/wizytowka$/,
  /^\/panel\/wiedza$/,
  /^\/panel\/wiedza\/[^/]+$/,
];

// `v17`, `v17p6`, `v17p2` i `v17p3` to dawne opt-iny: zapisane ciasteczka i linki nadal działają i znaczą to samo co brak flagi.
export type WygladFlaga = 'v17' | 'off' | 'v17p6' | 'v17p2' | 'v17p3';

export interface WygladDecyzja {
  /** Czy przepisać żądanie; false = strona spod własnego adresu (trasa bez wersji V17). */
  rewrite: boolean;
  /** Ścieżka docelowa dla paczki P6 (`/v17p6…`) i adresów z końcowym ukośnikiem; brak = `/v17` + ścieżka. */
  cel?: string;
  /** Ciasteczko do ustawienia na odpowiedzi (tylko gdy użytkownik jawnie zmienił wybór parametrem). */
  set?: WygladFlaga;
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
    query === 'v17' ||
    query === 'off' ||
    query === 'v17p6' ||
    query === 'v17p2' ||
    query === 'v17p3'
      ? query
      : undefined;
  const dodatek = set ? { set } : {};
  // Trasy zaakceptowane nie patrzą na flagę: mają już tylko widok V17, więc „off” sprzed roku nie może ich skierować w pustkę.
  if (V17P6_ROUTES.some((re) => re.test(path))) {
    return { rewrite: true, cel: path === '/' ? '/v17p6' : `/v17p6${path}`, ...dodatek };
  }
  // Bez `cel` middleware składa adres z surowej ścieżki, więc przy obciętym ukośniku podajemy go sami.
  const przyciety = path === adres ? {} : { cel: `/v17${path}` };
  if (
    [...V17_ROUTES, ...V17_RYNEK_ROUTES, ...V17_P2_ROUTES, ...V17_NOWE_ROUTES].some((re) =>
      re.test(path),
    )
  ) {
    return { rewrite: true, ...przyciety, ...dodatek };
  }
  // Parametr wygrywa z ciasteczkiem: `?wyglad=off` ma od razu pokazać stary widok, nie dopiero od następnego żądania.
  if ((set ?? cookie) !== 'off' && V17_P3_ROUTES.some((re) => re.test(path))) {
    return { rewrite: true, ...przyciety, ...dodatek };
  }
  return { rewrite: false, ...dodatek };
}
