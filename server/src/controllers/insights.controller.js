import { Answer, QuizSession } from '../models/index.js';
import { DOMAINE_VALUES } from '../models/constants.js';

/**
 * GET /api/insights/domain-mastery
 *
 * Agrège les réponses de l'utilisateur courant par domaine de question.
 * Retourne les 6 domaines (même ceux jamais joués → 0) pour qu'un radar
 * chart puisse afficher la silhouette complète.
 */
export async function getDomainMastery(req, res, next) {
  try {
    const userId = req.user._id;

    // Sessions de l'utilisateur (toutes statuts, pour avoir les abandonnées aussi)
    const sessions = await QuizSession.find({ user: userId })
      .select('_id')
      .lean();
    const sessionIds = sessions.map((s) => s._id);

    if (sessionIds.length === 0) {
      return res.json({
        domains: DOMAINE_VALUES.map((d) => ({
          domaine: d,
          answered: 0,
          correct: 0,
          correctRate: 0,
        })),
        totalAnswered: 0,
      });
    }

    // Agrège Answer par question.domaine
    const rows = await Answer.aggregate([
      { $match: { session: { $in: sessionIds } } },
      {
        $lookup: {
          from: 'questions',
          localField: 'question',
          foreignField: '_id',
          as: 'q',
        },
      },
      { $unwind: '$q' },
      { $match: { 'q.domaine': { $ne: null } } },
      {
        $group: {
          _id: '$q.domaine',
          answered: { $sum: 1 },
          correct: { $sum: { $cond: ['$isCorrect', 1, 0] } },
        },
      },
    ]);

    const byDomain = new Map(rows.map((r) => [r._id, r]));

    // On force la liste des 6 domaines (radar à branches fixes)
    const domains = DOMAINE_VALUES.map((d) => {
      const row = byDomain.get(d);
      if (!row) {
        return { domaine: d, answered: 0, correct: 0, correctRate: 0 };
      }
      const correctRate =
        row.answered > 0 ? Math.round((100 * row.correct) / row.answered) : 0;
      return {
        domaine: d,
        answered: row.answered,
        correct: row.correct,
        correctRate,
      };
    });

    const totalAnswered = domains.reduce((s, d) => s + d.answered, 0);

    return res.json({ domains, totalAnswered });
  } catch (err) {
    return next(err);
  }
}
