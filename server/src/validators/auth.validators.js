import { z } from 'zod';

import { ROLE_VALUES, ROLES } from '../models/constants.js';

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Email invalide')
  .max(255);

const passwordSchema = z
  .string()
  .min(8, 'Mot de passe : 8 caractères minimum')
  .max(128, 'Mot de passe : 128 caractères maximum')
  .regex(/[a-z]/, 'Doit contenir au moins une minuscule')
  .regex(/[A-Z]/, 'Doit contenir au moins une majuscule')
  .regex(/[0-9]/, 'Doit contenir au moins un chiffre');

const nameSchema = z.string().trim().min(1).max(50);

export const registerSchema = z.object({
  body: z.object({
    email: emailSchema,
    password: passwordSchema,
    firstName: nameSchema,
    lastName: nameSchema,
    // Rôle : par défaut apprenant. Un admin peut créer un manager via un autre endpoint (hors M3).
    role: z.enum(ROLE_VALUES).optional().default(ROLES.APPRENANT),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: emailSchema,
    password: z.string().min(1, 'Mot de passe requis'),
  }),
});

export const refreshSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(10, 'Refresh token manquant'),
  }),
});
