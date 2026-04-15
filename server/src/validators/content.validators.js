import { z } from 'zod';

import { CONTENT_TYPE_VALUES } from '../models/constants.js';

// Upload : champs du form-data (le fichier est validé par Multer)
export const uploadSchema = z.object({
  body: z.object({
    title: z.string().trim().min(1, 'Titre requis').max(200),
    description: z.string().trim().max(1000).optional().default(''),
    type: z.enum(CONTENT_TYPE_VALUES).optional(), // déduit du MIME si absent
  }),
});

export const listSchema = z.object({
  query: z.object({
    type: z.enum(CONTENT_TYPE_VALUES).optional(),
    q: z.string().trim().max(100).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional().default(20),
    page: z.coerce.number().int().min(1).optional().default(1),
  }),
});

export const idParamSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[a-f0-9]{24}$/i, 'ID invalide'),
  }),
});
