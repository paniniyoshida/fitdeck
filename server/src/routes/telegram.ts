import type { FastifyInstance } from 'fastify';
import { createTrainerLinkCode } from '../services/telegram.js';
import { prisma } from '../lib/prisma.js';

export async function telegramRoutes(app: FastifyInstance) {
  app.post('/link-code', { preHandler: [app.authenticate] }, async (request, reply) => {
    const existing = await prisma.telegramAccount.findFirst({
      where: { trainerId: request.user.sub },
    });
    if (existing) {
      return reply.code(409).send({ error: 'Telegram уже привязан к аккаунту' });
    }

    const { code, expiresAt } = await createTrainerLinkCode(request.user.sub);
    return {
      code,
      expiresAt,
      botHint: 'Откройте бота в Telegram и отправьте: /link ' + code,
    };
  });

  app.get('/status', { preHandler: [app.authenticate] }, async (request) => {
    const account = await prisma.telegramAccount.findFirst({
      where: { trainerId: request.user.sub },
      select: { username: true, firstName: true, createdAt: true },
    });
    return { linked: !!account, account };
  });
}
