import mongoose from 'mongoose';

const { Schema } = mongoose;

/**
 * Notification in-app pour un utilisateur.
 *
 * Types prévus :
 *   - review_due   : un module SM-2 est dû aujourd'hui
 *   - course_new   : un nouveau cours pertinent vient d'être publié
 *   - quiz_done    : récap d'un quiz terminé (avec score)
 *   - badge        : badge / palier obtenu (extension future)
 *
 * Chaque notification est un message court + un lien optionnel + un payload
 * libre (métadonnées spécifiques au type).
 */
const notificationSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['review_due', 'course_new', 'quiz_done', 'badge'],
      required: true,
    },
    title: { type: String, required: true, maxlength: 200 },
    body: { type: String, default: '', maxlength: 500 },
    link: { type: String, default: null, maxlength: 300 },
    payload: { type: Schema.Types.Mixed, default: {} },

    readAt: { type: Date, default: null, index: true },
  },
  { timestamps: true },
);

notificationSchema.index({ user: 1, readAt: 1, createdAt: -1 });

const Notification = mongoose.model('Notification', notificationSchema);

export default Notification;
