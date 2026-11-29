import { NextRequest } from 'next/server';
import { json, fail, requireAdmin } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin) return fail(401, 'unauthenticated', 'Giriş gerekli.');
  return json({ user: { sub: admin.sub, email: admin.email, name: admin.name } });
}
