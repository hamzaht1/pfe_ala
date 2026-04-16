import mongoose from 'mongoose';

const { Schema } = mongoose;

/**
 * Réponse individuelle à une question dans une session de quiz.
 * Historique complet conservé pour l'analyse IRT et les révisions SM-2.
 */
const answerSchema = new Schema(
  {
    session: {
      type: Schema.Types.ObjectId,
      ref: 'QuizSession',
      required: true,
      index: true,
    },
    question: {
      type: Schema.Types.ObjectId,
      ref: 'Question',
      required: true,
    },
    questionIndex: { type: Number, required: true },

    // MCQ
    selectedOptionId: { type: String, default: null },
    // True/False
    selectedAnswer: { type: Boolean, default: null },

    isCorrect: { type: Boolean, required: true },
    timeSpentMs: { type: Number, default: 0 },
    answeredAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

answerSchema.index({ session: 1, questionIndex: 1 });

const Answer = mongoose.model('Answer', answerSchema);

export default Answer;
