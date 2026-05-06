import {
  isCloudinaryConfigured,
  uploadBuffer,
} from '../config/cloudinary.js';
import logger from '../config/logger.js';
import {
  chatAttachmentType,
  chatResourceType,
} from '../middleware/chatUpload.js';
import { Conversation, Message } from '../models/index.js';
import aiClient from '../services/aiClient.js';

const HISTORY_LIMIT = 20; // derniers messages envoyés au LLM

/**
 * GET /api/chat/conversations
 * Liste les conversations de l'utilisateur courant, triée par dernière activité.
 */
export async function listConversations(req, res, next) {
  try {
    const items = await Conversation.find({ user: req.user._id })
      .sort({ lastMessageAt: -1 })
      .limit(50)
      .lean();
    return res.json({ conversations: items });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/chat/conversations
 */
export async function createConversation(req, res, next) {
  try {
    const conv = await Conversation.create({
      user: req.user._id,
      title: 'Nouvelle conversation',
    });
    return res.status(201).json({ conversation: conv });
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /api/chat/conversations/:id
 */
export async function deleteConversation(req, res, next) {
  try {
    const conv = await Conversation.findOne({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!conv) {
      return res.status(404).json({ error: 'NotFound' });
    }
    await Message.deleteMany({ conversation: conv._id });
    await conv.deleteOne();
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/chat/conversations/:id/messages
 */
export async function listMessages(req, res, next) {
  try {
    const conv = await Conversation.findOne({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!conv) {
      return res.status(404).json({ error: 'NotFound' });
    }
    const messages = await Message.find({ conversation: conv._id })
      .sort({ createdAt: 1 })
      .lean();
    return res.json({ conversation: conv, messages });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/chat/conversations/:id/messages
 *
 * Multipart : champ `content` (string) + `files[]` (4 max, 20MB chacun).
 * Flow :
 *   1. Upload des fichiers sur Cloudinary
 *   2. Sauvegarde du message user
 *   3. Appel Python /chat/respond avec historique + attachements (URLs)
 *   4. Sauvegarde du message assistant
 *   5. Mise à jour conversation.lastMessageAt + title (1er message)
 */
export async function sendMessage(req, res, next) {
  try {
    const conv = await Conversation.findOne({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!conv) {
      return res.status(404).json({ error: 'NotFound' });
    }

    const content = (req.body.content || '').trim();
    const files = req.files || [];
    if (!content && files.length === 0) {
      return res.status(400).json({
        error: 'BadRequest',
        message: 'Message vide (texte ou pièces jointes requis)',
      });
    }

    // 1. Upload Cloudinary des fichiers
    let attachments = [];
    if (files.length > 0) {
      if (!isCloudinaryConfigured()) {
        return res.status(503).json({
          error: 'ServiceUnavailable',
          message: 'Cloudinary non configuré pour les pièces jointes',
        });
      }
      attachments = await Promise.all(
        files.map(async (f) => {
          const type = chatAttachmentType(f.mimetype);
          const cloud = await uploadBuffer(f.buffer, {
            folder: `pfe-formation/chat/${type}`,
            resource_type: chatResourceType(f.mimetype),
            use_filename: true,
            unique_filename: true,
          });
          return {
            type,
            filename: f.originalname,
            cloudinary: {
              publicId: cloud.public_id,
              url: cloud.url,
              secureUrl: cloud.secure_url,
              format: cloud.format || null,
              bytes: cloud.bytes || f.size,
            },
          };
        }),
      );
    }

    // 2. Save user message
    const userMsg = await Message.create({
      conversation: conv._id,
      role: 'user',
      content,
      attachments,
    });

    // 3. Préparer historique pour Python (derniers HISTORY_LIMIT messages)
    const historyDocs = await Message.find({ conversation: conv._id })
      .sort({ createdAt: -1 })
      .limit(HISTORY_LIMIT)
      .lean();
    historyDocs.reverse();

    const pythonMessages = historyDocs.map((m) => ({
      role: m.role,
      content: m.content,
      attachments: (m.attachments || []).map((a) => ({
        type: a.type,
        url: a.cloudinary?.secureUrl || a.cloudinary?.url,
        filename: a.filename,
      })),
    }));

    // 4. Appel Python
    let assistantPayload;
    try {
      const { data } = await aiClient.post('/chat/respond', {
        userId: req.user._id.toString(),
        messages: pythonMessages,
      });
      assistantPayload = data;
    } catch (err) {
      // Le message user est déjà sauvegardé. On enregistre une réponse d'erreur
      // assistant pour ne pas perdre le fil de la conversation.
      const detail = err.response?.data?.detail || err.message;
      logger.warn(`Chat Python failed: ${detail}`);
      const fallback = await Message.create({
        conversation: conv._id,
        role: 'assistant',
        content: `Désolé, le service IA a rencontré une erreur : ${detail}`,
      });
      conv.lastMessageAt = new Date();
      conv.messageCount = (conv.messageCount || 0) + 2;
      await conv.save();
      return res.status(err.response?.status || 502).json({
        userMessage: userMsg,
        assistantMessage: fallback,
        error: 'AIServiceError',
        message: detail,
      });
    }

    // 5. Save assistant message
    const assistantMsg = await Message.create({
      conversation: conv._id,
      role: 'assistant',
      content: assistantPayload.content,
      provider: assistantPayload.provider,
      model: assistantPayload.model,
      fallbackUsed: !!assistantPayload.fallback_used,
      latencyMs: assistantPayload.latency_ms,
    });

    // 6. Mise à jour conversation
    conv.lastMessageAt = new Date();
    conv.messageCount = (conv.messageCount || 0) + 2;
    if (conv.title === 'Nouvelle conversation' && content) {
      conv.title = content.slice(0, 60);
    }
    await conv.save();

    return res.json({
      userMessage: userMsg,
      assistantMessage: assistantMsg,
      conversation: conv,
      pdfExtractions: assistantPayload.pdf_extractions || [],
    });
  } catch (err) {
    return next(err);
  }
}
