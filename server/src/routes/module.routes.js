import { Router } from 'express';

import * as mod from '../controllers/module.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../models/constants.js';
import {
  courseIdParamSchema,
  createModuleSchema,
  idParamSchema,
  reorderModulesSchema,
  updateModuleSchema,
} from '../validators/module.validators.js';

// Deux routers pour refléter les URLs :
//   POST /api/courses/:courseId/modules            (router nested)
//   PUT  /api/courses/:courseId/modules/reorder    (router nested)
//   PATCH/DELETE /api/modules/:id                  (router flat)

export const nestedRouter = Router({ mergeParams: true });
export const flatRouter = Router();

nestedRouter.use(requireAuth, requireRole(ROLES.ADMIN));
flatRouter.use(requireAuth, requireRole(ROLES.ADMIN));

nestedRouter.post(
  '/',
  validate(createModuleSchema),
  mod.createModule,
);

nestedRouter.put(
  '/reorder',
  validate(reorderModulesSchema),
  mod.reorderModules,
);

flatRouter.patch('/:id', validate(updateModuleSchema), mod.updateModule);
flatRouter.delete('/:id', validate(idParamSchema), mod.removeModule);

// eslint-disable-next-line no-unused-vars
const _unused = [courseIdParamSchema]; // évite warning si non utilisé ailleurs

export default flatRouter;
