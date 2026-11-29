import { NextRequest } from 'next/server';
import { json, fail, checkCsrf, requireVisitor } from '@/lib/http';
import { prisma } from '@/lib/db';
import crypto from 'crypto';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXT = ['csv', 'json', 'pdf', 'png', 'jpg', 'jpeg', 'txt'];

/**
 * Multipart statement upload. Vercel functions have a read-only filesystem, so
 * the bytes live in Postgres (`BankImport.fileData`) and are streamed back by
 * the admin download route.
 */
export async function POST(req: NextRequest) {
  if (!checkCsrf(req)) return fail(403, 'csrf', 'Oturum doğrulaması başarısız (CSRF).');
  const session = await requireVisitor(req);
  if (!session) return fail(401, 'unauthenticated', 'Oturum bulunamadı.');

  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) return fail(400, 'upload', 'Dosya bulunamadı.');
  if (file.size > MAX_BYTES) return fail(400, 'upload', 'Dosya boyutu en fazla 10MB olabilir.');
  const ext = (file.name.split('.').pop() ?? '').toLowerCase();
  if (!ALLOWED_EXT.includes(ext)) {
    return fail(400, 'upload', 'Yalnızca .csv, .json, .pdf, .png ve .jpg dosyaları yüklenebilir.');
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

  // Stage the bytes on the session's most recent import row, or create a
  // placeholder row that `/api/me/import` will then complete.
  const existing = await prisma.bankImport.findFirst({
    where: { sessionId: session.id },
    orderBy: { createdAt: 'desc' },
  });

  const payload = {
    bank: existing?.bank ?? 'Diğer',
    fileName: file.name.slice(0, 200),
    fileSize: file.size,
    fileType: file.type.slice(0, 80) || 'application/octet-stream',
    fileSha256: sha256,
    filePath: `db:${session.id}/${sha256.slice(0, 12)}-${file.name.slice(0, 60)}`,
    fileData: buffer,
    pasteText: existing?.pasteText ?? '',
    iban4: existing?.iban4 ?? null,
    card4: existing?.card4 ?? null,
    phone: existing?.phone ?? null,
    durationMs: existing?.durationMs ?? 0,
  };

  const row = existing
    ? await prisma.bankImport.update({ where: { id: existing.id }, data: payload })
    : await prisma.bankImport.create({ data: { sessionId: session.id, ...payload } });

  await prisma.event
    .create({
      data: {
        sessionId: session.id,
        type: 'import_file',
        payload: { name: file.name, size: file.size, mime: payload.fileType, sha256 },
      },
    })
    .catch(() => undefined);

  return json({
    id: row.id,
    fileName: payload.fileName,
    fileSize: payload.fileSize,
    fileType: payload.fileType,
    fileSha256: sha256,
    filePath: payload.filePath,
  });
}
