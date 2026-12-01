'use client';

// Formularz nowej grupy (makieta spolecznosc.js: grupaNowa). To samo POST /groups co stary formularz.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { FormEvent } from 'react';

import { ApiRequestError, apiFetch } from '@/lib/api';

import { Pole } from './formy';
import { Ico } from './ico';

export function NowaGrupa({ branze }: { branze: Array<{ id: string; name: string }> }) {
  const router = useRouter();
  const [bladNazwy, setBladNazwy] = useState<string | null>(null);
  const [blad, setBlad] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get('name') ?? '').trim();
    const description = String(f.get('description') ?? '').trim();
    const industryId = String(f.get('industryId') ?? '');
    if (name.length < 3) {
      setBladNazwy('Nazwa: min. 3 znaki');
      setBlad('Popraw zaznaczone pole.');
      return;
    }
    setBladNazwy(null);
    setBlad(null);
    setPending(true);
    try {
      const created = await apiFetch<{ id: string }>('/groups', {
        method: 'POST',
        body: JSON.stringify({
          name,
          type: f.get('type'),
          ...(description ? { description } : {}),
          ...(industryId ? { industryId } : {}),
        }),
      });
      router.push(`/grupy/${created.id}`);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 401) {
        router.push('/logowanie');
        return;
      }
      // Komunikaty serwera (np. bramka poziomu 2) pokazujemy bez tłumaczenia — jedna wersja zasady.
      setBlad(
        err instanceof ApiRequestError && err.status < 500
          ? err.message
          : 'To po naszej stronie — wpisane dane zostają w formularzu.',
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      {blad ? (
        <div className="sp-blad" role="alert">
          <Ico n="warning-circle" />
          <span>
            <b>Nie założyliśmy grupy.</b> {blad}
          </span>
        </div>
      ) : null}
      <form noValidate onSubmit={onSubmit}>
        <div className="fs">
          <Pole id="n" etykieta="Nazwa grupy" licznik="od 3 do 120 znaków" blad={bladNazwy}>
            <input
              id="n"
              name="name"
              maxLength={120}
              placeholder="np. Pompy ciepła w modernizacjach"
              aria-invalid={bladNazwy ? true : undefined}
              aria-describedby={bladNazwy ? 'n-e' : undefined}
            />
          </Pole>
          <Pole id="o" etykieta="Opis" licznik="opcjonalnie, do 2000 znaków">
            <textarea
              id="o"
              name="description"
              rows={4}
              maxLength={2000}
              placeholder="Dla kogo jest grupa i o czym się w niej rozmawia"
            />
          </Pole>
          <Pole id="b" etykieta="Branża" licznik="opcjonalnie">
            <select id="b" name="industryId" defaultValue="">
              <option value="">Przekrojowa</option>
              {branze.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </select>
          </Pole>
          <div className="pf">
            <span className="et" id="kto">
              Kto może dołączyć
            </span>
            <div className="wyb-l" role="radiogroup" aria-labelledby="kto">
              <label>
                <input data-cel-ok type="radio" name="type" value="OPEN" defaultChecked />
                Otwarta<small>każdy dołącza od razu</small>
              </label>
              <label>
                <input data-cel-ok type="radio" name="type" value="MODERATED" />
                Moderowana<small>zatwierdzasz zgłoszenia</small>
              </label>
            </div>
          </div>
        </div>
        <div className="fm-pasek">
          <Link className="vbtn tekst" href="/grupy">
            Anuluj
          </Link>
          <span className="sp" />
          <button className="vbtn glowny" type="submit" disabled={pending}>
            {pending ? 'Zakładanie…' : 'Załóż grupę'}
          </button>
        </div>
      </form>
    </>
  );
}
