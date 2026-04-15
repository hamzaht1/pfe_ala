import mongoose from 'mongoose';

const { Schema } = mongoose;

/**
 * Équipe de techniciens, supervisée par un manager.
 * Permet au dashboard manager (4.12) d'agréger les métriques de ses techniciens.
 */
const teamSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, default: '', trim: true, maxlength: 500 },
    manager: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    site: { type: String, default: null, trim: true, maxlength: 100 },
  },
  { timestamps: true },
);

const Team = mongoose.model('Team', teamSchema);

export default Team;
