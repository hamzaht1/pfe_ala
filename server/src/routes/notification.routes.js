import { Router } from 'express';

import * as notif from '../controllers/notification.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { pollingLimiter } from '../middleware/rateLimits.js';
import { validate } from '../middleware/validate.js';
import {
  listNotificationsSchema,
  markReadSchema,
} from '../validators/notification.validators.js';

const router = Router();

router.use(requireAuth, pollingLimiter);

router.get('/notifications', validate(listNotificationsSchema), notif.listNotifications);
router.get('/notifications/unread-count', notif.unreadCount);
router.patch(
  '/notifications/:id/read',
  validate(markReadSchema),
  notif.markRead,
);
router.patch('/notifications/read-all', notif.markAllRead);

export default router;
