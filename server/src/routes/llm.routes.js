import { Router } from 'express';

import * as llm from '../controllers/llm.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimits.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../models/constants.js';
import {
  llmCompleteSchema,
  llmTestSchema,
} from '../validators/llm.validators.js';

const router = Router();

// Limit IA + auth admin
router.use(aiLimiter, requireAuth, requireRole(ROLES.ADMIN));

router.post('/test', validate(llmTestSchema), llm.testLlm);
router.post('/complete', validate(llmCompleteSchema), llm.completeLlm);

export default router;
