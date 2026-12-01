import { Rama } from '@/components/v17/rama';
import { NaglowekP2, Szkielety } from '@/components/v17/spolecznosc';

// Nad /pytania nie ma tras [id], więc loading.tsx nie zamienia żadnego 404 w 200.
export default function Loading() {
  return (
    <Rama aktywny="pytania" sp="sp-dwie">
      <NaglowekP2 tytul="Pytania i odpowiedzi" szkic />
      <Szkielety ile={6} etykieta="Wczytywanie pytań" />
    </Rama>
  );
}
