'use client';

// P3 /panel/zapisane i /panel/ulubione — zdjęcie z półki. Makieta rysuje w wierszu tylko „Otwórz”/„Zobacz”,
// a stary ekran miał przy każdej pozycji przycisk zakładki i gwiazdkę. Bez nich lista dałaby się tylko
// wydłużać (zdjąć pozycję można by dopiero po wejściu w treść) — dlatego `dodatek`, jak „Wycofaj” w ofertach.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { ApiRequestError, apiFetch } from '@/lib/api';
import { useZakladka } from '@/lib/use-reakcje';

import { Ico } from './ico';

export function FiltryZapisanych({ ulubione }: { ulubione: boolean }) {
  return (
    <div style={{ padding: '12px 20px 0' }}>
      <nav className="filtry" data-przesuw aria-label="Rodzaj">
        <Link className="filtr" href="/panel/zapisane" aria-current={ulubione ? undefined : 'true'}>
          {/* Makieta: „Wpisy i pytania”. Zakładka w produkcie nie obejmuje pytań — etykieta nie obiecuje tego, czego lista nie pokaże. */}
          Wpisy
        </Link>
        <Link className="filtr" href="/panel/ulubione" aria-current={ulubione ? 'true' : undefined}>
          Ulubione usługi
        </Link>
      </nav>
    </div>
  );
}

export function ZdejmijZakladke({
  typ,
  id,
  tytul,
}: {
  typ: 'SOCIAL_POST' | 'POST';
  id: string;
  tytul: string;
}) {
  // `initialActive` zawsze true: to lista zapisanych, przycisk służy tu wyłącznie do zdjęcia z półki.
  // Hook sam odświeża trasę po zapisie, więc wiersz znika bez przeładowania.
  const z = useZakladka(typ, id, true);
  return (
    <>
      {z.error ? (
        <span className="mj-st zle" role="alert">
          {z.error}
        </span>
      ) : null}
      <button
        className="vbtn obrys"
        type="button"
        disabled={z.pending}
        aria-label={`Usuń z zapisanych: ${tytul}`}
        onClick={() => void z.toggle()}
      >
        <Ico n="x" />
        Usuń
      </button>
    </>
  );
}

export function ZdejmijUlubiona({ id, tytul }: { id: string; tytul: string }) {
  const router = useRouter();
  const [trwa, setTrwa] = useState(false);
  const [blad, setBlad] = useState<string | null>(null);
  async function zdejmij() {
    setTrwa(true);
    setBlad(null);
    try {
      await apiFetch(`/listings/${id}/favorite`, { method: 'DELETE' });
      router.refresh();
    } catch (e) {
      if (e instanceof ApiRequestError && e.status === 401) router.push('/logowanie');
      else setBlad('Nie udało się usunąć. Spróbuj ponownie.');
    } finally {
      setTrwa(false);
    }
  }
  return (
    <>
      {blad ? (
        <span className="mj-st zle" role="alert">
          {blad}
        </span>
      ) : null}
      <button
        className="vbtn obrys"
        type="button"
        disabled={trwa}
        aria-label={`Usuń z ulubionych: ${tytul}`}
        onClick={() => void zdejmij()}
      >
        <Ico n="x" />
        Usuń
      </button>
    </>
  );
}
