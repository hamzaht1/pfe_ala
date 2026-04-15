import jwt from 'jsonwebtoken';

/**
 * Deux tokens JWT :
 *  - access  (court, 15m par défaut) : utilisé pour chaque requête API
 *  - refresh (long, 7j par défaut)   : utilisé pour regénérer un access token
 *
 * Stockage côté client : localStorage (choix projet — simplicité).
 */

function getAccessSecret() {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('JWT_ACCESS_SECRET manquant ou trop court (min 32 chars)');
  }
  return secret;
}

function getRefreshSecret() {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('JWT_REFRESH_SECRET manquant ou trop court (min 32 chars)');
  }
  return secret;
}

export function signAccessToken(payload) {
  return jwt.sign(payload, getAccessSecret(), {
    expiresIn: process.env.JWT_ACCESS_EXPIRES || '15m',
  });
}

export function signRefreshToken(payload) {
  return jwt.sign(payload, getRefreshSecret(), {
    expiresIn: process.env.JWT_REFRESH_EXPIRES || '7d',
  });
}

export function verifyAccessToken(token) {
  return jwt.verify(token, getAccessSecret());
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, getRefreshSecret());
}

/**
 * Shortcut : paire de tokens pour un utilisateur donné.
 * Le payload contient uniquement ce dont on a besoin pour autoriser
 * (id, role) — PAS d'email ni de PII.
 */
export function issueTokenPair(user) {
  const payload = { sub: user._id.toString(), role: user.role };
  return {
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload),
  };
}
