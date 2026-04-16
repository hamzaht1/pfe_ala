import {
  Answer,
  Module,
  Question,
  QuizSession,
} from '../models/index.js';
import aiClient from '../services/aiClient.js';
import logger from '../config/logger.js';

/**
 * POST /api/modules/:moduleId/generate-quiz (admin)
 * Déclenche la génération côté Python, retourne le nombre de questions créées.
 */
export async function generateQuiz(req, res, next) {
  try {
    const { moduleId } = req.params;
    const { numQuestions = 10 } = req.body;

    const mod = await Module.findById(moduleId);
    if (!mod) {
      return res.status(404).json({ error: 'NotFound', message: 'Module introuvable' });
    }

    const { data } = await aiClient.post('/assessment/generate-quiz', {
      moduleId,
      numQuestions,
    });

    return res.status(201).json({
      generated: data.generated,
      moduleId,
    });
  } catch (err) {
    if (err.response) {
      return res.status(err.response.status).json({
        error: 'AIServiceError',
        message: err.response.data?.detail || err.message,
      });
    }
    return next(err);
  }
}

/**
 * GET /api/modules/:moduleId/questions
 * Liste les questions actives d'un module (admin pour review, ou quiz session builder).
 */
export async function listQuestions(req, res, next) {
  try {
    const questions = await Question.find({
      module: req.params.moduleId,
      isActive: true,
    }).sort({ difficulty: 1 });

    return res.json({ questions, total: questions.length });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/quiz/start
 * Démarre une session de quiz pour l'utilisateur courant.
 * Sélectionne N questions (par défaut toutes les actives du module).
 */
export async function startQuiz(req, res, next) {
  try {
    const { moduleId, numQuestions = 10, timeLimitSec = null } = req.body;

    const mod = await Module.findById(moduleId);
    if (!mod) {
      return res.status(404).json({ error: 'NotFound', message: 'Module introuvable' });
    }

    // Sélection des questions — pour l'instant random (IRT en M11)
    const allQuestions = await Question.find({
      module: moduleId,
      isActive: true,
    });

    if (allQuestions.length === 0) {
      return res.status(400).json({
        error: 'NoQuestions',
        message: 'Aucune question pour ce module — générez un quiz d\'abord',
      });
    }

    // Shuffle + cap au nombre demandé
    const shuffled = allQuestions.sort(() => Math.random() - 0.5);
    const selected = shuffled.slice(0, Math.min(numQuestions, shuffled.length));

    const session = await QuizSession.create({
      user: req.user._id,
      module: moduleId,
      questions: selected.map((q) => q._id),
      totalQuestions: selected.length,
      timeLimitSec,
    });

    // Retourne la première question
    const firstQ = selected[0];
    return res.status(201).json({
      session: {
        _id: session._id,
        totalQuestions: session.totalQuestions,
        currentIndex: 0,
        timeLimitSec: session.timeLimitSec,
        startedAt: session.startedAt,
      },
      question: sanitizeQuestion(firstQ),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/quiz/:sessionId/answer
 * Soumet une réponse et retourne le feedback + la prochaine question.
 */
export async function submitAnswer(req, res, next) {
  try {
    const session = await QuizSession.findById(req.params.sessionId);
    if (!session) {
      return res.status(404).json({ error: 'NotFound', message: 'Session introuvable' });
    }
    if (session.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Forbidden', message: 'Pas ta session' });
    }
    if (session.status !== 'in_progress') {
      return res.status(400).json({ error: 'BadRequest', message: 'Quiz déjà terminé' });
    }

    const { selectedOptionId, selectedAnswer, timeSpentMs = 0 } = req.body;
    const currentIdx = session.currentIndex;
    const questionId = session.questions[currentIdx];

    const question = await Question.findById(questionId);
    if (!question) {
      return res.status(500).json({ error: 'InternalError', message: 'Question disparue' });
    }

    // Vérifier la réponse
    let isCorrect = false;
    if (question.type === 'mcq') {
      isCorrect = selectedOptionId === question.correctOptionId;
    } else if (question.type === 'true_false') {
      isCorrect = selectedAnswer === question.correctAnswer;
    }

    // Persister la réponse
    await Answer.create({
      session: session._id,
      question: question._id,
      questionIndex: currentIdx,
      selectedOptionId,
      selectedAnswer,
      isCorrect,
      timeSpentMs,
    });

    // MAJ stats question
    question.timesAnswered += 1;
    if (isCorrect) question.timesCorrect += 1;
    await question.save();

    // MAJ session
    if (isCorrect) session.correctAnswers += 1;
    session.timeSpentSec += Math.round(timeSpentMs / 1000);
    session.currentIndex += 1;

    const isLastQuestion = session.currentIndex >= session.totalQuestions;

    if (isLastQuestion) {
      session.status = 'completed';
      session.score = Math.round(
        (session.correctAnswers / session.totalQuestions) * 100,
      );
      session.completedAt = new Date();
    }
    await session.save();

    // Prochaine question (si pas fini)
    let nextQuestion = null;
    if (!isLastQuestion) {
      const nextId = session.questions[session.currentIndex];
      const nextQ = await Question.findById(nextId);
      nextQuestion = nextQ ? sanitizeQuestion(nextQ) : null;
    }

    return res.json({
      feedback: {
        isCorrect,
        correctOptionId: question.type === 'mcq' ? question.correctOptionId : undefined,
        correctAnswer: question.type === 'true_false' ? question.correctAnswer : undefined,
        explanation: question.explanation,
      },
      session: {
        currentIndex: session.currentIndex,
        correctAnswers: session.correctAnswers,
        totalQuestions: session.totalQuestions,
        score: session.score,
        status: session.status,
        completedAt: session.completedAt,
      },
      nextQuestion,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/quiz/:sessionId
 * Récupère l'état d'une session (utile pour refresh page en cours).
 */
export async function getSession(req, res, next) {
  try {
    const session = await QuizSession.findById(req.params.sessionId)
      .populate('module', 'title');

    if (!session) {
      return res.status(404).json({ error: 'NotFound' });
    }
    if (session.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    let currentQuestion = null;
    if (session.status === 'in_progress') {
      const qId = session.questions[session.currentIndex];
      const q = await Question.findById(qId);
      currentQuestion = q ? sanitizeQuestion(q) : null;
    }

    return res.json({ session, currentQuestion });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/quiz/:sessionId/results
 * Résultats complets d'une session terminée.
 */
export async function getResults(req, res, next) {
  try {
    const session = await QuizSession.findById(req.params.sessionId)
      .populate('module', 'title passingScore');

    if (!session) return res.status(404).json({ error: 'NotFound' });
    if (session.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const answers = await Answer.find({ session: session._id })
      .sort({ questionIndex: 1 })
      .populate('question');

    return res.json({
      session,
      answers: answers.map((a) => ({
        questionIndex: a.questionIndex,
        question: {
          text: a.question.text,
          type: a.question.type,
          options: a.question.options,
          correctOptionId: a.question.correctOptionId,
          correctAnswer: a.question.correctAnswer,
          explanation: a.question.explanation,
          difficulty: a.question.difficulty,
        },
        selectedOptionId: a.selectedOptionId,
        selectedAnswer: a.selectedAnswer,
        isCorrect: a.isCorrect,
        timeSpentMs: a.timeSpentMs,
      })),
      passed: session.score >= (session.module?.passingScore || 70),
    });
  } catch (err) {
    return next(err);
  }
}

/** Retire la bonne réponse pour l'envoyer au client (anti-triche). */
function sanitizeQuestion(q) {
  return {
    _id: q._id,
    type: q.type,
    text: q.text,
    options: q.options,
    difficulty: q.difficulty,
    // PAS de correctOptionId / correctAnswer / explanation
  };
}
