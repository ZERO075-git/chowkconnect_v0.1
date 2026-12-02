import { NOTIFICATION_CHANNEL } from '../constants/enums.js';
import { Notification } from '../models/Notification.js';
import { enqueueNotificationDelivery } from '../queues/index.js';
import { emitToUser } from '../sockets/index.js';
import { ApiError } from '../utils/ApiError.js';

export const dispatchNotification = async ({
  recipient,
  type,
  title,
  body,
  titleHi = '',
  bodyHi = '',
  data = {},
  dedupeKey = undefined,
  socketEvent = 'notification:new',
  socketPayload = null,
  sendSmsFallback = false,
}) => {
  let notification;

  if (dedupeKey) {
    const existing = await Notification.findOne({ dedupeKey });
    if (existing) {
      return { notification: existing, deduplicated: true };
    }
  }

  notification = await Notification.create({
    recipient,
    type,
    channel: NOTIFICATION_CHANNEL.SOCKET,
    title,
    body,
    titleHi,
    bodyHi,
    data,
    dedupeKey,
    deliveryStatus: 'PENDING',
  });

  const eventPayload = {
    eventId: dedupeKey || notification._id.toString(),
    notification: notification.toObject(),
    ...(socketPayload || {}),
  };

  // Emit immediately via Socket.io and enqueue durable delivery/retry if Redis is active
  emitToUser(recipient, socketEvent, eventPayload);
  if (socketEvent !== 'notification:new') {
    emitToUser(recipient, 'notification:new', eventPayload);
  }

  const queued = await enqueueNotificationDelivery({
    notificationId: notification._id,
    sendSmsFallback,
  });

  if (!queued) {
    notification.deliveryStatus = 'SENT';
    notification.attempts += 1;
    await notification.save();
  }

  return { notification, deduplicated: false };
};

export const listMyNotifications = async ({ userId, page = 1, limit = 20 }) => {
  const skip = (page - 1) * limit;
  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find({ recipient: userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Notification.countDocuments({ recipient: userId }),
    Notification.countDocuments({ recipient: userId, isRead: false }),
  ]);

  return {
    notifications,
    unreadCount,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

export const markNotificationRead = async ({ notificationId, userId }) => {
  const notif = await Notification.findOneAndUpdate(
    { _id: notificationId, recipient: userId },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true }
  );

  if (!notif) {
    throw ApiError.notFound('Notification not found', 'NOTIFICATION_NOT_FOUND');
  }

  return notif;
};

export const markAllNotificationsRead = async (userId) => {
  const result = await Notification.updateMany(
    { recipient: userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return { modifiedCount: result.modifiedCount };
};
