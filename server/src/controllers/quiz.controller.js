import {
  Answer,
  Module,
  Progress,
  Question,
  QuizSession,
  ReviewSchedule,
} from '../models/index.js';
import aiClient from '../services/aiClient.js';
import logger from '../config/logger.js';
import { notify } from '../services/notificationService.js';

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

    const questionCount = await Question.countDocuments({
      module: moduleId,
      isActive: true,
    });

    if (questionCount === 0) {
      return res.status(400).json({
        error: 'NoQuestions',
        message: 'Aucune question pour ce module — générez un quiz d\'abord',
      });
    }

    const totalQ = Math.min(numQuestions, questionCount);

    // IRT adaptatif : sélectionner la première question optimale via Python
    let firstQ;
    try {
      const { data: irtData } = await aiClient.post('/assessment/irt/next-question', {
        theta: 0,
        answeredIds: [],
        moduleId,
      });
      if (irtData.question_id) {
        firstQ = await Question.findById(irtData.question_id);
      }
    } catch (e) {
      logger.warn(`IRT fallback (Python unreachable): ${e.message}`);
    }
    if (!firstQ) {
      firstQ = await Question.findOne({ module: moduleId, isActive: true });
    }

    const session = await QuizSession.create({
      user: req.user._id,
      module: moduleId,
      questions: [firstQ._id],
      totalQuestions: totalQ,
      timeLimitSec,
      thetaEstimate: 0,
      thetaHistory: [0],
    });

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

    // IRT : mise à jour theta
    let currentTheta = session.thetaEstimate || 0;
    try {
      const { data: irtUpdate } = await aiClient.post('/assessment/irt/update-theta', {
        theta: currentTheta,
        difficulty: question.difficulty,
        isCorrect,
      });
      currentTheta = irtUpdate.new_theta;
    } catch {
      // Fallback simple : +0.3 si correct, -0.3 sinon
      currentTheta += isCorrect ? 0.3 : -0.3;
    }
    session.thetaEstimate = currentTheta;
    session.thetaHistory.push(currentTheta);

    const isLastQuestion = session.currentIndex >= session.totalQuestions;

    if (isLastQuestion) {
      session.status = 'completed';
      session.score = Math.round(
        (session.correctAnswers / session.totalQuestions) * 100,
      );
      session.completedAt = new Date();
      await session.save();

      // Notification fin de quiz (best-effort, ne pas bloquer)
      void notify(req.user._id, {
        type: 'quiz_done',
        title: `Quiz terminé : ${session.score}/100`,
        body:
          session.score >= 70
            ? 'Bravo, module validé !'
            : 'Tu peux retenter pour améliorer ton score.',
        link: `/quiz/${session.module}`,
        payload: {
          sessionId: session._id.toString(),
          moduleId: session.module.toString(),
          score: session.score,
        },
      });

      // SM-2 : calculer la prochaine date de révision
      try {
        const existing = await ReviewSchedule.findOne({
          user: req.user._id,
          module: session.module,
        });

        const sm2Input = {
          score: session.score,
          easeFactor: existing?.easeFactor || 2.5,
          interval: existing?.interval || 1,
          repetitions: existing?.repetitions || 0,
        };

        const { data: sm2Result } = await aiClient.post(
          '/assessment/sm2/compute',
          sm2Input,
        );

        await ReviewSchedule.findOneAndUpdate(
          { user: req.user._id, module: session.module },
          {
            $set: {
              easeFactor: sm2Result.ease_factor,
              interval: sm2Result.interval,
              repetitions: sm2Result.repetitions,
              nextReviewDate: new Date(sm2Result.next_review_date),
              lastReviewDate: new Date(),
              lastScore: sm2Result.quality,
            },
            $inc: { totalReviews: 1 },
          },
          { upsert: true, new: true },
        );
        logger.info(
          `SM-2 updated: module=${session.module}, next in ${sm2Result.interval} days`,
        );
      } catch (e) {
        logger.warn(`SM-2 computation failed: ${e.message}`);
      }

      // Progress : MAJ best score + statut
      try {
        const mod = await Module.findById(session.module);
        const passingScore = mod?.passingScore || 70;
        const passed = session.score >= passingScore;
        const existing = await Progress.findOne({
          user: req.user._id,
          module: session.module,
        });

        const update = {
          lastAttemptAt: new Date(),
        };
        if (!existing || session.score > (existing.bestScore || 0)) {
          update.bestScore = session.score;
        }
        if (passed) {
          update.status = 'completed';
          if (!existing?.completedAt) update.completedAt = new Date();
        } else if (!existing || existing.status === 'available') {
          update.status = 'in_progress';
        }

        await Progress.findOneAndUpdate(
          { user: req.user._id, module: session.module },
          { $set: update, $inc: { attempts: 1 }, $setOnInsert: { course: mod?.course } },
          { upsert: true },
        );
      } catch (e) {
        logger.warn(`Progress update failed: ${e.message}`);
      }
    } else {
      await session.save();
    }

    // IRT : sélection adaptative de la prochaine question
    let nextQuestion = null;
    if (!isLastQuestion) {
      const answeredIds = session.questions.map((q) => q.toString());
      try {
        const { data: irtNext } = await aiClient.post('/assessment/irt/next-question', {
          theta: currentTheta,
          answeredIds,
          moduleId: session.module.toString(),
        });
        if (irtNext.question_id) {
          const nextQ = await Question.findById(irtNext.question_id);
          if (nextQ) {
            session.questions.push(nextQ._id);
            await session.save();
            nextQuestion = sanitizeQuestion(nextQ);
          }
        }
      } catch {
        // Fallback : question random non encore posée
      }
      if (!nextQuestion) {
        const fallback = await Question.findOne({
          module: session.module,
          isActive: true,
          _id: { $nin: session.questions },
        });
        if (fallback) {
          session.questions.push(fallback._id);
          await session.save();
          nextQuestion = sanitizeQuestion(fallback);
        }
      }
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
