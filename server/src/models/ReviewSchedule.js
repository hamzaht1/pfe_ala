import mongoose from 'mongoose';

const { Schema } = mongoose;

/**
 * Planning de révision espacée SM-2 (Anki/Ebbinghaus).
 * Un doc par user + module. Après chaque quiz, l'intervalle est recalculé
 * par l'algorithme SM-2 côté Python (M12).
 */
const reviewScheduleSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    module: {
      type: Schema.Types.ObjectId,
      ref: 'Module',
      required: true,
    },
    // SM-2 state
    easeFactor: { type: Number, default: 2.5, min: 1.3 }, // facteur de facilité
    interval: { type: Number, default: 1 },                // jours jusqu'à prochaine révision
    repetitions: { type: Number, default: 0 },              // nombre de bonnes réponses consécutives

    // Scheduling
    nextReviewDate: { type: Date, required: true, index: true },
    lastReviewDate: { type: Date, default: null },
    lastScore: { type: Number, default: null }, // 0-5 SM-2 quality

    // Stats
    totalReviews: { type: Number, default: 0 },
  },
  { timestamps: true },
);

reviewScheduleSchema.index({ user: 1, module: 1 }, { unique: true });
// Requête principale : "quelles révisions pour cet user aujourd'hui ?"
reviewScheduleSchema.index({ user: 1, nextReviewDate: 1 });

const ReviewSchedule = mongoose.model('ReviewSchedule', reviewScheduleSchema);

export default ReviewSchedule;
