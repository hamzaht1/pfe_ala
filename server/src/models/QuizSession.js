import mongoose from 'mongoose';

const { Schema } = mongoose;

/**
 * Session de quiz d'un apprenant sur un module.
 * Chaque session enregistre les questions posées, le score,
 * et l'estimation theta IRT (M11).
 */
const quizSessionSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    module: {
      type: Schema.Types.ObjectId,
      ref: 'Module',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['in_progress', 'completed', 'abandoned'],
      default: 'in_progress',
      index: true,
    },

    // Questions ordonnées pour cette session
    questions: [{ type: Schema.Types.ObjectId, ref: 'Question' }],
    currentIndex: { type: Number, default: 0 },

    // Résultats
    totalQuestions: { type: Number, default: 0 },
    correctAnswers: { type: Number, default: 0 },
    score: { type: Number, default: null, min: 0, max: 100 }, // score final 0-100

    // IRT (M11)
    thetaEstimate: { type: Number, default: 0 }, // niveau estimé
    thetaHistory: { type: [Number], default: [] }, // évolution theta question par question

    // Timing
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
    timeLimitSec: { type: Number, default: null }, // null = pas de chrono
    timeSpentSec: { type: Number, default: 0 },
  },
  { timestamps: true },
);

quizSessionSchema.index({ user: 1, module: 1, status: 1 });

const QuizSession = mongoose.model('QuizSession', quizSessionSchema);

export default QuizSession;
