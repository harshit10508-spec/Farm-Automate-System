import { Notification, Field } from '../models/index.js';
import { AppError } from '../middleware/errorMiddleware.js';
import { parsePositiveInt } from '../utils/helpers.js';

export async function getNotifications(req, res, next) {
  try {
    const userId = req.user.id;
    const { type, severity, read, page = 1, limit = 25 } = req.query;

    const where = { userId };
    if (type) where.type = type;
    if (severity && ['info', 'warning', 'critical'].includes(severity)) {
      where.severity = severity;
    }
    if (read === 'true') where.read = true;
    if (read === 'false') where.read = false;

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 25));

    const [{ rows, count }, unreadCount] = await Promise.all([
      Notification.findAndCountAll({
        where,
        order: [['createdAt', 'DESC']],
        offset: (pageNum - 1) * limitNum,
        limit: limitNum,
        include: [
          { model: Field, as: 'field', attributes: ['id', 'name', 'zoneName'] },
        ],
      }),
      Notification.count({ where: { userId, read: false } }),
    ]);

    res.json({
      success: true,
      data: rows.map((n) => n.get({ plain: true })),
      unreadCount,
      pagination: {
        total: count,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(count / limitNum) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationRead(req, res, next) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) throw new AppError('Invalid notification ID.', 400);

    const notification = await Notification.findOne({
      where: { id, userId: req.user.id },
    });
    if (!notification) {
      throw new AppError('Notification not found.', 404);
    }
    notification.read = true;
    await notification.save();

    res.json({ success: true, data: notification });
  } catch (err) {
    next(err);
  }
}

export async function acknowledgeNotification(req, res, next) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) throw new AppError('Invalid notification ID.', 400);

    const notification = await Notification.findOne({
      where: { id, userId: req.user.id },
    });
    if (!notification) {
      throw new AppError('Notification not found.', 404);
    }

    notification.read = true;
    notification.acknowledged = true;
    notification.acknowledgedAt = new Date();
    await notification.save();

    res.json({
      success: true,
      message: 'Notification acknowledged.',
      data: notification,
    });
  } catch (err) {
    next(err);
  }
}

export async function markAllNotificationsRead(req, res, next) {
  try {
    await Notification.update(
      { read: true },
      { where: { userId: req.user.id, read: false } }
    );
    res.json({
      success: true,
      message: 'All notifications marked as read.',
    });
  } catch (err) {
    next(err);
  }
}
