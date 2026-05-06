import {
  destroyResource,
  isCloudinaryConfigured,
  uploadBuffer,
} from '../config/cloudinary.js';
import logger from '../config/logger.js';
import { cloudinaryResourceType } from '../middleware/upload.js';
import { CONTENT_TYPES, ContentItem, DocumentChunk } from '../models/index.js';
import {
  triggerPdfProcessing,
  triggerVideoTranscription,
} from '../services/aiClient.js';

/**
 * Déduit le ContentItem.type à partir du MIME quand l'utilisateur
 * ne l'a pas explicitement fourni.
 */
function inferContentType(mime) {
  if (mime === 'application/pdf') return CONTENT_TYPES.PDF;
  if (mime.startsWith('video/')) return CONTENT_TYPES.VIDEO;
  if (mime.startsWith('image/')) return null; // les images ne sont pas des ContentItem en soi
  return null;
}

/**
 * POST /api/content
 * Upload un fichier → Cloudinary → crée un ContentItem.
 */
export async function uploadContent(req, res, next) {
  try {
    if (!isCloudinaryConfigured()) {
      return res.status(503).json({
        error: 'ServiceUnavailable',
        message: 'Cloudinary non configuré côté serveur — ajouter les clés dans .env',
      });
    }

    if (!req.file) {
      return res.status(400).json({
        error: 'BadRequest',
        message: 'Fichier manquant (champ form-data attendu : "file")',
      });
    }

    const { title, description } = req.body;
    const type = req.body.type || inferContentType(req.file.mimetype);
    if (!type) {
      return res.status(400).json({
        error: 'BadRequest',
        message: 'Impossible de déduire le type — fournir explicitement body.type',
      });
    }

    const resourceType = cloudinaryResourceType(req.file.mimetype);
    const folder = `pfe-formation/${type}`;

    logger.info(
      `Uploading ${req.file.originalname} (${Math.round(req.file.size / 1024)}KB, ${req.file.mimetype}) → Cloudinary/${folder}`,
    );

    const cloudResult = await uploadBuffer(req.file.buffer, {
      folder,
      resource_type: resourceType,
      // Conserve l'extension dans l'URL pour les PDF
      use_filename: true,
      unique_filename: true,
    });

    const doc = await ContentItem.create({
      type,
      title,
      description,
      cloudinary: {
        publicId: cloudResult.public_id,
        url: cloudResult.url,
        secureUrl: cloudResult.secure_url,
        format: cloudResult.format || null,
        bytes: cloudResult.bytes || req.file.size,
        duration: cloudResult.duration || null,
      },
      uploadedBy: req.user._id,
      // Pour les vidéos, la transcription sera déclenchée en M8
      transcript:
        type === CONTENT_TYPES.VIDEO ? { status: 'pending' } : undefined,
      // Pour les PDF, on va déclencher le pipeline d'auto-tagging (M6)
      processing: type === CONTENT_TYPES.PDF ? { status: 'queued' } : undefined,
    });

    // Fire-and-forget : déclencher le bon pipeline selon le type
    if (type === CONTENT_TYPES.PDF) {
      triggerPdfProcessing(doc._id.toString()).catch((e) =>
        logger.warn(`PDF queue failed: ${e.message}`),
      );
    } else if (type === CONTENT_TYPES.VIDEO) {
      triggerVideoTranscription(doc._id.toString()).catch((e) =>
        logger.warn(`Transcription queue failed: ${e.message}`),
      );
    }

    return res.status(201).json({ content: doc });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/content/:id/process
 * Relance manuellement le pipeline (PDF auto-tagging ou vidéo transcription).
 */
export async function reprocessContent(req, res, next) {
  try {
    const item = await ContentItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'NotFound', message: 'Contenu introuvable' });
    }

    let queued = false;
    if (item.type === CONTENT_TYPES.PDF) {
      item.processing = {
        ...(item.processing?.toObject?.() || {}),
        status: 'queued',
        error: null,
      };
      await item.save();
      queued = await triggerPdfProcessing(item._id.toString());
    } else if (item.type === CONTENT_TYPES.VIDEO) {
      item.transcript = {
        ...(item.transcript?.toObject?.() || {}),
        status: 'pending',
        error: null,
      };
      await item.save();
      queued = await triggerVideoTranscription(item._id.toString());
    } else {
      return res.status(400).json({
        error: 'BadRequest',
        message: 'Retraitement indisponible pour ce type de contenu',
      });
    }

    if (!queued) {
      return res.status(502).json({
        error: 'AIServiceUnreachable',
        message: 'Service Python indisponible',
      });
    }
    return res.json({ ok: true, content: item });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/content/:id/summarize-video
 * Génère (ou retourne en cache) un résumé structuré de la transcription
 * vidéo via le service Python.
 */
export async function summarizeVideo(req, res, next) {
  try {
    const item = await ContentItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'NotFound' });
    }
    if (item.type !== CONTENT_TYPES.VIDEO) {
      return res
        .status(400)
        .json({ error: 'BadRequest', message: 'Le résumé est réservé aux vidéos' });
    }

    const forceRefresh = req.body?.forceRefresh === true || req.query.refresh === '1';

    let aiData;
    try {
      const { data } = await aiClient.post('/content/summarize-video', {
        contentItemId: item._id.toString(),
        forceRefresh,
      });
      aiData = data;
    } catch (err) {
      if (err.response) {
        return res.status(err.response.status).json({
          error: 'AIServiceError',
          message: err.response.data?.detail || err.message,
        });
      }
      logger.warn(`Video summary Python unreachable: ${err.message}`);
      return res
        .status(503)
        .json({ error: 'AIServiceUnavailable', message: 'Service IA indisponible' });
    }

    return res.json({
      summary: aiData.summary,
      cached: aiData.cached,
      provider: aiData.provider,
      fallbackUsed: aiData.fallback_used,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/content/:id/subtitles.vtt
 * Sert le fichier WebVTT prêt pour la balise <track>. Pas de JWT : le VTT
 * est référencé comme src par la balise HTML5 video qui n'envoie pas
 * Authorization header. Sécurité par obscurité de l'ID ObjectID.
 * (En prod on pourrait signer l'URL ou passer par un endpoint authentifié
 *  qui redirige avec un token court.)
 */
export async function getSubtitlesVtt(req, res, next) {
  try {
    const item = await ContentItem.findById(req.params.id).select(
      'type transcript',
    );
    if (!item || item.type !== CONTENT_TYPES.VIDEO) {
      return res.status(404).send('Not found');
    }
    if (item.transcript?.status !== 'done' || !item.transcript?.vttText) {
      return res.status(404).send('Transcript not available');
    }

    res.setHeader('Content-Type', 'text/vtt; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.send(item.transcript.vttText);
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/content
 * Liste paginée, avec filtres optionnels (type, recherche texte).
 */
export async function listContent(req, res, next) {
  try {
    const { type, q, limit, page } = req.query;
    const filter = {};
    if (type) filter.type = type;
    if (q) filter.$or = [
      { title: new RegExp(q, 'i') },
      { description: new RegExp(q, 'i') },
    ];

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      ContentItem.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('uploadedBy', 'firstName lastName email'),
      ContentItem.countDocuments(filter),
    ]);

    return res.json({ items, total, page, limit });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/content/:id
 */
export async function getContent(req, res, next) {
  try {
    const item = await ContentItem.findById(req.params.id).populate(
      'uploadedBy',
      'firstName lastName email',
    );
    if (!item) {
      return res.status(404).json({
        error: 'NotFound',
        message: 'Contenu introuvable',
      });
    }
    return res.json({ content: item });
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /api/content/:id
 * Supprime de Cloudinary ET en base.
 */
export async function removeContent(req, res, next) {
  try {
    const item = await ContentItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({
        error: 'NotFound',
        message: 'Contenu introuvable',
      });
    }

    if (item.cloudinary?.publicId) {
      const rt =
        item.type === CONTENT_TYPES.VIDEO
          ? 'video'
          : item.type === CONTENT_TYPES.PDF
          ? 'raw'
          : 'image';
      try {
        await destroyResource(item.cloudinary.publicId, rt);
      } catch (err) {
        logger.warn(
          `Cloudinary destroy failed for ${item.cloudinary.publicId}: ${err.message}`,
        );
        // On continue et on supprime quand même en base
      }
    }

    // Nettoyer les chunks RAG associés (M6)
    await DocumentChunk.deleteMany({ contentItem: item._id });

    await item.deleteOne();
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
}
