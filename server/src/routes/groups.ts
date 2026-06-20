import type { FastifyInstance } from 'fastify';
import { prisma } from '../lib/prisma.js';
import { requireSubscription } from '../lib/auth.js';
import { groupSchema, parseBody } from '../lib/schemas.js';
import { createGroup, listTrainerGroups } from '../services/groups.js';

export async function groupRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.authenticate);
  app.addHook('preHandler', requireSubscription);

  app.get('/', async (request) => {
    const groups = await listTrainerGroups(request.user.sub);
    return { groups };
  });

  app.post('/', async (request, reply) => {
    const parsed = parseBody(groupSchema, request.body);
    if (!parsed.ok) {
      return reply.code(400).send({ error: 'Ошибка валидации', fields: parsed.errors });
    }

    const group = await createGroup({ ...parsed.data, trainerId: request.user.sub });
    return reply.code(201).send({ group });
  });

  app.patch('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = parseBody(groupSchema.partial(), request.body);
    if (!parsed.ok) {
      return reply.code(400).send({ error: 'Ошибка валидации', fields: parsed.errors });
    }

    const existing = await prisma.group.findFirst({
      where: { id, trainerId: request.user.sub },
    });
    if (!existing) return reply.code(404).send({ error: 'Группа не найдена' });

    const group = await prisma.group.update({
      where: { id },
      data: parsed.data,
      include: { _count: { select: { workouts: true, members: true } } },
    });
    return { group };
  });

  app.delete('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const existing = await prisma.group.findFirst({
      where: { id, trainerId: request.user.sub },
    });
    if (!existing) return reply.code(404).send({ error: 'Группа не найдена' });

    await prisma.group.delete({ where: { id } });
    return reply.code(204).send();
  });
}
