import { Router } from 'express';

import * as notif from '../controllers/notification.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/notifications', notif.listNotifications);
router.get('/notifications/unread-count', notif.unreadCount);
router.patch('/notifications/:id/read', notif.markRead);
router.patch('/notifications/read-all', notif.markAllRead);

export default router;
