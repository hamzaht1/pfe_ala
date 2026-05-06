import rateLimit from 'express-rate-limit';

/**
 * Rate limiters partagés. Centralisés ici pour avoir une politique cohérente
 * et faciliter l'audit des seuils.
 *
 * IMPORTANT — montage : ces limiters doivent être attachés aux ROUTERS
 * concernés (router.use(limiter) ou inline avant la route), pas via
 * `app.use('/api', limiter, router)` qui ferait incrementer le compteur
 * pour TOUTE requête /api, même les non-matchantes.
 *
 * Skip pour les admins identifiés (req.user.role === 'admin') sur les
 * endpoints non-auth — un admin ne doit pas être limité sur ses outils.
 * En dev (NODE_ENV !== 'production'), tous les limiters sauf auth sont
 * désactivés pour fluidifier le travail.
 */

const isProd = () => process.env.NODE_ENV === 'production';
const skipDevOrAdmin = (req) => !isProd() || req.user?.role === 'admin';

/**
 * Filet global doux. 600 req / 15 min / IP.
 * Désactivé en dev. Anti-abus en prod (DoS basique).
 */
export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipDevOrAdmin,
  message: {
    error: 'TooManyRequests',
    message: 'Trop de requêtes, ralentis un peu.',
  },
});

/**
 * Endpoints qui appellent un LLM (coût API). 60 req / 5 min / IP.
 * Désactivé en dev pour permettre le test sans contrainte.
 */
export const aiLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipDevOrAdmin,
  message: {
    error: 'TooManyRequests',
    message: 'Trop d\'appels IA — réessaie dans quelques minutes.',
  },
});

/**
 * Endpoints pollés (notifications, unread-count). 240 req / min / IP.
 * Permissif car pollés à 30s côté client = 2 req/min ; on laisse de la marge
 * pour plusieurs onglets ouverts. Désactivé en dev.
 */
export const pollingLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 240,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipDevOrAdmin,
});
