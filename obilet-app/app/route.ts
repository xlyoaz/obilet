import { readFile } from 'fs/promises';
import path from 'path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MOBILE_UA = /Android|iPhone|iPod|iPad|Mobile|Opera Mini|IEMobile|Windows Phone/i;

/**
 * `/` serves the ZIP homepage byte-for-byte — the mobile mirror
 * (`public/mirror/m/index.html`) for phones/tablets and the desktop ZIP
 * (`public/mirror/index.html`) otherwise.
 *
 * Implemented as a route handler rather than a React page so the document is
 * the ZIP's own HTML — its <head>, inline critical CSS, meta tags and script
 * order stay exactly as shipped — while the App Router keeps owning every
 * other funnel path.
 */
export async function GET(request: Request) {
  const ua = request.headers.get('user-agent') || '';
  const isMobile = MOBILE_UA.test(ua);

  const file = path.join(
    process.cwd(),
    'public',
    'mirror',
    ...(isMobile ? ['m', 'index.html'] : ['index.html']),
  );
  const html = await readFile(file, 'utf8');

  return new Response(html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'private, max-age=0, must-revalidate',
      vary: 'User-Agent',
      'x-content-type-options': 'nosniff',
    },
  });
}
