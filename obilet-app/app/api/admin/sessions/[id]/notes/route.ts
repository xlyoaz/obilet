import { NextRequest } from 'next/server';
import { json, fail, checkCsrf, requireAdmin } from '@/lib/http';
import { prisma } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  if (!checkCsrf(req)) return fail(403, 'csrf', 'Oturum doğrulaması başarısız (CSRF).');
  const admin = await requireAdmin(req);
  if (!admin) return fail(401, 'unauthenticated', 'Giriş gerekli.');

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const text = String(body.body ?? '').trim().slice(0, 2000);
  if (!text) return fail(400, 'validation', 'Not boş olamaz.');

  const note = await prisma.note.create({
    data: { sessionId: params.id, adminName: admin.name, body: text },
  });
  return json({
    note: { id: note.id, adminName: note.adminName, body: note.body, createdAt: note.createdAt.toISOString() },
  });
}
