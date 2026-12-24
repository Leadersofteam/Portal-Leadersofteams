// Pytania, na które Lider i tak odpisze, zanim poda cenę. Pokazane przy opisie zlecenia skracają rozmowę o rundę
// albo dwie. Pisane ręcznie, osobno dla każdej branży — klucz to `slug` z tabeli industries (nazwa bywa zmieniana).
// Bez generatora i bez usług zewnętrznych (ADR-009).
const PYTANIA: Record<string, [string, string, string, string]> = {
  'ai-automatyzacja': [
    'Jaką czynność chcecie zautomatyzować i ile czasu zajmuje dziś?',
    'W jakich programach i plikach są potrzebne dane?',
    'Kto sprawdzi wynik i co się stanie, gdy automat się pomyli?',
    'Czy dane zawierają informacje o klientach lub pracownikach?',
  ],
  'budownictwo-instalacje': [
    'Co jest do zrobienia i ile tego jest: metry, punkty, urządzenia?',
    'Jaki jest stan na dziś i czy jest projekt?',
    'Kto kupuje materiał: Wy czy wykonawca?',
    'Kiedy można wejść i czy obiekt w tym czasie działa?',
  ],
  'design-ux': [
    'Co powstaje: strona, aplikacja, identyfikacja, materiały do druku?',
    'Kto będzie z tego korzystał i co ma dzięki temu zrobić szybciej?',
    'Co już macie: logo, kolory, teksty, zdjęcia?',
    'Kto po waszej stronie zatwierdza projekt?',
  ],
  'e-commerce': [
    'Na jakiej platformie działa sklep i ile ma produktów?',
    'Co nie działa: ruch, koszyk, płatności, zwroty?',
    'Z czym sklep ma się łączyć: magazyn, księgowość, kurierzy?',
    'Po czym poznacie, że jest lepiej?',
  ],
  finanse: [
    'Jaka jest forma działalności i ile dokumentów macie w miesiącu?',
    'W jakim programie prowadzicie księgi?',
    'Od jakiego okresu ma się zacząć praca?',
    'Czy są zaległości albo trwające kontrole?',
  ],
  hr: [
    'Ilu osób szukacie i na jakie stanowiska?',
    'Co kandydat musi umieć pierwszego dnia, a czego go nauczycie?',
    'Jakie są widełki, rodzaj umowy i miejsce pracy?',
    'Kto prowadzi rozmowy i jak szybko podejmujecie decyzję?',
  ],
  it: [
    'Co ma powstać albo co przestało działać?',
    'Na czym to stoi dziś: technologia, serwer, dostęp do kodu?',
    'Kto będzie tego używał i ile to osób?',
    'Co jest konieczne na start, a co może poczekać?',
  ],
  marketing: [
    'Co sprzedajecie i komu?',
    'Co już robiliście i jaki był wynik?',
    'Jaki budżet reklamowy macie oprócz kwoty dla wykonawcy?',
    'Jaki wynik po trzech miesiącach uznacie za dobry?',
  ],
  'produkcja-logistyka': [
    'Co jest do wykonania i w jakiej ilości: metry, sztuki, punkty?',
    'Jaki jest stan na dziś: budynek, instalacja, dokumentacja?',
    'Kto zapewnia materiał, a kto narzędzia i transport?',
    'W jakich godzinach można pracować na miejscu?',
  ],
  sprzedaz: [
    'Co sprzedajecie, komu i za ile?',
    'Ilu macie handlowców i skąd biorą kontakty?',
    'Na którym etapie tracicie klientów?',
    'Jaka jest podstawa, a jaka prowizja?',
  ],
  'zarzadzanie-projektami': [
    'Jaki projekt i ile osób w nim pracuje?',
    'Co się dziś opóźnia i dlaczego?',
    'W jakim narzędziu prowadzicie zadania?',
    'Jaką decyzyjność dostanie Lider?',
  ],
};

const OGOLNE: [string, string, string, string] = [
  'Jaki jest stan na dziś i co ma się zmienić?',
  'Jaka jest skala: ile osób, sztuk, metrów albo dokumentów?',
  'Co zapewniacie Wy, a co ma zapewnić wykonawca?',
  'Po czym poznacie, że praca jest skończona?',
];

export const pytaniaDlaBranzy = (slug?: string): readonly string[] =>
  (slug && PYTANIA[slug]) || OGOLNE;
