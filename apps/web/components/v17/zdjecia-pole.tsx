'use client';

// Miniatury z dodawaniem i usuwaniem — wspólne dla zlecenia i poradnika.
import type { ReactNode } from 'react';

import { fileVariantUrl } from '@lot/contracts';

import type { useImageUpload } from '@/lib/use-image-upload';

import { Ico } from './ico';

export function ZdjeciaPole({
  upload,
  opis,
  children,
}: {
  upload: ReturnType<typeof useImageUpload>;
  /** Nazwa pola dla czytnika ekranu (ukryty input). */
  opis: string;
  /** Zdanie pomocnicze pod polem. */
  children: ReactNode;
}) {
  return (
    <div className={upload.error ? 'pf zle' : 'pf'}>
      <span className="et">
        Zdjęcia
        <small>
          opcjonalnie, {upload.images.length} z {upload.max}
        </small>
      </span>
      <div className="miniatury" style={{ marginTop: 0 }}>
        {upload.images.map((z, i) => (
          <span className="mini" key={z.fileId}>
            <img src={fileVariantUrl(z.fileId, 'thumb')} alt={z.name} />
            <button
              type="button"
              aria-label={`Usuń zdjęcie ${i + 1}`}
              onClick={() => upload.remove(z.fileId)}
            >
              <Ico n="x" zwykla />
            </button>
          </span>
        ))}
        {upload.full ? null : (
          <button
            className="mini dodaj"
            type="button"
            aria-label="Dodaj zdjęcia"
            disabled={upload.uploading}
            onClick={() => upload.inputRef.current?.click()}
          >
            <Ico n={upload.uploading ? 'hourglass-medium' : 'plus'} zwykla />
          </button>
        )}
      </div>
      <input
        ref={upload.inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        aria-label={opis}
        onChange={(e) => void upload.onPick(e)}
      />
      {upload.error ? (
        <span className="err" role="alert">
          <Ico n="warning-circle" />
          {upload.error}
        </span>
      ) : null}
      <span className="pom">{children}</span>
    </div>
  );
}
