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

/**
 * Stream un Buffer vers Cloudinary.
 *
 * @param {Buffer} buffer  - contenu du fichier (Multer memoryStorage)
 * @param {object} options - voir https://cloudinary.com/documentation/image_upload_api_reference
 * @returns {Promise<import('cloudinary').UploadApiResponse>}
 */
export function uploadBuffer(buffer, options = {}) {
  if (!ensureConfigured()) {
    return Promise.reject(new Error('Cloudinary non configuré (vérifier le .env)'));
  }
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (err, result) => {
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
