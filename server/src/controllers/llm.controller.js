import logger from '../config/logger.js';
import aiClient from '../services/aiClient.js';

/**
 * POST /api/llm/test  — admin only
 * Proxy simplifié vers FastAPI /llm/test (TTL 6h intégré).
 */
export async function testLlm(req, res, next) {
  try {
    const { prompt, provider, useCache } = req.body;
    const { data } = await aiClient.post('/llm/test', {
      prompt,
      provider,
      use_cache: useCache,
    });
    return res.json(data);
  } catch (err) {
    return handleAiError(err, res, next);
  }
}

/**
 * POST /api/llm/complete — admin only (pour debug / tooling)
 * Proxy complet vers FastAPI /llm/complete avec tous les paramètres.
 */
export async function completeLlm(req, res, next) {
  try {
    const {
      prompt,
      system,
      provider,
      model,
      temperature,
      maxTokens,
      cacheTtl,
      jsonMode,
    } = req.body;

    const { data } = await aiClient.post('/llm/complete', {
      prompt,
      system,
      provider,
      model,
      temperature,
      max_tokens: maxTokens,
      cache_ttl: cacheTtl,
      json_mode: jsonMode,
    });

    return res.json(data);
  } catch (err) {
    return handleAiError(err, res, next);
  }
}

function handleAiError(err, res, next) {
  if (err.response) {
    // Relayer proprement les erreurs de FastAPI
    const status = err.response.status;
    const detail = err.response.data?.detail || err.response.data?.message;
    logger.warn(`AI service error ${status}: ${detail || err.message}`);
    return res.status(status).json({
      error: 'AIServiceError',
      message: detail || 'Erreur du service IA',
    });
  }
  if (err.code === 'ECONNREFUSED' || err.code === 'ECONNABORTED') {
    logger.error(`AI service unreachable: ${err.message}`);
    return res.status(503).json({
      error: 'AIServiceUnreachable',
      message: 'Service IA (Python) indisponible — vérifier qu\'il est lancé',
    });
  }
  return next(err);
}
