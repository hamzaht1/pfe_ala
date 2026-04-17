import { ReviewSchedule } from '../models/index.js';

/**
 * GET /api/reviews/due
 * Retourne les révisions à faire aujourd'hui pour l'utilisateur courant.
 */
export async function getDueReviews(req, res, next) {
  try {
    const now = new Date();
    const reviews = await ReviewSchedule.find({
      user: req.user._id,
      nextReviewDate: { $lte: now },
    })
      .sort({ nextReviewDate: 1 })
      .populate('module', 'title course')
      .limit(20);

    return res.json({ reviews, total: reviews.length });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/reviews
 * Toutes les révisions de l'utilisateur (calendrier complet).
 */
export async function getAllReviews(req, res, next) {
  try {
    const reviews = await ReviewSchedule.find({ user: req.user._id })
      .sort({ nextReviewDate: 1 })
      .populate('module', 'title course');

    return res.json({ reviews, total: reviews.length });
  } catch (err) {
    return next(err);
  }
}
