import { Notification } from '../models/index.js';

/**
 * GET /api/notifications?limit=20&offset=0&unreadOnly=0
 */
export async function listNotifications(req, res, next) {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);
    const unreadOnly = req.query.unreadOnly === '1';

    const query = { user: req.user._id };
    if (unreadOnly) query.readAt = null;

    const [items, total, unread] = await Promise.all([
      Notification.find(query)
        .sort({ createdAt: -1 })
        .skip(offset)
        .limit(limit)
        .lean(),
      Notification.countDocuments(query),
      Notification.countDocuments({ user: req.user._id, readAt: null }),
    ]);

    return res.json({
      notifications: items,
      total,
      unread,
      limit,
      offset,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/notifications/unread-count
 * Endpoint léger appelé en polling fréquent par le client.
 */
export async function unreadCount(req, res, next) {
  try {
    const unread = await Notification.countDocuments({
      user: req.user._id,
      readAt: null,
    });
    return res.json({ unread });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/notifications/:id/read
 */
export async function markRead(req, res, next) {
  try {
    const notif = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { $set: { readAt: new Date() } },
      { new: true },
    );
    if (!notif) {
      return res.status(404).json({ error: 'NotFound' });
    }
    return res.json({ notification: notif });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/notifications/read-all
 */
export async function markAllRead(req, res, next) {
  try {
    const result = await Notification.updateMany(
      { user: req.user._id, readAt: null },
      { $set: { readAt: new Date() } },
    );
    return res.json({ updated: result.modifiedCount });
  } catch (err) {
    return next(err);
  }
}
