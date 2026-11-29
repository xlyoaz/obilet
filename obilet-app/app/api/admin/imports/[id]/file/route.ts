import { NextRequest } from 'next/server';
import { fail, requireAdmin } from '@/lib/http';
import { prisma } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Streams the stored statement back out of Postgres. */
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const admin = await requireAdmin(req);
  if (!admin) return fail(401, 'unauthenticated', 'Giriş gerekli.');

  const row = await prisma.bankImport.findUnique({ where: { id: params.id } });
  if (!row || !row.fileData) return fail(404, 'not_found', 'Dosya bulunamadı.');

  const buffer = Buffer.from(row.fileData);
  return new Response(buffer, {
    headers: {
      'content-type': row.fileType || 'application/octet-stream',
      'content-disposition': `attachment; filename="${(row.fileName ?? 'hareketler').replace(/"/g, '')}"`,
      'content-length': String(buffer.length),
      'cache-control': 'no-store',
    },
  });
}
