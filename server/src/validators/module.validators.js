import { z } from 'zod';

const objectIdRe = /^[a-f0-9]{24}$/i;
const idString = z.string().regex(objectIdRe, 'ID invalide');

export const createModuleSchema = z.object({
  params: z.object({ courseId: idString }),
  body: z.object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(1000).optional().default(''),
    objectives: z.array(z.string().trim().max(500)).max(20).optional().default([]),
    items: z.array(idString).max(50).optional().default([]),
    prerequisites: z.array(idString).max(10).optional().default([]),
    passingScore: z.number().int().min(0).max(100).optional().default(70),
    estimatedDurationMin: z.number().int().min(1).max(1000).optional().nullable(),
    isPublished: z.boolean().optional().default(false),
  }),
});

export const updateModuleSchema = z.object({
  params: z.object({ id: idString }),
  body: z
    .object({
      title: z.string().trim().min(1).max(200),
      description: z.string().trim().max(1000),
      objectives: z.array(z.string().trim().max(500)).max(20),
      items: z.array(idString).max(50),
      prerequisites: z.array(idString).max(10),
      passingScore: z.number().int().min(0).max(100),
      estimatedDurationMin: z.number().int().min(1).max(1000).nullable(),
      isPublished: z.boolean(),
    })
    .partial(),
});

export const reorderModulesSchema = z.object({
  params: z.object({ courseId: idString }),
  body: z.object({
    moduleIds: z.array(idString).min(1).max(50),
  }),
});

export const idParamSchema = z.object({
  params: z.object({ id: idString }),
});

export const courseIdParamSchema = z.object({
  params: z.object({ courseId: idString }),
});
