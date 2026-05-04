import { Router } from 'express';

import * as reco from '../controllers/recommendation.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  getGapAnalysisSchema,
  getReadinessSchema,
  getRecommendationsSchema,
} from '../validators/recommendation.validators.js';

const router = Router();

router.use(requireAuth);

router.get(
  '/recommendations/courses',
  validate(getRecommendationsSchema),
  reco.getCourseRecommendations,
);
router.get(
  '/recommendations/gap-analysis',
  validate(getGapAnalysisSchema),
  reco.getGapAnalysis,
);
router.get(
  '/recommendations/readiness/:courseId',
  validate(getReadinessSchema),
  reco.getReadiness,
);

export default router;
