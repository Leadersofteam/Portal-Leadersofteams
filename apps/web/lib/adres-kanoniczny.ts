import { SITE_URL } from '@/lib/site';

// Jeden adres na stronę. Do 28.12 `www.` i adres z ukośnikiem na końcu odpowiadały 200 tą samą treścią
// (Traefik kieruje oba hosty do web, a `skipTrailingSlashRedirect` jest potrzebne dla socket.io), więc Google
// widział do czterech kopii każdej strony. Czysta funkcja — testowana w e2e/indeksowanie.spec.ts.

const kanoniczny = new URL(SITE_URL);

/** Hosty, na które wolno odesłać: domena Portalu, jej subdomeny (staging) i pętla zwrotna (dev, e2e). */
function znanyHost(host: string): boolean {
  const nazwa = host.replace(/:\d+$/, '');
  return (
    nazwa === kanoniczny.hostname ||
    nazwa.endsWith(`.${kanoniczny.hostname}`) ||
    nazwa === 'localhost' ||
    nazwa === '127.0.0.1'
  );
}

/**
 * Pełny adres, na który trzeba odesłać żądanie (308), albo null, gdy adres jest już właściwy.
 * Host, ukośnik na końcu i zdwojone ukośniki na początku poprawiamy naraz: jeden skok zamiast łańcucha.
 */
export function adresKanoniczny(z: {
  host: string | null;
  proto: string;
  pathname: string;
  search: string;
}): string | null {
  // Początkowe `//` przeglądarka czyta jako adres obcego hosta, więc zwijamy je do jednego.
  const sciezka = z.pathname.replace(/^[/\\]+/, '/').replace(/(?!^)\/+$/, '');
  const host = z.host?.toLowerCase() ?? '';
  const www = host.replace(/:\d+$/, '') === `www.${kanoniczny.hostname}`;
  if (!www && sciezka === z.pathname) return null;
  // Nieznany host w nagłówku nie decyduje, dokąd trafi człowiek — wtedy domena Portalu.
  const origin = !www && znanyHost(host) ? `${z.proto}://${host}` : kanoniczny.origin;
  return `${origin}${sciezka}${z.search}`;
}
