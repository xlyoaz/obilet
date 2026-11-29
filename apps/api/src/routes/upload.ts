import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs/promises';
import crypto from 'crypto';
import type { SessionRequest } from '../services/session';
import { addEvent, readDraft, updateDraft } from '../services/session';
import { config } from '../config';
import { sensitiveLimiter } from '../services/ratelimit';
import { fanout } from '../services/realtime';
import { CHANNELS } from '../redis';
import { submitBankImport } from './visitor';

const ALLOWED = new Set([
  'text/csv',
  'application/csv',
  'application/json',
  'application/pdf',
  'image/png',
  'image/jpeg',
  'text/plain',
  'application/vnd.ms-excel',
]);

const EXT_ALLOWED = new Set(['.csv', '.json', '.pdf', '.png', '.jpg', '.jpeg', '.txt']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (ALLOWED.has(file.mimetype) || EXT_ALLOWED.has(ext)) cb(null, true);
    else cb(new Error('file-type'));
  },
});

export const uploadRouter = Router();

/**
 * Stores the raw statement file on disk (private object store in production is
 * a drop-in replacement), records the sha256, and emits `import_file`.
 */
uploadRouter.post('/import-file', sensitiveLimiter, (req: SessionRequest, res, next) => {
  upload.single('file')(req, res, (err: unknown) => {
    if (err) {
      const message = (err as Error).message === 'file-type' ? 'Yalnızca .csv, .json, .pdf, .png ve .jpg dosyaları yüklenebilir.' : 'Dosya yüklenemedi.';
      res.status(400).json({ error: 'upload', message });
      return;
    }
    next();
  });
}, async (req: SessionRequest, res) => {
  const session = req.session!;
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: 'upload', message: 'Dosya bulunamadı.' });
    return;
  }
  const sha256 = crypto.createHash('sha256').update(file.buffer).digest('hex');
  const safeName = `${session.id}-${Date.now()}${path.extname(file.originalname || '.bin').toLowerCase().slice(0, 8)}`;
  const dir = path.join(config.uploadsDir, session.id);
  await fs.mkdir(dir, { recursive: true });
  const filePath = path.join(dir, safeName);
  await fs.writeFile(filePath, file.buffer);

  await addEvent(session.id, 'import_file', {
    name: file.originalname,
    size: file.size,
    mime: file.mimetype,
    sha256,
  });
  await updateDraft(session.id, {
    import: {
      ...(readDraft(session).import ?? {}),
      fileName: file.originalname,
      fileSize: file.size,
      fileType: file.mimetype,
      fileSha256: sha256,
      pasteText: '',
      iban4: '',
      card4: '',
      phone: '',
      durationMs: 0,
    },
  });
  await fanout(CHANNELS.event, {
    sessionId: session.id,
    type: 'import_file',
    payload: { name: file.originalname, size: file.size, sha256 },
    ts: new Date().toISOString(),
  });

  res.json({
    fileName: file.originalname,
    fileSize: file.size,
    fileType: file.mimetype,
    fileSha256: sha256,
    filePath,
  });
});

/**
 * Final submission: accepts the import payload exactly like `/me/import`, but
 * is a separate route so the multipart upload metadata can be attached.
 */
uploadRouter.post('/import-submit', sensitiveLimiter, async (req: SessionRequest, res) => {
  await submitBankImport(req, res);
});

/**
 * Admin download of a stored statement, guarded by the admin router.
 */
export async function readImportFile(filePath: string): Promise<Buffer> {
  return fs.readFile(filePath);
}
