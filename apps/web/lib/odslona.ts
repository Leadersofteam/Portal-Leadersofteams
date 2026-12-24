/**
 * Czy żądanie to obejrzenie strony przez człowieka: pełne wejście, nie robot i nie link podczytany w tle.
 *
 * Do 24.12 rozstrzygał nagłówek `next-router-prefetch`, ale Next USUWA go przed middleware (FLIGHT_HEADERS w `adapter.js`),
 * więc każdy widoczny link liczył się jak odsłona: w e2e 4092 „odsłony” w 10 minut. Zostaje `accept`: strony chce
 * przeglądarka (`text/html`), a podczytywanie i przejścia routera pytają o dane (gwiazdka). Przejścia liczy `LicznikPrzejsc`.
 */
export function czyOdslona(h: Pick<Headers, 'get' | 'has'>): boolean {
  // Robot z podrobionym User-Agent i Referer (24.12: jedna pula adresów, ~1000 „wejść z google.com” dziennie przy
  // zerze rejestracji) zwykle nie wysyła nagłówków, które każda przeglądarka od 2023 r. dokłada sama.
  // Wolimy zgubić kilka starych przeglądarek niż liczyć roboty jako ludzi.
  if (!h.has('sec-fetch-mode') || !h.has('accept-language')) return false;
  // Podpowiedź przeglądarki (pasek adresu, Speculation Rules) — strona może nigdy nie zostać pokazana.
  if (/prefetch|prerender/.test(h.get('sec-purpose') ?? h.get('purpose') ?? '')) return false;
  return (h.get('accept') ?? '').includes('text/html');
}
