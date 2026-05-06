import multer from 'multer';

/**
 * Upload multer dédié au chat IA :
 *   - Limite par fichier : 20 MB (suffisant pour images + PDF)
 *   - Max 4 fichiers par message
 *   - MIME : images courantes + PDF
 */
const MB = 1024 * 1024;

const ALLOWED_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

function fileFilter(_req, file, cb) {
  if (!ALLOWED_MIMES.has(file.mimetype)) {
    const err = new Error(`Type non supporté : ${file.mimetype}. Autorisé : PDF, JPG, PNG, WEBP, GIF.`);
    err.status = 415;
    return cb(err);
  }
  return cb(null, true);
}

export const chatUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 20 * MB,
    files: 4,
  },
  fileFilter,
});

export function chatResourceType(mime) {
  if (mime.startsWith('image/')) return 'image';
  return 'raw'; // PDF
}

export function chatAttachmentType(mime) {
  if (mime.startsWith('image/')) return 'image';
  if (mime === 'application/pdf') return 'pdf';
  return null;
}
