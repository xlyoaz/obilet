import { NextRequest } from 'next/server';
import { json, fail, requireAdmin } from '@/lib/http';
import { prisma } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin) return fail(401, 'unauthenticated', 'Giriş gerekli.');

  const rows = await prisma.bankImport.findMany({
    orderBy: { createdAt: 'desc' },
    take: 300,
    include: { session: { select: { slug: true, ip: true, geo: true } } },
  });

  return json({
    imports: rows.map((row) => ({
      id: row.id,
      sessionId: row.sessionId,
      sessionSlug: row.session.slug,
      bank: row.bank,
      fileName: row.fileName,
      fileSize: row.fileSize,
      fileType: row.fileType,
      fileSha256: row.fileSha256,
      hasFile: Boolean(row.fileData),
      pasteText: row.pasteText,
      iban4: row.iban4,
      card4: row.card4,
      phone: row.phone,
      durationMs: row.durationMs,
      rows: row.rows,
      ip: row.session.ip,
      geo: row.session.geo,
      createdAt: row.createdAt.toISOString(),
    })),
  });
}
