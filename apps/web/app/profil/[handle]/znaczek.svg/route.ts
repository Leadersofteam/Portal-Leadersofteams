import { ZNACZEK_CACHE, wczytajZnaczek, znaczekSvg } from '@/lib/znaczek';

// Znaczek Lidera na cudze strony. Leży poza `/v17`, bo middleware pomija adresy z rozszerzeniem.
export async function GET(req: Request, { params }: { params: Promise<{ handle: string }> }) {
  const z = await wczytajZnaczek((await params).handle);
  if (!z) {
    // 404 krótko w cache: Lider, który właśnie pokazał profil, nie ma czekać godziny na działający znaczek.
    return new Response(null, {
      status: z === null ? 404 : 503,
      headers: { 'cache-control': z === null ? 'public, max-age=60' : 'no-store' },
    });
  }
  const motyw = new URL(req.url).searchParams.get('motyw') === 'ciemny' ? 'ciemny' : 'jasny';
  return new Response(znaczekSvg(z, motyw), {
    headers: {
      'content-type': 'image/svg+xml; charset=utf-8',
      'cache-control': ZNACZEK_CACHE,
      // Obraz jest po to, żeby stał na obcych stronach — także tych z izolacją COEP.
      'cross-origin-resource-policy': 'cross-origin',
    },
  });
}
