import {
  Answer,
  Course,
  Module,
  Progress,
  Question,
  QuizSession,
  User,
} from '../models/index.js';

/**
 * GET /api/admin/analytics
 *
 * Vue d'ensemble de la plateforme pour les admins.
 * Toutes les agrégations sont faites en parallèle, sans cache —
 * un admin consulte cette page rarement, la fraîcheur prime.
 */
export async function getAnalytics(req, res, next) {
  try {
    const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [
      userStats,
      courseStats,
      sessionsLast30,
      sessionsByDay,
      avgScoreLast30,
      coursesCompletion,
      weakModules,
      topPerformers,
    ] = await Promise.all([
      _userStats(),
      _courseStats(),
      QuizSession.countDocuments({
        createdAt: { $gte: since30d },
        status: 'completed',
      }),
      _sessionsByDay(since30d),
      _avgScore(since30d),
      _coursesCompletion(),
      _weakModules(),
      _topPerformers(),
    ]);

    return res.json({
      generatedAt: new Date(),
      users: userStats,
      courses: courseStats,
      activity: {
        completedLast30d: sessionsLast30,
        avgScoreLast30d: avgScoreLast30,
        byDay: sessionsByDay,
      },
      coursesCompletion,
      weakModules,
      topPerformers,
    });
  } catch (err) {
    return next(err);
  }
}

async function _userStats() {
  const [total, active, byRole] = await Promise.all([
    User.countDocuments({}),
    User.countDocuments({ isActive: true }),
    User.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$role', count: { $sum: 1 } } },
    ]),
  ]);
  const roles = Object.fromEntries(byRole.map((r) => [r._id, r.count]));
  return { total, active, byRole: roles };
}

async function _courseStats() {
  const [total, published, byDomaine] = await Promise.all([
    Course.countDocuments({}),
    Course.countDocuments({ isPublished: true }),
    Course.aggregate([
      { $match: { isPublished: true } },
      { $group: { _id: '$domaine', count: { $sum: 1 } } },
    ]),
  ]);
  return {
    total,
    published,
    draft: total - published,
    byDomaine: Object.fromEntries(byDomaine.map((d) => [d._id, d.count])),
  };
}

async function _sessionsByDay(since) {
  const rows = await QuizSession.aggregate([
    { $match: { createdAt: { $gte: since }, status: 'completed' } },
    {
      $group: {
        _id: {
          $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
        },
        count: { $sum: 1 },
        avgScore: { $avg: '$score' },
      },
    },
    { $sort: { _id: 1 } },
  ]);
  return rows.map((r) => ({
    date: r._id,
    count: r.count,
    avgScore: r.avgScore != null ? Math.round(r.avgScore) : null,
  }));
}

async function _avgScore(since) {
  const rows = await QuizSession.aggregate([
    { $match: { createdAt: { $gte: since }, status: 'completed' } },
    { $group: { _id: null, avg: { $avg: '$score' } } },
  ]);
  return rows[0]?.avg != null ? Math.round(rows[0].avg) : null;
}

async function _coursesCompletion() {
  // Pour chaque cours publié : nombre d'apprenants distincts ayant Progress
  // et nombre ayant completé tous les modules.
  const courses = await Course.find({ isPublished: true })
    .select('_id title domaine modules')
    .lean();

  const out = [];
  for (const c of courses) {
    const totalModules = (c.modules || []).length;
    if (totalModules === 0) {
      out.push({
        courseId: c._id,
        title: c.title,
        domaine: c.domaine,
        enrolled: 0,
        completed: 0,
        completionRate: null,
        totalModules: 0,
      });
      continue;
    }
    const rows = await Progress.aggregate([
      { $match: { course: c._id } },
      {
        $group: {
          _id: '$user',
          completedCount: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
          },
        },
      },
    ]);
    const enrolled = rows.length;
    const completed = rows.filter((r) => r.completedCount >= totalModules).length;
    out.push({
      courseId: c._id,
      title: c.title,
      domaine: c.domaine,
      enrolled,
      completed,
      completionRate: enrolled > 0 ? Math.round((100 * completed) / enrolled) : null,
      totalModules,
    });
  }
  out.sort((a, b) => (b.enrolled || 0) - (a.enrolled || 0));
  return out;
}

async function _weakModules() {
  // Top 10 modules avec le taux d'erreur global le plus élevé.
  const rows = await Answer.aggregate([
    {
      $lookup: {
        from: 'questions',
        localField: 'question',
        foreignField: '_id',
        as: 'q',
      },
    },
    { $unwind: '$q' },
    {
      $group: {
        _id: '$q.module',
        answered: { $sum: 1 },
        wrong: { $sum: { $cond: [{ $eq: ['$isCorrect', false] }, 1, 0] } },
      },
    },
    { $match: { answered: { $gte: 5 } } },
    {
      $project: {
        moduleId: '$_id',
        answered: 1,
        wrong: 1,
        errorRate: {
          $round: [{ $multiply: [{ $divide: ['$wrong', '$answered'] }, 100] }, 0],
        },
      },
    },
    { $sort: { errorRate: -1 } },
    { $limit: 10 },
  ]);

  if (rows.length === 0) return [];

  const ids = rows.map((r) => r.moduleId);
  const modules = await Module.find({ _id: { $in: ids } })
    .select('title course')
    .populate('course', 'title slug domaine')
    .lean();
  const byId = new Map(modules.map((m) => [m._id.toString(), m]));

  return rows.map((r) => {
    const m = byId.get(r.moduleId.toString());
    return {
      moduleId: r.moduleId,
      title: m?.title || '?',
      courseTitle: m?.course?.title,
      courseSlug: m?.course?.slug,
      domaine: m?.course?.domaine,
      answered: r.answered,
      wrong: r.wrong,
      errorRate: r.errorRate,
    };
  });
}

async function _topPerformers() {
  const rows = await Progress.aggregate([
    { $match: { status: 'completed' } },
    {
      $group: {
        _id: '$user',
        completedCount: { $sum: 1 },
        avgBestScore: { $avg: '$bestScore' },
      },
    },
    { $sort: { completedCount: -1, avgBestScore: -1 } },
    { $limit: 5 },
  ]);
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r._id);
  const users = await User.find({ _id: { $in: ids } })
    .select('firstName lastName jobTitle department role')
    .lean();
  const byId = new Map(users.map((u) => [u._id.toString(), u]));
  return rows
    .map((r) => {
      const u = byId.get(r._id.toString());
      if (!u) return null;
      return {
        userId: r._id,
        fullName: `${u.firstName} ${u.lastName}`,
        jobTitle: u.jobTitle,
        department: u.department,
        completedCount: r.completedCount,
        avgBestScore:
          r.avgBestScore != null ? Math.round(r.avgBestScore) : null,
      };
    })
    .filter(Boolean);
}
