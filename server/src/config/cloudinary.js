import { v2 as cloudinary } from 'cloudinary';
import streamifier from 'streamifier';

import logger from './logger.js';

let configured = false;

function ensureConfigured() {
  if (configured) return true;
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } =
    process.env;

  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    logger.warn('Cloudinary credentials missing — uploads will fail');
    return false;
  }

  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true,
  });
  configured = true;
  logger.info(`Cloudinary configured (cloud: ${CLOUDINARY_CLOUD_NAME})`);
  return true;
}

export function isCloudinaryConfigured() {
  return ensureConfigured();
}

// Au-delà de ce seuil on bascule sur upload_large_stream (chunked).
// Cloudinary recommande chunked dès que la taille dépasse 20 MB pour résister
// aux connexions lentes (notre cas dev/Wi-Fi).
const LARGE_THRESHOLD_BYTES = 20 * 1024 * 1024;
const CHUNK_SIZE_BYTES = 20 * 1024 * 1024;
// Timeout généreux pour les vidéos (10 min). Le default SDK est 2 min,
// insuffisant pour 60 MB+ sur Wi-Fi domestique.
const UPLOAD_TIMEOUT_MS = 10 * 60 * 1000;

/**
 * Stream un Buffer vers Cloudinary. Switch automatique sur upload_large_stream
 * (chunked) pour les fichiers > 20 MB.
 *
 * @param {Buffer} buffer  - contenu du fichier (Multer memoryStorage)
 * @param {object} options - voir https://cloudinary.com/documentation/image_upload_api_reference
 * @returns {Promise<import('cloudinary').UploadApiResponse>}
 */
export function uploadBuffer(buffer, options = {}) {
  if (!ensureConfigured()) {
    return Promise.reject(new Error('Cloudinary non configuré (vérifier le .env)'));
  }
  const useChunked = buffer.length > LARGE_THRESHOLD_BYTES;
  const opts = { timeout: UPLOAD_TIMEOUT_MS, ...options };
  if (useChunked) {
    opts.chunk_size = CHUNK_SIZE_BYTES;
  }

  return new Promise((resolve, reject) => {
    // upload_chunked_stream : auto-retry par chunk, robuste sur connexions lentes
    // upload_stream : single shot, plus rapide pour les petits fichiers
    const stream = useChunked
      ? cloudinary.uploader.upload_chunked_stream(opts, (err, result) => {
          if (err) return reject(err);
          return resolve(result);
        })
      : cloudinary.uploader.upload_stream(opts, (err, result) => {
          if (err) return reject(err);
          return resolve(result);
        });
    streamifier.createReadStream(buffer).pipe(stream);
  });
}

/**
 * Supprime une ressource Cloudinary.
 *
 * @param {string} publicId
 * @param {'image'|'video'|'raw'} resourceType
 */
export function destroyResource(publicId, resourceType = 'image') {
  if (!ensureConfigured()) return Promise.resolve();
  return cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
}

export default cloudinary;
