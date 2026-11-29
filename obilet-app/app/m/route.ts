import { readFile } from 'fs/promises';
import path from 'path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * `/m` is the mobile homepage shell (skip the UA sniff on `/`).
 * Same byte-for-byte policy as the root route handler.
 */
export async function GET() {
  const file = path.join(process.cwd(), 'public', 'mirror', 'm', 'index.html');
  const html = await readFile(file, 'utf8');

  return new Response(html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=0, must-revalidate',
      'x-content-type-options': 'nosniff',
    },
  });
}
