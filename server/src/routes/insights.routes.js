import { Router } from 'express';

import * as insights from '../controllers/insights.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/insights/domain-mastery', insights.getDomainMastery);

export default router;
