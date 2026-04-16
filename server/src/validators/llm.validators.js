import { z } from 'zod';

export const llmTestSchema = z.object({
  body: z.object({
    prompt: z.string().trim().min(1, 'Prompt requis').max(2000),
    provider: z.enum(['openrouter', 'groq']).optional().default('openrouter'),
    useCache: z.boolean().optional().default(true),
  }),
});

export const llmCompleteSchema = z.object({
  body: z.object({
    prompt: z.string().trim().min(1).max(16000),
    system: z.string().trim().max(8000).optional(),
    provider: z.enum(['openrouter', 'groq']).optional().default('openrouter'),
    model: z.string().optional(),
    temperature: z.number().min(0).max(2).optional().default(0.7),
    maxTokens: z.number().int().min(1).max(8192).optional().default(1024),
    cacheTtl: z.number().int().min(0).max(604800).optional().default(0),
    jsonMode: z.boolean().optional().default(false),
  }),
});
