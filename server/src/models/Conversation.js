import mongoose from 'mongoose';

const { Schema } = mongoose;

/**
 * Conversation de chat IA. Une conversation appartient à un user et regroupe
 * des Messages. Le titre est généré à partir du premier message user.
 */
const conversationSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      default: 'Nouvelle conversation',
      trim: true,
      maxlength: 200,
    },
    lastMessageAt: { type: Date, default: Date.now, index: true },
    messageCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

conversationSchema.index({ user: 1, lastMessageAt: -1 });

const Conversation = mongoose.model('Conversation', conversationSchema);
export default Conversation;
