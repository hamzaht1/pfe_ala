import { z } from 'zod';

import { DOMAINE_VALUES, NIVEAU_VALUES } from '../models/constants.js';

const objectIdRe = /^[a-f0-9]{24}$/i;

const coverImageSchema = z
  .object({
    url: z.string().url().optional(),
    publicId: z.string().max(200).optional(),
  })
  .partial()
  .optional();

const baseCourseFields = {
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional().default(''),
  domaine: z.enum(DOMAINE_VALUES),
  niveau: z.enum(NIVEAU_VALUES),
  equipement: z.string().trim().max(200).optional().nullable(),
  tags: z.array(z.string().trim().max(50)).max(20).optional().default([]),
  estimatedDurationMin: z.number().int().min(1).max(10_000).optional().nullable(),
  coverImage: coverImageSchema,
  isPublished: z.boolean().optional().default(false),
};

export const createCourseSchema = z.object({
  body: z.object(baseCourseFields),
});

export const updateCourseSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRe, 'ID invalide'),
  }),
  body: z
    .object({
      ...baseCourseFields,
      // Override : toutes les props deviennent optionnelles
      title: baseCourseFields.title.optional(),
      domaine: baseCourseFields.domaine.optional(),
      niveau: baseCourseFields.niveau.optional(),
    })
    .partial(),
});

export const listCoursesSchema = z.object({
  query: z.object({
    domaine: z.enum(DOMAINE_VALUES).optional(),
    niveau: z.enum(NIVEAU_VALUES).optional(),
    q: z.string().trim().max(100).optional(),
    publishedOnly: z
      .union([z.literal('true'), z.literal('false')])
      .optional()
      .transform((v) => v === 'true'),
    limit: z.coerce.number().int().min(1).max(100).optional().default(24),
    page: z.coerce.number().int().min(1).optional().default(1),
  }),
});

export const slugParamSchema = z.object({
  params: z.object({
    slug: z.string().trim().min(1).max(220),
  }),
});

export const idParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRe, 'ID invalide'),
  }),
});
