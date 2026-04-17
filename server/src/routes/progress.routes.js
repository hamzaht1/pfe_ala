import { Router } from 'express';

import * as progress from '../controllers/progress.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/courses/:courseId/progress', progress.getCourseProgress);
router.post('/progress/update-from-quiz', progress.updateFromQuiz);

export default router;
