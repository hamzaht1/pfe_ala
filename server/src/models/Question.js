import mongoose from 'mongoose';

import { DOMAINE_VALUES, NIVEAU_VALUES } from './constants.js';

const { Schema } = mongoose;

const optionSchema = new Schema(
  {
    id: { type: String, required: true },   // 'a','b','c','d'
    text: { type: String, required: true },
  },
  { _id: false },
);

/**
 * Question de quiz — peut être générée automatiquement par le LLM (M9)
 * ou créée manuellement par un admin (M3 authoring).
 *
 * Paramètres IRT (M11) :
 *   - difficulty (b) : 0.0 = facile, 1.0 = expert
 *   - discrimination (a) : qualité de discrimination (1.0 par défaut)
 */
const questionSchema = new Schema(
  {
    module: {
      type: Schema.Types.ObjectId,
      ref: 'Module',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['mcq', 'true_false'],
      required: true,
    },
    text: { type: String, required: true, maxlength: 2000 },

    // MCQ
    options: { type: [optionSchema], default: [] },
    correctOptionId: { type: String, default: null },

    // True/False
    correctAnswer: { type: Boolean, default: null },

    explanation: { type: String, default: '', maxlength: 2000 },

    // IRT parameters
    difficulty: { type: Number, default: 0.5, min: 0, max: 1, index: true },
    discrimination: { type: Number, default: 1.0, min: 0.1, max: 3.0 },

    // Metadata
    domaine: { type: String, enum: DOMAINE_VALUES, default: null },
    niveau: { type: String, enum: NIVEAU_VALUES, default: null },
    tags: { type: [String], default: [] },

    // Tracking
    isGenerated: { type: Boolean, default: false },
    generatedFrom: {
      type: Schema.Types.ObjectId,
      ref: 'ContentItem',
      default: null,
    },
    timesAnswered: { type: Number, default: 0 },
    timesCorrect: { type: Number, default: 0 },

    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

questionSchema.index({ module: 1, isActive: 1, difficulty: 1 });

const Question = mongoose.model('Question', questionSchema);

export default Question;
