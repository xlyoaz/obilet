import { NextResponse, type NextRequest } from 'next/server';

/**
 * obilet's URL shape for the journey list is
 *
 *     /seferler/<originId>-<destinationId>/<yyyy-mm-dd>
 *
 * and the mirror keeps that shape on the wire so links, the back stack and
 * shared URLs look like the real site. Mobile User-Agents are rewritten to the
 * static mobile list (which renders obilet's own mobile markup); everyone else
 * is rewritten to the React funnel page, which takes `o`, `d` and `date`.
 */

const MOBILE_UA = /Android|iPhone|iPod|iPad|Mobile|Opera Mini|IEMobile|Windows Phone/i;

const JOURNEY_PATH = /^\/seferler\/(\d+)-(\d+)\/(\d{4}-\d{2}-\d{2})\/?$/;

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isMobile = MOBILE_UA.test(request.headers.get('user-agent') || '');

  const journey = JOURNEY_PATH.exec(pathname);
  if (journey) {
    const url = request.nextUrl.clone();
    const params = new URLSearchParams(search);
    params.set('o', journey[1]);
    params.set('d', journey[2]);
    params.set('date', journey[3]);
    url.pathname = isMobile ? '/mirror/seferler.html' : '/seferler';
    url.search = '?' + params.toString();
    return NextResponse.rewrite(url);
  }

  if (pathname === '/seferler' || pathname === '/seferler/') {
    if (!isMobile) return NextResponse.next();
    const url = request.nextUrl.clone();
    url.pathname = '/mirror/seferler.html';
    return NextResponse.rewrite(url);
  }

  // The mobile homepage lives at `/`. A desktop visitor who types `/m` should
  // land on the desktop homepage instead of the mobile shell.
  if (pathname === '/m' || pathname === '/m/') {
    if (!isMobile) return NextResponse.redirect(new URL('/' + search, request.url));
    const url = request.nextUrl.clone();
    url.pathname = '/mirror/m/index.html';
    return NextResponse.rewrite(url);
  }

  if (pathname === '/') {
    if (!isMobile) return NextResponse.next();
    const url = request.nextUrl.clone();
    url.pathname = '/mirror/m/index.html';
    return NextResponse.rewrite(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/m', '/seferler', '/seferler/:path*'],
};
