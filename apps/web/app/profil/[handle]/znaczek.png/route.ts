import { znaczekPng } from '@/lib/og';
import { wczytajZnaczek } from '@/lib/znaczek';

// PNG do stopki maila: Gmail i Outlook wycinają SVG.
export async function GET(req: Request, { params }: { params: Promise<{ handle: string }> }) {
  const z = await wczytajZnaczek((await params).handle);
  if (!z) {
    return new Response(null, {
      status: z === null ? 404 : 503,
      headers: { 'cache-control': z === null ? 'public, max-age=60' : 'no-store' },
    });
  }
  const motyw = new URL(req.url).searchParams.get('motyw') === 'ciemny' ? 'ciemny' : 'jasny';
  return znaczekPng(z, motyw);
}
