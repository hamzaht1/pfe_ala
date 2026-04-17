import { Router } from 'express';

import * as review from '../controllers/review.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/reviews/due', review.getDueReviews);
router.get('/reviews', review.getAllReviews);

export default router;
