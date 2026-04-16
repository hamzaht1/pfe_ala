import { Router } from 'express';

import * as course from '../controllers/course.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../models/constants.js';
import {
  createCourseSchema,
  idParamSchema,
  listCoursesSchema,
  slugParamSchema,
  updateCourseSchema,
} from '../validators/course.validators.js';

const router = Router();

router.use(requireAuth);

// Lecture : tous les rôles
router.get('/', validate(listCoursesSchema), course.listCourses);
router.get('/:slug', validate(slugParamSchema), course.getCourseBySlug);

// Écriture : admin
router.post(
  '/',
  requireRole(ROLES.ADMIN),
  validate(createCourseSchema),
  course.createCourse,
);
router.patch(
  '/:id',
  requireRole(ROLES.ADMIN),
  validate(updateCourseSchema),
  course.updateCourse,
);
router.delete(
  '/:id',
  requireRole(ROLES.ADMIN),
  validate(idParamSchema),
  course.removeCourse,
);

export default router;
