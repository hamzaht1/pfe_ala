import axios from 'axios';

import logger from '../config/logger.js';

/**
 * Client HTTP partagé pour appeler FastAPI depuis Node.
 * Ajoute systématiquement le header X-Internal-Key.
 */
const aiClient = axios.create({
  baseURL: process.env.AI_SERVICES_URL || 'http://localhost:8000',
  timeout: 60_000, // LLM peut prendre du temps
});

aiClient.interceptors.request.use((config) => {
  const key = process.env.INTERNAL_API_KEY;
  if (key) {
    config.headers['X-Internal-Key'] = key;
  }
  return config;
});

/**
 * Déclenche le pipeline Python pour un PDF.
 * Fire-and-forget : on n'attend pas (202 Accepted).
 * Les erreurs sont loggées mais ne font pas échouer l'action amont (upload).
 */
export async function triggerPdfProcessing(contentItemId) {
  try {
    await aiClient.post(
      '/content/process',
      { contentItemId },
      { timeout: 5000 }, // juste la prise en compte, pas l'exec
    );
    logger.info(`PDF processing queued for contentItem=${contentItemId}`);
    return true;
  } catch (err) {
    const code = err.response?.status || err.code || 'UNKNOWN';
    logger.warn(
      `Failed to queue PDF processing for ${contentItemId} (${code}): ${err.message}`,
    );
    return false;
  }
}

export default aiClient;
