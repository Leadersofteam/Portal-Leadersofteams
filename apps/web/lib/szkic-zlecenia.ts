// Szkic potrzeby gościa (PL2) żyje w sessionStorage TEJ karty: znika po
// zamknięciu przeglądarki, nie wędruje między urządzeniami i nie trafia na
// serwer, zanim człowiek nie ma konta. Klucz z wersją — zmiana pól = nowy klucz,
// żeby stary szkic nie wypełniał nowego formularza po cichu.
export const DRAFT_KEY = 'lot_szkic_zlecenia_v1';

// Wejście z profilu Lidera bez usług (fala 2): „Zaproponuj zlecenie" niesie
// Lidera, żeby formularz podpowiedział jego branżę i powiedział wprost, co się
// stanie. Portal nie ma wiadomości prywatnych (ADR-010), więc nie obiecujemy
// „wysyłki do Lidera" — zlecenie trafia do katalogu jego branży.
export interface ForLeader {
  id: string;
  name: string;
  industryId: string;
  industryName: string;
}
