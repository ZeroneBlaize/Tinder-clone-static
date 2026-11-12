import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import multer from 'multer';
import { env } from './config/env.js';
import type { StoreRepository } from './db/index.js';
import { apiLimiter } from './guardrails/rateLimiters.js';
import { createAiRouter } from './routes/ai.js';
import { createAuthRouter } from './routes/auth.js';
import { createInteractionsRouter } from './routes/interactions.js';
import { createProfilesRouter } from './routes/profiles.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveClientDistDir(): string | null {
  const candidates = [
    path.resolve(__dirname, '../../client/dist'),
    path.resolve(__dirname, '../../../client/dist'),
    path.resolve(process.cwd(), 'client/dist'),
    path.resolve(process.cwd(), '../client/dist'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, 'index.html'))) {
      return candidate;
    }
  }
  return null;
}

function resolvePublicMediaDir(): string | null {
  const candidates = [
    path.resolve(__dirname, '../../client/public/media'),
    path.resolve(__dirname, '../../../client/public/media'),
    path.resolve(process.cwd(), 'client/public/media'),
    path.resolve(process.cwd(), '../client/public/media'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

export function createApp(store: StoreRepository, uploadsDir?: string) {
  const app = express();
  app.set('trust proxy', 1);

  const resolvedUploadsDir =
    uploadsDir ?? path.resolve(process.cwd(), 'server', 'uploads');
  fs.mkdirSync(resolvedUploadsDir, { recursive: true });

  const allowedOrigins = new Set(
    [
      env.CLIENT_ORIGIN,
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      'http://localhost:8081',
      'http://127.0.0.1:8081',
      'http://localhost:19006',
      'http://127.0.0.1:19006',
      `http://localhost:${env.PORT}`,
      `http://127.0.0.1:${env.PORT}`,
      process.env.RENDER_EXTERNAL_URL,
      process.env.RAILWAY_PUBLIC_DOMAIN
        ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`
        : undefined,
    ].filter((value): value is string => Boolean(value)),
  );

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          mediaSrc: ["'self'", 'blob:'],
          connectSrc: ["'self'"],
          frameAncestors: ["'none'"],
        },
      },
    }),
  );

  app.use(
    cors((req, callback) => {
      const origin = req.header('Origin');
      if (!origin) {
        callback(null, { origin: true, credentials: true });
        return;
      }
      const forwardedHost = req.header('x-forwarded-host') ?? req.header('host');
      const forwardedProto = req.header('x-forwarded-proto') ?? req.protocol;
      const sameOriginUrl = forwardedHost ? `${forwardedProto}://${forwardedHost}` : null;

      if (allowedOrigins.has(origin) || (sameOriginUrl && origin === sameOriginUrl)) {
        callback(null, { origin: true, credentials: true });
        return;
      }
      callback(new Error('Origin not allowed by CORS policy.'));
    }),
  );

  app.use(express.json({ limit: '1mb' }));
  app.use('/api', apiLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'kindred-api',
      storage: env.MONGODB_URI ? 'mongodb' : 'sqlite',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/uploads', express.static(resolvedUploadsDir));
  const publicMediaDir = resolvePublicMediaDir();
  if (publicMediaDir) {
    app.use('/media', express.static(publicMediaDir));
  }
  app.use('/api/auth', createAuthRouter(store));
  app.use('/api/profiles', createProfilesRouter(store, resolvedUploadsDir));
  app.use('/api/interactions', createInteractionsRouter(store));
  app.use('/api/ai', createAiRouter());

  const clientDistDir = resolveClientDistDir();
  if (clientDistDir) {
    app.use(express.static(clientDistDir));
    app.get(/^(?!\/api\/|\/uploads\/|\/media\/).*/, (_req, res) => {
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      res.status(400).json({ error: err.message });
      return;
    }
    if (err instanceof Error && err.message.includes('CORS')) {
      res.status(403).json({ error: err.message });
      return;
    }
    if (err instanceof Error && err.message.includes('JPEG, PNG, and WebP')) {
      res.status(400).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'Something went wrong on the server.' });
  });

  return app;
}
