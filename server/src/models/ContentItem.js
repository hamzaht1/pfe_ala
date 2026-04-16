import mongoose from 'mongoose';

import { CONTENT_TYPE_VALUES, CONTENT_TYPES } from './constants.js';

const { Schema } = mongoose;

/**
 * Élément de contenu atomique (vidéo, PDF, page HTML, quiz).
 * Stocké sur Cloudinary (sauf HTML et quiz qui vivent en base).
 */
const contentItemSchema = new Schema(
  {
    type: {
      type: String,
      enum: CONTENT_TYPE_VALUES,
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: '', maxlength: 1000 },

    // Pour VIDEO et PDF : URL Cloudinary + métadonnées d'upload
    cloudinary: {
      publicId: { type: String, default: null },
      url: { type: String, default: null },
      secureUrl: { type: String, default: null },
      format: { type: String, default: null },
      bytes: { type: Number, default: null },
      duration: { type: Number, default: null }, // secondes (vidéo uniquement)
    },

    // Pour HTML : contenu riche directement
    htmlContent: { type: String, default: null },

    // Pour VIDEO : transcription Whisper (M8, remplie par FastAPI)
    transcript: {
      text: { type: String, default: null },
      language: { type: String, default: 'fr' },
      segments: { type: [Schema.Types.Mixed], default: [] }, // [{start, end, text}]
      vttText: { type: String, default: null }, // contenu WebVTT prêt à servir
      duration: { type: Number, default: null },
      status: {
        type: String,
        enum: ['pending', 'processing', 'done', 'failed'],
        default: 'pending',
        index: true,
      },
      error: { type: String, default: null },
      processedAt: { type: Date, default: null },
    },

    // Auto-tagging LLM (M6) — rempli par FastAPI
    aiTags: {
      domaine: { type: String, default: null },
      niveau: { type: String, default: null },
      equipement: { type: String, default: null },
      summary: { type: String, default: null }, // résumé FR généré
      confidence: { type: Number, default: null }, // 0-1
      generatedAt: { type: Date, default: null },
    },

    // Statut du pipeline de traitement (M6) — rempli par FastAPI
    processing: {
      status: {
        type: String,
        enum: ['idle', 'queued', 'extracting', 'tagging', 'embedding', 'done', 'failed'],
        default: 'idle',
        index: true,
      },
      error: { type: String, default: null },
      startedAt: { type: Date, default: null },
      completedAt: { type: Date, default: null },
      pageCount: { type: Number, default: null },
      charCount: { type: Number, default: null },
      chunksCount: { type: Number, default: null },
    },

    uploadedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
  },
  { timestamps: true },
);

// Validation : pour VIDEO/PDF, cloudinary.url requis
contentItemSchema.pre('validate', function validateUrl(next) {
  const needsUpload = this.type === CONTENT_TYPES.VIDEO || this.type === CONTENT_TYPES.PDF;
  if (needsUpload && !this.cloudinary?.url) {
    return next(new Error('cloudinary.url requis pour les contenus VIDEO/PDF'));
  }
  if (this.type === CONTENT_TYPES.HTML && !this.htmlContent) {
    return next(new Error('htmlContent requis pour les contenus HTML'));
  }
  return next();
});

const ContentItem = mongoose.model('ContentItem', contentItemSchema);

export default ContentItem;
