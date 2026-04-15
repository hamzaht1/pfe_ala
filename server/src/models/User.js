import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import validator from 'validator';

import { ROLES, ROLE_VALUES } from './constants.js';

const { Schema } = mongoose;

const userSchema = new Schema(
  {
    email: {
      type: String,
      required: [true, 'Email requis'],
      unique: true,
      lowercase: true,
      trim: true,
      validate: [validator.isEmail, 'Email invalide'],
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false, // ne jamais retourner par défaut
    },
    firstName: { type: String, required: true, trim: true, maxlength: 50 },
    lastName: { type: String, required: true, trim: true, maxlength: 50 },
    role: {
      type: String,
      enum: ROLE_VALUES,
      default: ROLES.APPRENANT,
      index: true,
    },
    // Spécifique apprenant : équipe/manager de rattachement
    team: {
      type: Schema.Types.ObjectId,
      ref: 'Team',
      default: null,
    },
    // Métadonnées de formation
    jobTitle: { type: String, default: null, trim: true, maxlength: 100 },
    department: { type: String, default: null, trim: true, maxlength: 100 },

    isActive: { type: Boolean, default: true, index: true },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// Index composé utile pour les listings admin
userSchema.index({ role: 1, isActive: 1 });

// === Hooks ===

/**
 * Hash le mot de passe uniquement s'il a été modifié (ou à la création).
 * Les callers doivent affecter `user.passwordHash = plainText` — le hook s'occupe du hash.
 */
userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('passwordHash')) return next();
  try {
    const salt = await bcrypt.genSalt(10);
    this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
    next();
  } catch (err) {
    next(err);
  }
});

// === Méthodes ===

userSchema.methods.comparePassword = async function comparePassword(plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

userSchema.methods.toJSON = function toJSON() {
  const obj = this.toObject();
  delete obj.passwordHash;
  delete obj.__v;
  return obj;
};

userSchema.virtual('fullName').get(function getFullName() {
  return `${this.firstName} ${this.lastName}`;
});

const User = mongoose.model('User', userSchema);

export default User;
