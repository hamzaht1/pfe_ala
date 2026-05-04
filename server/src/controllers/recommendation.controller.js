import { Course } from '../models/index.js';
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
