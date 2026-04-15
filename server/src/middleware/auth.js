import { User } from '../models/index.js';
import { verifyAccessToken } from '../utils/tokens.js';

/**
 * Middleware : exige un access token valide.
 * Attache req.user (document Mongoose sans passwordHash) + req.authPayload.
 */
export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;

    if (!token) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Token d\'accès manquant',
      });
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (err) {
      const code = err.name === 'TokenExpiredError' ? 'TokenExpired' : 'InvalidToken';
      return res.status(401).json({
        error: code,
        message:
          code === 'TokenExpired'
            ? 'Session expirée, veuillez rafraîchir le token'
            : 'Token invalide',
      });
    }

    const user = await User.findById(payload.sub);
    if (!user || !user.isActive) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Utilisateur introuvable ou désactivé',
      });
    }

    req.user = user;
    req.authPayload = payload;
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Middleware : exige un rôle spécifique (ou liste de rôles).
 * À utiliser après requireAuth.
 */
export function requireRole(...allowedRoles) {
  const allowed = allowedRoles.flat();
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Non authentifié',
      });
    }
    if (!allowed.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Forbidden',
        message: `Accès réservé : ${allowed.join(', ')}`,
      });
    }
    return next();
  };
}
