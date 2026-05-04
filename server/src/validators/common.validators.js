import { z } from 'zod';

export const objectIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, 'ObjectId invalide (24 hex)');

export const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const refreshFlagSchema = z
  .union([z.literal('0'), z.literal('1'), z.literal('true'), z.literal('false')])
  .optional();
