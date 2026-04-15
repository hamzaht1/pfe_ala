import logger from '../config/logger.js';

export function notFoundHandler(req, res, _next) {
  res.status(404).json({
    error: 'NotFound',
    message: `Route ${req.method} ${req.originalUrl} introuvable`,
  });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  logger.error(err.stack || err.message);
  const status = err.status || err.statusCode || 500;
  res.status(status).json({
    error: err.name || 'InternalError',
    message:
      process.env.NODE_ENV === 'production' && status === 500
        ? 'Erreur interne du serveur'
        : err.message,
  });
}
