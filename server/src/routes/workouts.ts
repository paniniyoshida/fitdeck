import type { FastifyInstance } from 'fastify';
import { prisma } from '../lib/prisma.js';
import { requireSubscription } from '../lib/auth.js';
import { parseBody, workoutSchema } from '../lib/schemas.js';

export async function workoutRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.authenticate);
  app.addHook('preHandler', requireSubscription);

  app.get('/', async (request) => {
    const workouts = await prisma.workout.findMany({
      where: { trainerId: request.user.sub },
      orderBy: { updatedAt: 'desc' },
      include: {
        exercises: { orderBy: { sortOrder: 'asc' } },
        group: { select: { id: true, name: true } },
      },
    });
    return { workouts };
  });

  app.post('/', async (request, reply) => {
    const parsed = parseBody(workoutSchema, request.body);
    if (!parsed.ok) {
      return reply.code(400).send({ error: 'Ошибка валидации', fields: parsed.errors });
    }

    const { title, groupId, exercises } = parsed.data;

    if (groupId) {
      const group = await prisma.group.findFirst({
        where: { id: groupId, trainerId: request.user.sub },
      });
      if (!group) return reply.code(400).send({ error: 'Группа не найдена' });
    }

    const workout = await prisma.workout.create({
      data: {
        title,
        groupId: groupId ?? null,
        trainerId: request.user.sub,
        exercises: {
          create: exercises.map((ex, i) => ({
            name: ex.name,
            sets: ex.sets,
            reps: ex.reps,
            restSec: ex.restSec,
            sortOrder: ex.sortOrder ?? i,
          })),
        },
      },
      include: {
        exercises: { orderBy: { sortOrder: 'asc' } },
        group: { select: { id: true, name: true } },
      },
    });

    return reply.code(201).send({ workout });
  });

  app.delete('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const existing = await prisma.workout.findFirst({
      where: { id, trainerId: request.user.sub },
    });
    if (!existing) return reply.code(404).send({ error: 'Тренировка не найдена' });

    await prisma.workout.delete({ where: { id } });
    return reply.code(204).send();
  });
}
