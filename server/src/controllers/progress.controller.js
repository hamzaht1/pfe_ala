import { Course, Module, Progress } from '../models/index.js';

/**
 * GET /api/courses/:courseId/progress
 * Retourne la progression de l'utilisateur sur chaque module d'un course.
 * Calcule dynamiquement le verrouillage selon les prérequis.
 */
export async function getCourseProgress(req, res, next) {
  try {
    const course = await Course.findById(req.params.courseId).populate({
      path: 'modules',
      select: 'title order prerequisites passingScore isPublished',
    });
    if (!course) {
      return res.status(404).json({ error: 'NotFound', message: 'Course introuvable' });
    }

    const userId = req.user._id;
    const modules = course.modules || [];

    // Récupérer la progression existante
    const progDocs = await Progress.find({
      user: userId,
      course: course._id,
    });
    const progMap = new Map(progDocs.map((p) => [p.module.toString(), p]));

    // Construire le résultat avec résolution des prérequis
    const result = modules.map((mod) => {
      const modId = mod._id.toString();
      const existing = progMap.get(modId);

      // Vérifier les prérequis
      const prereqIds = (mod.prerequisites || []).map((p) => p.toString());
      let locked = false;
      if (prereqIds.length > 0) {
        locked = prereqIds.some((pid) => {
          const prereqProg = progMap.get(pid);
          return !prereqProg || prereqProg.status !== 'completed';
        });
      }

      const status = locked
        ? 'locked'
        : existing?.status || 'available';

      return {
        moduleId: modId,
        title: mod.title,
        order: mod.order,
        prerequisites: prereqIds,
        passingScore: mod.passingScore,
        status,
        bestScore: existing?.bestScore || null,
        attempts: existing?.attempts || 0,
        completedAt: existing?.completedAt || null,
      };
    });

    return res.json({ courseId: course._id, progress: result });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/progress/update-from-quiz
 * Appelé automatiquement après un quiz terminé pour mettre à jour la progression.
 * Body: { moduleId, courseId, score }
 */
export async function updateFromQuiz(req, res, next) {
  try {
    const { moduleId, courseId, score } = req.body;
    const userId = req.user._id;

    const mod = await Module.findById(moduleId);
    if (!mod) {
      return res.status(404).json({ error: 'NotFound' });
    }

    const passingScore = mod.passingScore || 70;
    const passed = score >= passingScore;

    const existing = await Progress.findOne({ user: userId, module: moduleId });

    const updateData = {
      user: userId,
      module: moduleId,
      course: courseId || mod.course,
      lastAttemptAt: new Date(),
      $inc: { attempts: 1 },
    };

    if (!existing || score > (existing.bestScore || 0)) {
      updateData.bestScore = score;
    }

    if (passed) {
      updateData.status = 'completed';
      if (!existing?.completedAt) {
        updateData.completedAt = new Date();
      }
    } else if (!existing || existing.status === 'available') {
      updateData.status = 'in_progress';
    }

    const progress = await Progress.findOneAndUpdate(
      { user: userId, module: moduleId },
      updateData,
      { upsert: true, new: true },
    );

    return res.json({ progress, passed });
  } catch (err) {
    return next(err);
  }
}
