import { Router } from 'express';

import * as chat from '../controllers/chat.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { chatUpload } from '../middleware/chatUpload.js';
import { handleUploadErrors } from '../middleware/upload.js';

const router = Router();

router.use(requireAuth);

router.get('/chat/conversations', chat.listConversations);
router.post('/chat/conversations', chat.createConversation);
router.delete('/chat/conversations/:id', chat.deleteConversation);
router.get('/chat/conversations/:id/messages', chat.listMessages);
router.post(
  '/chat/conversations/:id/messages',
  chatUpload.array('files', 4),
  handleUploadErrors,
  chat.sendMessage,
);

export default router;
