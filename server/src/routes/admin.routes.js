import { Router } from 'express';

import * as admin from '../controllers/admin.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { ROLES } from '../models/constants.js';

const router = Router();

router.use(requireAuth, requireRole(ROLES.ADMIN));

router.get('/admin/analytics', admin.getAnalytics);

export default router;
