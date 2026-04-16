import { Router } from 'express';

import * as llm from '../controllers/llm.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../models/constants.js';
import {
  llmCompleteSchema,
  llmTestSchema,
} from '../validators/llm.validators.js';

const router = Router();

// Tous les endpoints LLM sont réservés aux admins (coût API + debug)
router.use(requireAuth, requireRole(ROLES.ADMIN));

router.post('/test', validate(llmTestSchema), llm.testLlm);
router.post('/complete', validate(llmCompleteSchema), llm.completeLlm);

export default router;
