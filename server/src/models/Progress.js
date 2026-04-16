import mongoose from 'mongoose';

const { Schema } = mongoose;

/**
 * Progression d'un utilisateur sur un module.
 * Sert au verrouillage des prérequis (M13) et au dashboard apprenant (Sprint 3).
 */
const progressSchema = new Schema(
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
    course: {
      type: Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
    },
    status: {
      type: String,
      enum: ['locked', 'available', 'in_progress', 'completed'],
      default: 'available',
      index: true,
    },
    bestScore: { type: Number, default: null, min: 0, max: 100 },
    attempts: { type: Number, default: 0 },
    lastAttemptAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// Un seul doc par user+module
progressSchema.index({ user: 1, module: 1 }, { unique: true });
progressSchema.index({ user: 1, course: 1 });

const Progress = mongoose.model('Progress', progressSchema);

export default Progress;
