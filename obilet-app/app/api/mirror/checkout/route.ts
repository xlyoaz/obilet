import { NextRequest } from 'next/server';
import { json, fail, checkCsrf, createSession, setVisitorCookie } from '@/lib/http';
import { prisma } from '@/lib/db';
import { mergeDraft } from '@/lib/session';
import { openSession } from '@/lib/funnel';
import { setStep, addEvent } from '@/lib/http';
import type { TripDto } from '@/lib/shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Hands the ZIP funnel over to the .NET-style checkout screens.
 *
 * The visitor already picked a journey and seats inside `/mirror/sefer.html`.
 * This creates (or reuses) the session, stores the trip + seats in the draft,
 * and returns the route to continue on, so the card / bank / SMS / 3DS screens
 * operate on exactly the selection made in the mirror.
 */
export async function POST(req: NextRequest) {
  if (!checkCsrf(req)) return fail(403, 'csrf', 'Oturum doğrulaması başarısız (CSRF).');

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const seats = Array.isArray(body.seats)
    ? body.seats.map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 4)
    : [];
  const amount = Number(String(body.amount ?? '').replace(/\./g, '').replace(',', '.')) || 0;
  const originName = String(body.originName ?? '').slice(0, 80);
  const destName = String(body.destName ?? '').slice(0, 80);
  const date = String(body.date ?? '').slice(0, 10);
  const partnerName = String(body.partnerName ?? '').slice(0, 120);

  // Reuse the visitor's session when the mirror was opened from the React site.
  const existingToken = req.cookies.get('ob_vid')?.value;
  let sessionId: string | null = null;
  if (existingToken) {
    const { verifyVisitor } = await import('@/lib/auth');
    sessionId = verifyVisitor(existingToken)?.sid ?? null;
  }

  let token: string;
  let session;
  if (sessionId) {
    const found = await prisma.session.findUnique({ where: { id: sessionId } });
    if (!found) sessionId = null;
    else session = found;
  }

  if (!session) {
    const created = await createSession(req, '/mirror/sefer.html', req.headers.get('referer'));
    session = created.session;
    token = created.token;
    void openSession(session.id).catch(() => undefined);
  } else {
    const { signVisitor } = await import('@/lib/auth');
    token = signVisitor(session);
  }

  // Rebuild a TripDto-shaped payload so the React summary screens have context.
  const draft = mergeDraft(session.draft, {
    seats,
    trip: {
      id: String(body.journeyId ?? `mirror-${session.id}`),
      source: 'live',
      operator: {
        id: partnerName || 'obilet',
        name: partnerName || 'Obilet',
        slug: 'obilet',
        logo: '',
        rating: 4.5,
        amenities: [],
        layout: '2+2',
      },
      origin: { id: originName, name: originName || 'Kalkış', station: originName || 'Otogar' },
      destination: { id: destName, name: destName || 'Varış', station: destName || 'Otogar' },
      departureAt: date ? `${date}T00:00:00.000Z` : new Date().toISOString(),
      arrivalAt: date ? `${date}T00:00:00.000Z` : new Date().toISOString(),
      durationMinutes: 0,
      price: seats.length > 0 && amount > 0 ? Math.round((amount / seats.length) * 100) / 100 : amount,
      totalSeats: 46,
      availableSeats: 46 - seats.length,
      soldSeats: [],
      femaleSeats: [],
      busType: '2+2',
      services: [],
    } as unknown as TripDto,
    passengers: null,
    card: null,
    bank: { stage: 'select', bank: null },
    import: null,
    banner: null,
  });

  await prisma.session.update({
    where: { id: session.id },
    data: { draft: draft as never, attempts: 0, otpAttempt: 0, otpCode: null },
  });
  await setStep(session.id, 'PAYMENT', 'mirror-checkout');
  await addEvent(session.id, 'mirror_checkout', { seats, amount, partnerName });

  const response = json({ ok: true, sessionId: session.id, seats, amount, next: '/odeme' });
  setVisitorCookie(response, token);
  return response;
}
