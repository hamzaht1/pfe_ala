import { Notification, User } from '../models/index.js';
import logger from '../config/logger.js';

/**
 * Crée une notification pour un utilisateur. Best-effort : les erreurs sont loggées
 * mais ne propagent pas — une notification ratée ne doit pas bloquer le flow métier.
 */
export async function notify(userId, { type, title, body = '', link = null, payload = {} }) {
  try {
    const notif = await Notification.create({
      user: userId,
      type,
      title,
      body,
      link,
      payload,
    });
    return notif;
  } catch (err) {
    logger.warn(`notify(${userId}, ${type}) failed: ${err.message}`);
    return null;
  }
}

/**
 * Notifie tous les apprenants actifs (ou un sous-ensemble par filtre Mongoose).
 * Utile quand un admin publie un nouveau cours.
 */
export async function notifyMany(filter, message) {
  try {
    const users = await User.find({ isActive: true, ...filter }).select('_id').lean();
    if (users.length === 0) return 0;

    const docs = users.map((u) => ({
      user: u._id,
      type: message.type,
      title: message.title,
      body: message.body || '',
      link: message.link || null,
      payload: message.payload || {},
    }));
    await Notification.insertMany(docs);
    return docs.length;
  } catch (err) {
    logger.warn(`notifyMany failed: ${err.message}`);
    return 0;
  }
}
