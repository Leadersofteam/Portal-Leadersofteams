import { Rama } from '@/components/v17/rama';
import { NaglowekP2, Szkielety } from '@/components/v17/spolecznosc';

// loading.tsx leży OBOK listy, w grupie (lista) — nigdy nad [id] (wtedy nieistniejąca grupa daje 200 zamiast 404).
export default function Loading() {
  return (
    <Rama aktywny="pytania" sp="sp-dwie">
      <NaglowekP2 tytul="Grupy branżowe" szkic />
      <Szkielety ile={5} etykieta="Wczytywanie grup" />
    </Rama>
  );
}
