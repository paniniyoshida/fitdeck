import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email('Некорректный email'),
  password: z.string().min(8, 'Минимум 8 символов'),
  firstName: z.string().min(1, 'Укажите имя'),
  lastName: z.string().optional(),
  specialization: z.string().optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const groupSchema = z.object({
  name: z.string().min(1, 'Укажите название'),
  schedule: z.string().optional(),
  maxMembers: z.number().int().positive().optional(),
});

export const exerciseSchema = z.object({
  name: z.string().min(1),
  sets: z.number().int().positive(),
  reps: z.string().min(1),
  restSec: z.number().int().nonnegative().optional(),
  sortOrder: z.number().int().nonnegative().optional(),
});

export const workoutSchema = z.object({
  title: z.string().min(1, 'Укажите название'),
  groupId: z.string().optional().nullable(),
  exercises: z.array(exerciseSchema).min(1, 'Добавьте хотя бы одно упражнение'),
});

export function parseBody<T>(schema: z.ZodSchema<T>, body: unknown) {
  const result = schema.safeParse(body);
  if (!result.success) {
    return { ok: false as const, errors: result.error.flatten().fieldErrors };
  }
  return { ok: true as const, data: result.data };
}
