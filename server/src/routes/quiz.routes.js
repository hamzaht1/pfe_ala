import { Router } from 'express';

import * as quiz from '../controllers/quiz.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { ROLES } from '../models/constants.js';

const router = Router();

router.use(requireAuth);

// --- Admin : génération + review ---
router.post(
  '/modules/:moduleId/generate-quiz',
  requireRole(ROLES.ADMIN),
  quiz.generateQuiz,
);
router.get('/modules/:moduleId/questions', quiz.listQuestions);

// --- Apprenant : sessions de quiz ---
router.post('/quiz/start', quiz.startQuiz);
router.post('/quiz/:sessionId/answer', quiz.submitAnswer);
router.get('/quiz/:sessionId', quiz.getSession);
router.get('/quiz/:sessionId/results', quiz.getResults);

export default router;
