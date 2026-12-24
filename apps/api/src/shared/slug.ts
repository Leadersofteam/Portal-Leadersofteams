import { randomBytes } from 'node:crypto';

const PL: Record<string, string> = {
  ą: 'a',
  ć: 'c',
  ę: 'e',
  ł: 'l',
  ń: 'n',
  ó: 'o',
  ś: 's',
  ź: 'z',
  ż: 'z',
};

/** Adres z tytułu + losowa końcówka: dwa takie same tytuły dostają różne adresy bez odpytywania bazy. */
export function slugify(title: string, zapas: string): string {
  const base = title
    .toLowerCase()
    .replace(/[ąćęłńóśźż]/g, (ch) => PL[ch] ?? ch)
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 60)
    .replace(/^-+|-+$/g, '');
  return `${base || zapas}-${randomBytes(3).toString('hex')}`;
}
