// Szkic potrzeby gościa (PL2) żyje w sessionStorage TEJ karty: znika po
// zamknięciu przeglądarki, nie wędruje między urządzeniami i nie trafia na
// serwer, zanim człowiek nie ma konta. Klucz z wersją — zmiana pól = nowy klucz,
// żeby stary szkic nie wypełniał nowego formularza po cichu.
export const DRAFT_KEY = 'lot_szkic_zlecenia_v1';

// Wejście z profilu Lidera: „Zaproponuj zlecenie" niesie Lidera, a po publikacji
// zlecenia Lider dostaje imienne zaproszenie (do 24.12 formularz tylko o nim
// wspominał). Lider jedzie też w szkicu gościa — inaczej ginął po drodze przez
// rejestrację i firma wracała do pustego „dla wszystkich".
export interface ForLeader {
  id: string;
  name: string;
  industryId: string;
  industryName: string;
}
