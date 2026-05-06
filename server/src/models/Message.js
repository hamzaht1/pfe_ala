import mongoose from 'mongoose';

const { Schema } = mongoose;

/**
 * Pièce jointe d'un message : image (vision) ou PDF (extrait texte).
 */
const attachmentSchema = new Schema(
  {
    type: {
      type: String,
      enum: ['image', 'pdf'],
      required: true,
    },
    filename: { type: String, default: null, maxlength: 200 },
    cloudinary: {
      publicId: { type: String, default: null },
      url: { type: String, default: null },
      secureUrl: { type: String, default: null },
      format: { type: String, default: null },
      bytes: { type: Number, default: null },
    },
    // Pour PDF : texte extrait par PyMuPDF, prepend au prompt
    extractedText: { type: String, default: null },
  },
  { _id: false },
);

const messageSchema = new Schema(
  {
    conversation: {
      type: Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true,
    },
    content: { type: String, default: '', maxlength: 32_000 },
    attachments: { type: [attachmentSchema], default: [] },

    // Métadonnées LLM (si role=assistant)
    provider: { type: String, default: null },
    model: { type: String, default: null },
    fallbackUsed: { type: Boolean, default: false },
    latencyMs: { type: Number, default: null },
  },
  { timestamps: true },
);

messageSchema.index({ conversation: 1, createdAt: 1 });

const Message = mongoose.model('Message', messageSchema);
export default Message;
