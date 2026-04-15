import { User } from '../models/index.js';
import {
  issueTokenPair,
  signAccessToken,
  verifyRefreshToken,
} from '../utils/tokens.js';

/**
 * POST /api/auth/register
 * Crée un nouveau compte. Par défaut rôle = apprenant.
 * Retourne l'utilisateur + paire de tokens.
 */
export async function register(req, res, next) {
  try {
    const { email, password, firstName, lastName, role } = req.body;

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({
        error: 'Conflict',
        message: 'Un compte existe déjà avec cet email',
      });
    }

    const user = await User.create({
      email,
      passwordHash: password, // hashé par le hook pre('save')
      firstName,
      lastName,
      role,
    });

    const tokens = issueTokenPair(user);

    return res.status(201).json({
      user,
      ...tokens,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/login
 */
export async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    // On force la sélection de passwordHash (select: false par défaut)
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || !user.isActive) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Email ou mot de passe incorrect',
      });
    }

    const ok = await user.comparePassword(password);
    if (!ok) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Email ou mot de passe incorrect',
      });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const tokens = issueTokenPair(user);

    return res.json({
      user,
      ...tokens,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/refresh
 * Échange un refresh token valide contre un nouveau access token.
 * NOTE : on ne renouvelle pas le refresh token ici (rotation pourrait être
 * ajoutée en prod avec une blacklist Redis).
 */
export async function refresh(req, res, next) {
  try {
    const { refreshToken } = req.body;

    let payload;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch (err) {
      return res.status(401).json({
        error: 'InvalidRefreshToken',
        message: 'Refresh token invalide ou expiré',
      });
    }

    const user = await User.findById(payload.sub);
    if (!user || !user.isActive) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Utilisateur introuvable ou désactivé',
      });
    }

    const accessToken = signAccessToken({
      sub: user._id.toString(),
      role: user.role,
    });

    return res.json({ accessToken });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/logout
 * Stateless : on se contente d'instruire le client de supprimer ses tokens.
 * (En prod on ajouterait une blacklist Redis sur l'access token jusqu'à expiration.)
 */
export async function logout(_req, res) {
  return res.json({ ok: true });
}

/**
 * GET /api/auth/me
 * Renvoie l'utilisateur courant (requireAuth obligatoire).
 */
export async function me(req, res) {
  return res.json({ user: req.user });
}
