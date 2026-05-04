import { z } from 'zod';

import { objectIdSchema } from './common.validators.js';

export const listNotificationsSchema = z.object({
  query: z.object({
    limit: z.coerce.number().int().min(1).max(100).optional(),
    offset: z.coerce.number().int().min(0).optional(),
    unreadOnly: z.union([z.literal('0'), z.literal('1')]).optional(),
  }),
});

export const markReadSchema = z.object({
  params: z.object({ id: objectIdSchema }),
});
