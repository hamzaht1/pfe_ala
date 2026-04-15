import mongoose from 'mongoose';

const { Schema } = mongoose;

/**
 * Unité pédagogique au sein d'un Course.
 * Chaque module référence N ContentItem ordonnés et peut avoir des prérequis (autres modules).
 */
const moduleSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: '', maxlength: 1000 },

    course: {
      type: Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
      index: true,
    },

    order: { type: Number, required: true, default: 0 }, // ordre dans le course

    // Contenus ordonnés (vidéo -> pdf -> quiz par ex)
    items: [
      {
        type: Schema.Types.ObjectId,
        ref: 'ContentItem',
      },
    ],

    // Objectifs pédagogiques
    objectives: { type: [String], default: [] },

    // Prérequis : autres Module IDs à valider avant
    prerequisites: [
      {
        type: Schema.Types.ObjectId,
        ref: 'Module',
      },
    ],

    // Score minimum pour considérer le module validé (0-100)
    passingScore: { type: Number, default: 70, min: 0, max: 100 },

    estimatedDurationMin: { type: Number, default: null }, // minutes

    isPublished: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

moduleSchema.index({ course: 1, order: 1 });

const Module = mongoose.model('Module', moduleSchema);

export default Module;
