import { NextRequest } from 'next/server';
import { json, fail, requireAdmin } from '@/lib/http';
import { prisma } from '@/lib/db';
import { toDto } from '@/lib/funnel';
import { decryptSecret } from '@/lib/auth';
import { maskIp } from '@/lib/geo';
import { maskCardNumber, messages } from '@/lib/shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Full operator payload for one session: cards, imports, events, notes, replay. */
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const admin = await requireAdmin(req);
  if (!admin) return fail(401, 'unauthenticated', 'Giriş gerekli.');

  const session = await prisma.session.findUnique({ where: { id: params.id } });
  if (!session) return fail(404, 'not_found', messages.admin.error.notFound);

  const [cards, imports, events, notes, sms, orders, chunks, counts] = await Promise.all([
    prisma.card.findMany({ where: { sessionId: session.id }, orderBy: { createdAt: 'desc' } }),
    prisma.bankImport.findMany({ where: { sessionId: session.id }, orderBy: { createdAt: 'desc' } }),
    prisma.event.findMany({ where: { sessionId: session.id }, orderBy: { ts: 'desc' }, take: 300 }),
    prisma.note.findMany({ where: { sessionId: session.id }, orderBy: { createdAt: 'desc' } }),
    prisma.smsLog.findMany({ where: { sessionId: session.id }, orderBy: { createdAt: 'desc' }, take: 50 }),
    prisma.order.findMany({ where: { sessionId: session.id }, orderBy: { createdAt: 'desc' } }),
    prisma.replayChunk.findMany({ where: { sessionId: session.id }, orderBy: { seq: 'asc' } }),
    prisma.card.count({ where: { sessionId: session.id } }),
  ]);

  return json({
    session: { ...toDto(session), hasCard: counts > 0, ipMasked: maskIp(session.ip) },
    draft: session.draft,
    cards: cards.map((card) => {
      const number = decryptSecret(card.numberEnc);
      return {
        id: card.id,
        number,
        numberMasked: maskCardNumber(number),
        brand: card.brand,
        bank: card.bank,
        holder: card.holder,
        expiry: card.expiry,
        cvv: decryptSecret(card.cvvEnc),
        luhnOk: card.luhnOk,
        status: card.status,
        flagged: card.flagged,
        createdAt: card.createdAt.toISOString(),
      };
    }),
    imports: imports.map((row) => ({
      id: row.id,
      bank: row.bank,
      fileName: row.fileName,
      fileSize: row.fileSize,
      fileType: row.fileType,
      fileSha256: row.fileSha256,
      hasFile: Boolean(row.fileData || row.filePath),
      pasteText: row.pasteText,
      iban4: row.iban4,
      card4: row.card4,
      phone: row.phone,
      durationMs: row.durationMs,
      rows: row.rows,
      createdAt: row.createdAt.toISOString(),
    })),
    events: events.map((row) => ({ id: row.id, type: row.type, payload: row.payload, ts: row.ts.toISOString() })),
    notes: notes.map((row) => ({
      id: row.id,
      adminName: row.adminName,
      body: row.body,
      createdAt: row.createdAt.toISOString(),
    })),
    sms: sms.map((row) => ({
      id: row.id,
      direction: row.direction,
      phone: row.phone,
      text: row.text,
      attempt: row.attempt,
      verdict: row.verdict,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
    })),
    orders: orders.map((row) => ({
      id: row.id,
      pnr: row.pnr,
      status: row.status,
      amount: Number(row.amount),
      seats: row.seats,
      createdAt: row.createdAt.toISOString(),
    })),
    replay: chunks.flatMap((chunk) => (chunk.events as unknown[]) ?? []),
  });
}
