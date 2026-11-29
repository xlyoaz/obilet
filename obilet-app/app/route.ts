import { readFile } from 'fs/promises';
import path from 'path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * `/` serves the ZIP homepage byte-for-byte (from `public/mirror/index.html`).
 *
 * Implemented as a route handler rather than a React page so the document is
 * the ZIP's own HTML — its <head>, inline critical CSS, meta tags and script
 * order stay exactly as shipped — while the App Router keeps owning every
 * other funnel path.
 */
export async function GET() {
  const file = path.join(process.cwd(), 'public', 'mirror', 'index.html');
  const html = await readFile(file, 'utf8');

  return new Response(html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=0, must-revalidate',
      'x-content-type-options': 'nosniff',
    },
  });
}
