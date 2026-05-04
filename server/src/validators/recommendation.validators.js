import { z } from 'zod';

import { objectIdSchema } from './common.validators.js';

const refreshFlag = z.union([z.literal('0'), z.literal('1')]).optional();

export const getRecommendationsSchema = z.object({
  query: z.object({
    topK: z.coerce.number().int().min(1).max(10).optional(),
    refresh: refreshFlag,
  }),
});

export const getGapAnalysisSchema = z.object({
  query: z.object({ refresh: refreshFlag }),
});

export const getReadinessSchema = z.object({
  params: z.object({ courseId: objectIdSchema }),
  query: z.object({ refresh: refreshFlag }),
});
