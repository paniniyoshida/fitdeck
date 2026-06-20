import { prisma } from '../lib/prisma.js';
import { uniqueInviteCode } from '../lib/codes.js';

type GroupInput = {
  name: string;
  schedule?: string;
  maxMembers?: number;
  trainerId: string;
};

export async function createGroup(data: GroupInput) {
  const inviteCode = await uniqueInviteCode(prisma);
  return prisma.group.create({
    data: { ...data, inviteCode },
    include: { _count: { select: { workouts: true, members: true } } },
  });
}

export async function listTrainerGroups(trainerId: string) {
  return prisma.group.findMany({
    where: { trainerId },
    orderBy: { updatedAt: 'desc' },
    include: { _count: { select: { workouts: true, members: true } } },
  });
}

export async function listTrainerWorkouts(trainerId: string) {
  return prisma.workout.findMany({
    where: { trainerId },
    orderBy: { updatedAt: 'desc' },
    include: {
      exercises: { orderBy: { sortOrder: 'asc' } },
      group: { select: { id: true, name: true } },
    },
  });
}

export async function createWorkout(
  trainerId: string,
  data: {
    title: string;
    groupId?: string | null;
    exercises: { name: string; sets: number; reps: string; restSec?: number; sortOrder?: number }[];
  },
) {
  if (data.groupId) {
    const group = await prisma.group.findFirst({
      where: { id: data.groupId, trainerId },
    });
    if (!group) throw new Error('GROUP_NOT_FOUND');
  }

  return prisma.workout.create({
    data: {
      title: data.title,
      groupId: data.groupId ?? null,
      trainerId,
      exercises: {
        create: data.exercises.map((ex, i) => ({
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
}
