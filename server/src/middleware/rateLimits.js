import rateLimit from 'express-rate-limit';

/**
 * Rate limiters partagés. Centralisés ici pour avoir une politique cohérente
 * et faciliter l'audit des seuils.
 *
 * Skip pour les admins identifiés (req.user.role === 'admin') sur les
 * endpoints non-auth — un admin ne doit pas être limité sur ses outils.
 */

const skipAdmin = (req) => req.user?.role === 'admin';

/**
 * Limit global doux sur toutes les routes /api/* — filet anti-abus.
 * 300 requêtes / 15 min / IP. Un usage normal reste très en-dessous.
 */
export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipAdmin,
  message: {
    error: 'TooManyRequests',
    message: 'Trop de requêtes, ralentis un peu.',
  },
});

/**
 * Limit serré sur les endpoints qui appellent un LLM (coût API).
 * 30 requêtes / 5 min / IP. Force le cache à faire son travail.
 */
export const aiLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipAdmin,
  message: {
    error: 'TooManyRequests',
    message: 'Trop d\'appels IA — réessaie dans quelques minutes.',
  },
});

/**
 * Limit spécifique aux endpoints de notifications, qui sont pollés.
 * Plus permissif que global mais empêche un client buggé de marteler.
 * 60 requêtes / minute / IP.
 */
export const pollingLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipAdmin,
});
