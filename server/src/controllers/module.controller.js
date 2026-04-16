import { Course, Module } from '../models/index.js';

/**
 * POST /api/courses/:courseId/modules (admin)
 * Crée un module et l'ajoute à la fin de la liste du course.
 */
export async function createModule(req, res, next) {
  try {
    const course = await Course.findById(req.params.courseId);
    if (!course) {
      return res.status(404).json({ error: 'NotFound', message: 'Course introuvable' });
    }

    const order = course.modules?.length || 0;
    const mod = await Module.create({
      ...req.body,
      course: course._id,
      order,
    });

    course.modules.push(mod._id);
    await course.save();

    return res.status(201).json({ module: mod });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/modules/:id (admin)
 */
export async function updateModule(req, res, next) {
  try {
    const mod = await Module.findById(req.params.id);
    if (!mod) {
      return res.status(404).json({ error: 'NotFound', message: 'Module introuvable' });
    }
    Object.assign(mod, req.body);
    await mod.save();
    return res.json({ module: mod });
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /api/modules/:id (admin)
 * Supprime le module et le retire de course.modules.
 */
export async function removeModule(req, res, next) {
  try {
    const mod = await Module.findById(req.params.id);
    if (!mod) {
      return res.status(404).json({ error: 'NotFound', message: 'Module introuvable' });
    }

    await Course.updateOne(
      { _id: mod.course },
      { $pull: { modules: mod._id } },
    );
    await mod.deleteOne();

    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/courses/:courseId/modules/reorder (admin)
 * Reordonne course.modules selon l'array d'IDs fourni.
 */
export async function reorderModules(req, res, next) {
  try {
    const course = await Course.findById(req.params.courseId);
    if (!course) {
      return res.status(404).json({ error: 'NotFound', message: 'Course introuvable' });
    }

    const currentIds = course.modules.map((m) => m.toString()).sort();
    const newIds = [...req.body.moduleIds].sort();
    if (
      currentIds.length !== newIds.length ||
      currentIds.some((id, i) => id !== newIds[i])
    ) {
      return res.status(400).json({
        error: 'BadRequest',
        message: 'La liste doit contenir exactement les mêmes IDs que ceux du course',
      });
    }

    course.modules = req.body.moduleIds;
    await course.save();

    // Resynchronise le champ Module.order
    await Promise.all(
      req.body.moduleIds.map((id, idx) =>
        Module.updateOne({ _id: id }, { $set: { order: idx } }),
      ),
    );

    return res.json({ course });
  } catch (err) {
    return next(err);
  }
}
