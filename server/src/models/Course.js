import mongoose from 'mongoose';

import { DOMAINE_VALUES, NIVEAU_VALUES } from './constants.js';

const { Schema } = mongoose;

/**
 * Formation complète, regroupe N Module.
 * Visible dans la bibliothèque (4.1) avec filtres par domaine/niveau/equipement.
 */
const courseSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    description: { type: String, default: '', maxlength: 2000 },

    domaine: {
      type: String,
      enum: DOMAINE_VALUES,
      required: true,
      index: true,
    },
    niveau: {
      type: String,
      enum: NIVEAU_VALUES,
      required: true,
      index: true,
    },

    // Équipement ciblé (texte libre : "Pompe centrifuge KSB", "Automate Siemens S7-1500"...)
    equipement: { type: String, default: null, trim: true, maxlength: 200 },

    // Tags additionnels (auto-générés ou manuels)
    tags: { type: [String], default: [] },

    coverImage: {
      url: { type: String, default: null },
      publicId: { type: String, default: null },
    },

    modules: [
      {
        type: Schema.Types.ObjectId,
        ref: 'Module',
      },
    ],

    estimatedDurationMin: { type: Number, default: null },

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    isPublished: { type: Boolean, default: false, index: true },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// Slug auto si absent
courseSchema.pre('validate', function generateSlug(next) {
  if (!this.slug && this.title) {
    this.slug = this.title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') // retire accents
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }
  next();
});

courseSchema.index({ domaine: 1, niveau: 1, isPublished: 1 });
courseSchema.index({ title: 'text', description: 'text', tags: 'text' });

const Course = mongoose.model('Course', courseSchema);

export default Course;
