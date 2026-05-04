import { Router } from 'express';

import * as reco from '../controllers/recommendation.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/recommendations/courses', reco.getCourseRecommendations);
router.get('/recommendations/gap-analysis', reco.getGapAnalysis);

export default router;
