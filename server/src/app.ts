import Fastify from 'fastify';
import compress from '@fastify/compress';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import jwt from '@fastify/jwt';
import staticFiles from '@fastify/static';
import { config } from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prisma } from './lib/prisma.js';
import type { JwtPayload } from './lib/auth.js';
import { authRoutes } from './routes/auth.js';
import { groupRoutes } from './routes/groups.js';
import { workoutRoutes } from './routes/workouts.js';
import { telegramRoutes } from './routes/telegram.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');

config({ path: path.join(rootDir, '.env') });

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: import('fastify').FastifyRequest, reply: import('fastify').FastifyReply) => Promise<void>;
  }
  interface FastifyRequest {
    user: JwtPayload;
    trainer?: { id: string; hasActiveSubscription: boolean };
  }
}

export async function buildApp() {
  const app = Fastify({
    logger: true,
    trustProxy: true,
    requestTimeout: 10_000,
    bodyLimit: 1_048_576,
  });

  await app.register(compress, { global: true });
  await app.register(helmet, {
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  });
  await app.register(cors, { origin: true, credentials: true });

  await app.register(jwt, {
    secret: process.env.JWT_SECRET ?? 'dev-secret-change-me',
  });

  app.decorate('authenticate', async (request, reply) => {
    try {
      await request.jwtVerify<JwtPayload>();
      const trainer = await prisma.trainer.findUnique({
        where: { id: request.user.sub },
        select: { id: true, hasActiveSubscription: true },
      });
      if (!trainer) {
        return reply.code(401).send({ error: 'Тренер не найден' });
      }
      request.trainer = trainer;
    } catch {
      return reply.code(401).send({ error: 'Требуется авторизация' });
    }
  });

  app.get('/api/health', async () => ({ ok: true, ts: Date.now() }));

  await app.register(authRoutes, { prefix: '/api/auth' });
  await app.register(groupRoutes, { prefix: '/api/groups' });
  await app.register(workoutRoutes, { prefix: '/api/workouts' });
  await app.register(telegramRoutes, { prefix: '/api/telegram' });

  await app.register(staticFiles, {
    root: rootDir,
    prefix: '/',
    decorateReply: false,
    index: ['index.html'],
  });

  return app;
}
