import { Course, Module } from '../models/index.js';
import aiClient from '../services/aiClient.js';
import logger from '../config/logger.js';

/**
 * GET /api/recommendations/courses?topK=3&refresh=0
 * Renvoie les cours recommandés pour l'utilisateur courant.
 * La logique LLM + cache 6h sont délégués au service Python.
 * Node enrichit la réponse avec les détails Course (titre, slug, image…).
 */
export async function getCourseRecommendations(req, res, next) {
  try {
    const topK = Math.min(Math.max(parseInt(req.query.topK, 10) || 3, 1), 10);
    const forceRefresh = req.query.refresh === '1';

    let aiData;
    try {
      const { data } = await aiClient.post('/recommendations/courses', {
        userId: req.user._id.toString(),
        topK,
        forceRefresh,
      });
      aiData = data;
    } catch (err) {
      if (err.response) {
        return res.status(err.response.status).json({
          error: 'AIServiceError',
          message: err.response.data?.detail || err.message,
        });
      }
      logger.warn(`Recommender Python unreachable: ${err.message}`);
      return res.status(503).json({
        error: 'AIServiceUnavailable',
        message: 'Service de recommandations indisponible',
      });
    }

    const ids = (aiData.recommendations || []).map((r) => r.course_id);
    if (ids.length === 0) {
      return res.json({
        recommendations: [],
        cached: aiData.cached,
      });
    }

    const courses = await Course.find({ _id: { $in: ids } })
      .select('title slug description domaine niveau equipement coverImage')
      .lean();

    const byId = new Map(courses.map((c) => [c._id.toString(), c]));

    const enriched = aiData.recommendations
      .map((r) => {
        const c = byId.get(r.course_id);
        if (!c) return null;
        return {
          course: c,
          reason: r.reason,
          score: r.score,
        };
      })
      .filter(Boolean);

    return res.json({
      recommendations: enriched,
      cached: aiData.cached,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/recommendations/gap-analysis?refresh=0
 * Renvoie le diagnostic des lacunes de l'utilisateur courant + modules à rejouer.
 */
export async function getGapAnalysis(req, res, next) {
  try {
    const forceRefresh = req.query.refresh === '1';

    let aiData;
    try {
      const { data } = await aiClient.post('/recommendations/gap-analysis', {
        userId: req.user._id.toString(),
        forceRefresh,
      });
      aiData = data;
    } catch (err) {
      if (err.response) {
        return res.status(err.response.status).json({
          error: 'AIServiceError',
          message: err.response.data?.detail || err.message,
        });
      }
      logger.warn(`Gap analysis Python unreachable: ${err.message}`);
      return res.status(503).json({
        error: 'AIServiceUnavailable',
        message: 'Service indisponible',
      });
    }

    const allModuleIds = (aiData.weak_topics || []).flatMap(
      (t) => t.recommended_module_ids || [],
    );
    const uniqueIds = [...new Set(allModuleIds)];

    let modulesById = new Map();
    if (uniqueIds.length > 0) {
      const modules = await Module.find({ _id: { $in: uniqueIds } })
        .select('title course')
        .populate('course', 'slug title')
        .lean();
      modulesById = new Map(modules.map((m) => [m._id.toString(), m]));
    }

    const weakTopics = (aiData.weak_topics || []).map((t) => ({
      topic: t.topic,
      severity: t.severity,
      errorRate: t.error_rate,
      why: t.why,
      recommendedModules: (t.recommended_module_ids || [])
        .map((id) => modulesById.get(id))
        .filter(Boolean)
        .map((m) => ({
          _id: m._id,
          title: m.title,
          courseSlug: m.course?.slug,
          courseTitle: m.course?.title,
        })),
    }));

    return res.json({
      summary: aiData.summary,
      weakTopics,
      answeredTotal: aiData.answered_total,
      cached: aiData.cached,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/recommendations/readiness/:courseId?refresh=0
 * Renvoie un score readiness + explication + actions pour le cours demandé.
 */
export async function getReadiness(req, res, next) {
  try {
    const { courseId } = req.params;
    const forceRefresh = req.query.refresh === '1';

    const course = await Course.findById(courseId).select('_id slug title').lean();
    if (!course) {
      return res
        .status(404)
        .json({ error: 'NotFound', message: 'Cours introuvable' });
    }

    let aiData;
    try {
      const { data } = await aiClient.post('/recommendations/readiness', {
        userId: req.user._id.toString(),
        courseId,
        forceRefresh,
      });
      aiData = data;
    } catch (err) {
      if (err.response) {
        return res.status(err.response.status).json({
          error: 'AIServiceError',
          message: err.response.data?.detail || err.message,
        });
      }
      logger.warn(`Readiness Python unreachable: ${err.message}`);
      return res.status(503).json({
        error: 'AIServiceUnavailable',
        message: 'Service indisponible',
      });
    }

    return res.json({
      course: { _id: course._id, slug: course.slug, title: course.title },
      score: aiData.score,
      status: aiData.status,
      explanation: aiData.explanation,
      nextActions: aiData.next_actions,
      modules: (aiData.modules || []).map((m) => ({
        moduleId: m.module_id,
        title: m.title,
        status: m.status,
        bestScore: m.best_score,
        attempts: m.attempts,
        passingScore: m.passing_score,
      })),
      cached: aiData.cached,
    });
  } catch (err) {
    return next(err);
  }
}
