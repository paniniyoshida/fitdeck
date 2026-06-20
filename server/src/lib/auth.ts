import type { FastifyReply, FastifyRequest } from 'fastify';

export type JwtPayload = { sub: string; email: string };

export async function requireAuth(request: FastifyRequest, reply: FastifyReply) {
  try {
    await request.jwtVerify<JwtPayload>();
  } catch {
    return reply.code(401).send({ error: 'Требуется авторизация' });
  }
}

export async function requireSubscription(request: FastifyRequest, reply: FastifyReply) {
  const trainer = request.trainer;
  if (!trainer) {
    return reply.code(401).send({ error: 'Требуется авторизация' });
  }
  if (!trainer.hasActiveSubscription) {
    return reply.code(403).send({
      error: 'Купите Training Deck для доступа к группам и тренировкам',
      code: 'TRAINING_DECK_REQUIRED',
    });
  }
}
