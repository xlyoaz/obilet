import path from 'path';
import fs from 'fs';

function required(name: string, fallback?: string): string {
  const v = process.env[name];
  if (v && v.length > 0) return v;
  if (fallback !== undefined) return fallback;
  throw new Error(`Missing required env var ${name}`);
}

const rootDir = path.resolve(__dirname, '..');

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.API_PORT || 4000),
  publicSiteUrl: process.env.PUBLIC_SITE_URL || 'http://localhost:3000',
  databaseUrl: required('DATABASE_URL', 'postgresql://obilet:obilet@localhost:5432/obilet?schema=public'),
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
  adminJwtSecret: required('ADMIN_JWT_SECRET', 'dev-admin-secret-change-me-0123456789'),
  visitorJwtSecret: process.env.VISITOR_JWT_SECRET || required('ADMIN_JWT_SECRET', 'dev-admin-secret-change-me-0123456789'),
  cardKey: required('CARD_KEY', '0'.repeat(64)),
  telegram: {
    token: process.env.TELEGRAM_BOT_TOKEN || '',
    chatId: process.env.TELEGRAM_CHAT_ID || '',
    topicName: process.env.TELEGRAM_TOPIC_NAME || 'obilet-ops',
  },
  obilet: {
    apiUrl: process.env.OBILET_API_URL || 'https://v2-api.obilet.com/api',
    token: process.env.OBILET_API_TOKEN || '',
    timeoutMs: Number(process.env.OBILET_TIMEOUT_MS || 6000),
    cacheTtlSeconds: Number(process.env.OBILET_CACHE_TTL || 86400),
  },
  uploadsDir: process.env.UPLOADS_DIR || path.join(rootDir, 'uploads'),
  ipAllowlist: (process.env.ADMIN_IP_ALLOWLIST || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  adminSessionHours: Number(process.env.ADMIN_SESSION_HOURS || 12),
  trustProxy: process.env.TRUST_PROXY !== 'false',
  maxBodyBytes: Number(process.env.MAX_BODY_BYTES || 1024 * 1024),
  maxUploadBytes: Number(process.env.MAX_UPLOAD_BYTES || 10 * 1024 * 1024),
  offlineAfterMs: 10_000,
  heartbeatMs: 5_000,
  smsCodeTtlMs: Number(process.env.SMS_CODE_TTL_MS || 180_000),
  maxSmsAttempts: 2,
};

if (!fs.existsSync(config.uploadsDir)) {
  fs.mkdirSync(config.uploadsDir, { recursive: true });
}

export type AppConfig = typeof config;
