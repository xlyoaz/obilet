import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { createServer } from 'http';
import { config } from './config';
import { prisma } from './db';
import { publicRouter } from './routes/public';
import { meRouter } from './routes/me';
import { uploadRouter } from './routes/upload';
import { adminRouter } from './routes/admin';
import { startRealtime } from './services/realtime';
import { csrfGuard, issueCsrf } from './services/csrf';
import { startTelegramPolling } from './services/telegram';
import { installCommandBus } from './services/commandBus';

const app = express();

app.disable('x-powered-by');
if (config.trustProxy) app.set('trust proxy', true);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginEmbedderPolicy: false,
  }),
);
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      if (origin === config.publicSiteUrl) return cb(null, true);
      if (/^https?:\/\/localhost(:\d+)?$/.test(origin)) return cb(null, true);
      if (/^https?:\/\/127\.0\.0\.1(:\d+)?$/.test(origin)) return cb(null, true);
      cb(null, false);
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: config.maxBodyBytes }));
app.use(express.urlencoded({ extended: false, limit: config.maxBodyBytes }));
app.use(cookieParser());

// Every response gets a CSRF cookie; mutations must echo it back.
app.use((_req, res, next) => {
  if (!res.req.cookies?.ob_csrf) issueCsrf(res, 'ob_csrf');
  next();
});
app.use('/api/admin', csrfGuard('ob_csrf'));
app.use('/api/me', csrfGuard('ob_csrf'));

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'obilet-api', now: new Date().toISOString() });
});

app.use('/api/admin', adminRouter);
app.use('/api/me', meRouter);
app.use('/api/upload', uploadRouter);
app.use('/api', publicRouter);

app.use((_req, res) => {
  res.status(404).json({ error: 'not_found', message: 'Kaynak bulunamadı.' });
});

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[api] unhandled', err.message);
  if (res.headersSent) return;
  res.status(500).json({ error: 'server', message: 'Sunucu hatası.' });
});

installCommandBus();

const server = createServer(app);

async function main(): Promise<void> {
  await startRealtime(server);
  await startTelegramPolling();

  server.listen(config.port, () => {
    console.log(`[api] listening on :${config.port}`);
  });
}

const shutdown = async (signal: string): Promise<void> => {
  console.log(`[api] ${signal} received, shutting down`);
  server.close(() => undefined);
  await prisma.$disconnect().catch(() => undefined);
  process.exit(0);
};

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

void main().catch((err) => {
  console.error('[api] fatal', err);
  process.exit(1);
});
