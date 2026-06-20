import type { FastifyInstance } from 'fastify';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';
import { parseBody, loginSchema, registerSchema } from '../lib/schemas.js';
import type { JwtPayload } from '../lib/auth.js';

const trainerSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  specialization: true,
  hasActiveSubscription: true,
  createdAt: true,
} as const;

export async function authRoutes(app: FastifyInstance) {
  app.post('/register', async (request, reply) => {
    const parsed = parseBody(registerSchema, request.body);
    if (!parsed.ok) {
      return reply.code(400).send({ error: 'Ошибка валидации', fields: parsed.errors });
    }

    const { email, password, firstName, lastName, specialization } = parsed.data;
    const exists = await prisma.trainer.findUnique({ where: { email }, select: { id: true } });
    if (exists) {
      return reply.code(409).send({ error: 'Email уже зарегистрирован' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const trainer = await prisma.trainer.create({
      data: { email, passwordHash, firstName, lastName, specialization },
      select: trainerSelect,
    });

    const token = app.jwt.sign({ sub: trainer.id, email: trainer.email } satisfies JwtPayload);
    return reply.code(201).send({ trainer, token });
  });

  app.post('/login', async (request, reply) => {
    const parsed = parseBody(loginSchema, request.body);
    if (!parsed.ok) {
      return reply.code(400).send({ error: 'Ошибка валидации', fields: parsed.errors });
    }

    const trainer = await prisma.trainer.findUnique({ where: { email: parsed.data.email } });
    if (!trainer || !(await bcrypt.compare(parsed.data.password, trainer.passwordHash))) {
      return reply.code(401).send({ error: 'Неверный email или пароль' });
    }

    const { passwordHash: _, ...safe } = trainer;
    const token = app.jwt.sign({ sub: trainer.id, email: trainer.email } satisfies JwtPayload);
    return { trainer: safe, token };
  });

  app.get('/me', { preHandler: [app.authenticate] }, async (request) => {
    const trainer = await prisma.trainer.findUniqueOrThrow({
      where: { id: request.user.sub },
      select: trainerSelect,
    });
    return { trainer };
  });

  app.post('/subscription/activate', { preHandler: [app.authenticate] }, async (request) => {
    const trainer = await prisma.trainer.update({
      where: { id: request.user.sub },
      data: { hasActiveSubscription: true },
      select: trainerSelect,
    });
    return { trainer, message: 'Training Deck активирован' };
  });
}
