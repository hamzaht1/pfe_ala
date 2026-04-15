import multer from 'multer';

/**
 * Upload en mémoire (buffer) pour streamer directement vers Cloudinary,
 * sans toucher au disque local.
 *
 * Limites :
 *  - 100 MB par fichier (videos incluses — suffisant pour clips formation)
 *  - 1 fichier par requête (les Course auront plusieurs ContentItem séparés)
 */

const MB = 1024 * 1024;

const ALLOWED_MIMES = new Set([
  // PDFs
  'application/pdf',
  // Vidéos
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'video/x-matroska',
  // Images (cover de cours, illustrations)
  'image/jpeg',
  'image/png',
  'image/webp',
]);

function fileFilter(_req, file, cb) {
  if (!ALLOWED_MIMES.has(file.mimetype)) {
    const err = new Error(`Type de fichier non supporté : ${file.mimetype}`);
    err.status = 415;
    return cb(err);
  }
  return cb(null, true);
}

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 100 * MB,
    files: 1,
  },
  fileFilter,
});

/**
 * Helper : détermine le resource_type Cloudinary depuis le MIME.
 * - images    -> 'image'
 * - videos    -> 'video'
 * - pdf/autre -> 'raw' (Cloudinary sert les PDF en raw)
 */
export function cloudinaryResourceType(mime) {
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  return 'raw';
}

/**
 * Wrapper qui convertit les erreurs Multer en 4xx JSON propres.
 */
export function handleUploadErrors(err, _req, res, next) {
  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Fichier trop volumineux (max 100 MB)'
        : err.message;
    return res.status(400).json({ error: 'UploadError', message, code: err.code });
  }
  if (err?.status === 415) {
    return res.status(415).json({ error: 'UnsupportedMediaType', message: err.message });
  }
  return next(err);
}
