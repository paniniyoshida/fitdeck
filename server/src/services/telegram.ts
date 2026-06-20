import { prisma } from '../lib/prisma.js';
import { generateNumericCode } from '../lib/codes.js';

const LINK_TTL_MS = 15 * 60 * 1000;

export async function createTrainerLinkCode(trainerId: string) {
  await prisma.telegramLinkCode.updateMany({
    where: { trainerId, used: false },
    data: { used: true },
  });

  let code = generateNumericCode(6);
  for (let i = 0; i < 10; i++) {
    const exists = await prisma.telegramLinkCode.findUnique({ where: { code } });
    if (!exists) break;
    code = generateNumericCode(6);
  }

  const expiresAt = new Date(Date.now() + LINK_TTL_MS);
  await prisma.telegramLinkCode.create({
    data: { code, trainerId, expiresAt },
  });

  return { code, expiresAt };
}

export async function linkTrainerByCode(params: {
  code: string;
  telegramId: string;
  chatId: string;
  username?: string;
  firstName?: string;
}) {
  const link = await prisma.telegramLinkCode.findUnique({
    where: { code: params.code.trim() },
    include: { trainer: true },
  });

  if (!link || link.used || link.expiresAt < new Date()) {
    throw new Error('INVALID_CODE');
  }

  const existing = await prisma.telegramAccount.findUnique({
    where: { telegramId: params.telegramId },
  });
  if (existing) {
    throw new Error('ALREADY_LINKED');
  }

  return prisma.$transaction(async (tx) => {
    await tx.telegramLinkCode.update({
      where: { id: link.id },
      data: { used: true },
    });

    return tx.telegramAccount.create({
      data: {
        telegramId: params.telegramId,
        chatId: params.chatId,
        username: params.username,
        firstName: params.firstName,
        role: 'TRAINER',
        trainerId: link.trainerId,
      },
      include: { trainer: true },
    });
  });
}

export async function joinGroupAsClient(params: {
  inviteCode: string;
  telegramId: string;
  chatId: string;
  username?: string;
  firstName?: string;
}) {
  const group = await prisma.group.findUnique({
    where: { inviteCode: params.inviteCode.toUpperCase() },
    include: { trainer: true, _count: { select: { members: true } } },
  });

  if (!group) throw new Error('GROUP_NOT_FOUND');
  if (group.maxMembers && group._count.members >= group.maxMembers) {
    throw new Error('GROUP_FULL');
  }

  let account = await prisma.telegramAccount.findUnique({
    where: { telegramId: params.telegramId },
    include: { client: { include: { groupMembers: true } } },
  });

  if (account?.role === 'TRAINER') throw new Error('TRAINER_CANNOT_JOIN');

  if (!account) {
    const client = await prisma.client.create({
      data: {
        name: params.firstName || params.username || 'Клиент',
        trainerId: group.trainerId,
      },
    });

    account = await prisma.telegramAccount.create({
      data: {
        telegramId: params.telegramId,
        chatId: params.chatId,
        username: params.username,
        firstName: params.firstName,
        role: 'CLIENT',
        clientId: client.id,
      },
      include: { client: { include: { groupMembers: true } } },
    });
  }

  if (!account.clientId) throw new Error('CLIENT_NOT_FOUND');

  const already = await prisma.groupMember.findUnique({
    where: { groupId_clientId: { groupId: group.id, clientId: account.clientId } },
  });
  if (already) return { group, account, alreadyMember: true };

  await prisma.groupMember.create({
    data: { groupId: group.id, clientId: account.clientId },
  });

  return { group, account, alreadyMember: false };
}

export async function getTelegramAccount(telegramId: string) {
  return prisma.telegramAccount.findUnique({
    where: { telegramId },
    include: {
      trainer: true,
      client: {
        include: {
          groupMembers: {
            include: {
              group: {
                include: {
                  workouts: {
                    orderBy: { updatedAt: 'desc' },
                    take: 5,
                    include: { exercises: { orderBy: { sortOrder: 'asc' } } },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
}

export async function unlinkTelegram(telegramId: string) {
  await prisma.telegramAccount.delete({ where: { telegramId } }).catch(() => null);
}
