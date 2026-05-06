import { Router } from 'express';

import * as content from '../controllers/content.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { handleUploadErrors, upload } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../models/constants.js';
import {
  idParamSchema,
  listSchema,
  uploadSchema,
} from '../validators/content.validators.js';

const router = Router();

// Endpoint public (avant requireAuth) : la balise <track> HTML5 n'envoie
// pas le header Authorization, donc on sert le VTT sans JWT.
// Sécurité par obscurité de l'ObjectID — acceptable pour un PFE.
router.get(
  '/:id/subtitles.vtt',
  validate(idParamSchema),
  content.getSubtitlesVtt,
);

// Toutes les autres routes exigent d'être authentifié
router.use(requireAuth);

// Liste + lecture : tous les rôles authentifiés
router.get('/', validate(listSchema), content.listContent);
router.get('/:id', validate(idParamSchema), content.getContent);

// Upload + delete : admin uniquement
router.post(
  '/',
  requireRole(ROLES.ADMIN),
  upload.single('file'),
  handleUploadErrors,
  validate(uploadSchema),
  content.uploadContent,
);

router.delete(
  '/:id',
  requireRole(ROLES.ADMIN),
  validate(idParamSchema),
  content.removeContent,
);

// Relance manuelle du pipeline (M6) — admin
router.post(
  '/:id/process',
  requireRole(ROLES.ADMIN),
  validate(idParamSchema),
  content.reprocessContent,
);

// Résumé IA d'une vidéo — tous rôles authentifiés
router.post(
  '/:id/summarize-video',
  validate(idParamSchema),
  content.summarizeVideo,
);

export default router;
