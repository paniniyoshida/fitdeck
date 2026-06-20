import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { prisma } from '../src/lib/prisma.js';
import { uniqueInviteCode } from '../src/lib/codes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
config({ path: path.resolve(__dirname, '../../.env') });

const groups = await prisma.group.findMany({ where: { inviteCode: null } });
for (const group of groups) {
  const inviteCode = await uniqueInviteCode(prisma);
  await prisma.group.update({ where: { id: group.id }, data: { inviteCode } });
  console.log(`Group "${group.name}" → ${inviteCode}`);
}

console.log(`Backfilled ${groups.length} group(s)`);
await prisma.$disconnect();
