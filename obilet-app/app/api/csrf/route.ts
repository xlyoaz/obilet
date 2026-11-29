import { NextResponse } from 'next/server';
import { newCsrfToken } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Issues the double-submit CSRF pair. The SAME token goes into the readable
 * cookie and the response body, so the client can echo it in `x-csrf-token`.
 */
export async function GET() {
  const token = newCsrfToken();
  const response = NextResponse.json({ token });
  response.headers.set('cache-control', 'no-store');
  response.cookies.set('ob_csrf', token, {
    httpOnly: false,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 12 * 60 * 60,
  });
  return response;
}
