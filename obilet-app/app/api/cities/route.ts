import { NextRequest } from 'next/server';
import { json, fail } from '@/lib/http';
import { listCities } from '@/lib/trips';
import { messages } from '@/lib/shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q') ?? '';
  if (q.length > 40) return fail(400, 'validation', messages.validation.cityUnknown);
  const cities = await listCities(q, 12);
  return json({ cities });
}
