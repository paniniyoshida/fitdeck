const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateCode(length = 8) {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return code;
}

export function generateNumericCode(length = 6) {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += Math.floor(Math.random() * 10).toString();
  }
  return code;
}

async function uniqueCode(check: (code: string) => Promise<boolean>, length = 8) {
  for (let i = 0; i < 10; i++) {
    const code = generateCode(length);
    if (!(await check(code))) return code;
  }
  throw new Error('Не удалось сгенерировать уникальный код');
}

export async function uniqueInviteCode(prisma: { group: { findUnique: (args: { where: { inviteCode: string } }) => Promise<unknown> } }) {
  return uniqueCode(async (code) => {
    const exists = await prisma.group.findUnique({ where: { inviteCode: code } });
    return !!exists;
  });
}

export async function uniqueLinkCode(prisma: { telegramLinkCode: { findUnique: (args: { where: { code: string } }) => Promise<unknown> } }) {
  return uniqueCode(async (code) => {
    const exists = await prisma.telegramLinkCode.findUnique({ where: { code } });
    return !!exists;
  }, 6);
}
