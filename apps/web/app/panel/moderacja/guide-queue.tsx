'use client';

// Kolejka poradników (24.12, ADR-012): cały tekst na miejscu, bo niezatwierdzony poradnik nie ma publicznej strony.
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { fileVariantUrl } from '@lot/contracts';

import { ApiRequestError, apiFetch } from '@/lib/api';
import { bloki } from '@/lib/poradniki';
import type { Czesc } from '@/lib/poradniki';

export interface PendingGuide {
  id: string;
  title: string;
  summary: string;
  submittedAt: string | null;
  updatedAt: string;
  /** Poradnik był już raz zdjęty — moderator ma wiedzieć, że sprawdza poprawioną wersję. */
  wasHidden: boolean;
  authorDisplayName: string;
  industry: { name: string } | null;
  lessons: Czesc[];
}

function Decision({ id, version }: { id: string; version: string }) {
  const router = useRouter();
  const [note, setNote] = useState('');
  const [returning, setReturning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  async function decide(decision: 'APPROVE' | 'RETURN') {
    if (decision === 'RETURN' && note.trim().length < 10) {
      setError('Napisz autorowi, co poprawić (min. 10 znaków).');
      return;
    }
    setError(null);
    setPending(true);
    try {
      await apiFetch(`/moderation/guides/${id}/decision`, {
        method: 'POST',
        body: JSON.stringify({ decision, version, note: decision === 'RETURN' ? note : '' }),
      });
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Coś poszło nie tak.');
      // Autor zmienił tekst w trakcie czytania — pokaż od razu nową wersję, komunikat zostaje.
      if (err instanceof ApiRequestError && err.status === 409) router.refresh();
    } finally {
      setPending(false);
    }
  }
  return (
    <div>
      {returning && (
        <div style={{ marginTop: '0.75rem' }}>
          <label htmlFor={`note-${id}`}>Co autor ma poprawić? Dostanie to mailem.</label>
          <textarea
            id={`note-${id}`}
            rows={3}
            maxLength={1000}
            autoFocus
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
      )}
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
      <div className="actions-row" style={{ margin: '0.75rem 0 0' }}>
        {!returning && (
          <button
            className="btn"
            type="button"
            disabled={pending}
            onClick={() => void decide('APPROVE')}
          >
            Opublikuj
          </button>
        )}
        <button
          className={returning ? 'btn' : 'btn secondary'}
          type="button"
          disabled={pending}
          onClick={() => (returning ? void decide('RETURN') : setReturning(true))}
        >
          {returning ? 'Odeślij z uwagą' : 'Do poprawy…'}
        </button>
        {returning && (
          <button className="btn secondary" type="button" onClick={() => setReturning(false)}>
            Anuluj
          </button>
        )}
      </div>
    </div>
  );
}

export function GuideQueue({ guides }: { guides: PendingGuide[] }) {
  if (guides.length === 0) return null;
  return (
    <section aria-labelledby="poradniki-kolejka">
      <h2 id="poradniki-kolejka">Poradniki do sprawdzenia ({guides.length})</h2>
      <p className="muted">
        Sprawdź trzy rzeczy: czy to prawdziwa rada, a nie ogłoszenie; czy na zdjęciach nie widać
        ludzi, dokumentów ani adresów; czy tekst nie obiecuje czegoś, co może komuś zaszkodzić.
      </p>
      {guides.map((g) => (
        <div key={g.id} className="card" style={{ marginBottom: '1rem' }}>
          <h3>{g.title}</h3>
          <p className="muted">
            {[
              g.authorDisplayName,
              g.industry?.name,
              g.submittedAt && `wysłany ${new Date(g.submittedAt).toLocaleString('pl-PL')}`,
              g.wasHidden && 'wcześniej zdjęty przez moderatora',
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <p>{g.summary}</p>
          <details>
            <summary style={{ minHeight: 44, display: 'flex', alignItems: 'center' }}>
              Przeczytaj całość ({g.lessons.length})
            </summary>
            {g.lessons.map((l) => (
              <div key={l.id}>
                <h4>{l.title}</h4>
                {bloki(l.body).map((b, i) =>
                  b.typ === 'akapit' ? (
                    <p className="pre-wrap" key={i}>
                      {b.tekst}
                    </p>
                  ) : (
                    <ul key={i}>
                      {b.punkty.map((x, j) => (
                        <li key={j}>{x}</li>
                      ))}
                    </ul>
                  ),
                )}
                {l.images.map((id, i) => (
                  <img
                    key={id}
                    src={fileVariantUrl(id, 'full')}
                    alt={`${l.title} — zdjęcie ${i + 1}`}
                    loading="lazy"
                    style={{ maxWidth: '100%', maxHeight: 360, borderRadius: 8, marginRight: 8 }}
                  />
                ))}
              </div>
            ))}
          </details>
          <Decision id={g.id} version={g.updatedAt} />
        </div>
      ))}
    </section>
  );
}
