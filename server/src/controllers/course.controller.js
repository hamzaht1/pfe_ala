import { Course, Module } from '../models/index.js';
import { notifyMany } from '../services/notificationService.js';
import { ROLES } from '../models/constants.js';

/**
 * GET /api/courses
 * Liste paginée + filtres.
 * Les apprenants voient uniquement publishedOnly=true par défaut.
 */
export async function listCourses(req, res, next) {
  try {
    const { domaine, niveau, q, limit, page } = req.query;

    // Admin peut voir les non publiés, apprenant/manager non
    const isAdmin = req.user?.role === 'admin';
    const publishedOnly = isAdmin ? Boolean(req.query.publishedOnly) : true;

    const filter = {};
    if (domaine) filter.domaine = domaine;
    if (niveau) filter.niveau = niveau;
    if (publishedOnly) filter.isPublished = true;
    if (q) {
      // Utilise le text index défini sur Course.title/description/tags
      filter.$text = { $search: q };
    }

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      Course.find(filter)
        .sort(q ? { score: { $meta: 'textScore' } } : { createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('createdBy', 'firstName lastName'),
      Course.countDocuments(filter),
    ]);

    return res.json({ items, total, page, limit });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/courses/:slug
 * Détail d'un course avec ses modules + items.
 */
export async function getCourseBySlug(req, res, next) {
  try {
    const course = await Course.findOne({ slug: req.params.slug })
      .populate('createdBy', 'firstName lastName')
      .populate({
        path: 'modules',
        populate: { path: 'items', model: 'ContentItem' },
      });

    if (!course) {
      return res.status(404).json({ error: 'NotFound', message: 'Formation introuvable' });
    }

    // Apprenant : cache les modules non publiés
    if (req.user?.role !== 'admin') {
      if (!course.isPublished) {
        return res.status(404).json({ error: 'NotFound', message: 'Formation introuvable' });
      }
      course.modules = course.modules.filter((m) => m.isPublished);
    }

    return res.json({ course });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/courses (admin)
 */
export async function createCourse(req, res, next) {
  try {
    const course = await Course.create({
      ...req.body,
      createdBy: req.user._id,
      publishedAt: req.body.isPublished ? new Date() : null,
    });
    if (course.isPublished) {
      void notifyMany(
        { role: ROLES.APPRENANT },
        {
          type: 'course_new',
          title: `Nouveau cours : ${course.title}`,
          body: `${course.domaine} · ${course.niveau}`,
          link: `/library/${course.slug}`,
          payload: { courseId: course._id.toString() },
        },
      );
    }
    return res.status(201).json({ course });
  } catch (err) {
    // Slug dupliqué → conflit propre
    if (err.code === 11000) {
      return res.status(409).json({
        error: 'Conflict',
        message: 'Un course avec ce titre/slug existe déjà',
      });
    }
    return next(err);
  }
}

/**
 * PATCH /api/courses/:id (admin)
 */
export async function updateCourse(req, res, next) {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({ error: 'NotFound', message: 'Course introuvable' });
    }

    const wasPublished = course.isPublished;
    Object.assign(course, req.body);
    const justPublished = req.body.isPublished && !wasPublished;
    if (justPublished) {
      course.publishedAt = new Date();
    }
    await course.save();

    if (justPublished) {
      void notifyMany(
        { role: ROLES.APPRENANT },
        {
          type: 'course_new',
          title: `Nouveau cours : ${course.title}`,
          body: `${course.domaine} · ${course.niveau}`,
          link: `/library/${course.slug}`,
          payload: { courseId: course._id.toString() },
        },
      );
    }

    return res.json({ course });
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /api/courses/:id (admin)
 * Supprime aussi tous les modules associés.
 */
export async function removeCourse(req, res, next) {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({ error: 'NotFound', message: 'Course introuvable' });
    }

    await Module.deleteMany({ course: course._id });
    await course.deleteOne();

    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
}
