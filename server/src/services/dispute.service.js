import {
  BOOKING_STATUS,
  DISPUTE_PRIORITY,
  DISPUTE_STATUS,
  DISPUTE_TYPE,
  NOTIFICATION_TYPE,
  ROLES,
} from '../constants/enums.js';
import { Booking } from '../models/Booking.js';
import { Dispute } from '../models/Dispute.js';
import { User } from '../models/User.js';
import { emitToRole } from '../sockets/index.js';
import { ApiError } from '../utils/ApiError.js';
import { recordAuditLog } from './audit.service.js';
import { dispatchNotification } from './notification.service.js';

export const createDisputeReport = async ({
  user,
  bookingId = null,
  type,
  priority = DISPUTE_PRIORITY.MEDIUM,
  title,
  description,
  evidenceUrls = [],
  req = null,
}) => {
  let booking = null;
  let againstUser = null;

  if (bookingId) {
    booking = await Booking.findById(bookingId);
    if (!booking) {
      throw ApiError.notFound('Booking not found', 'BOOKING_NOT_FOUND');
    }

    const isWorker = booking.worker.toString() === user._id.toString();
    const isHirer = booking.hirer.toString() === user._id.toString();
    if (!isWorker && !isHirer) {
      throw ApiError.forbidden('You are not a party on this booking', 'FORBIDDEN');
    }

    againstUser = isWorker ? booking.hirer : booking.worker;

    if (![BOOKING_STATUS.CANCELLED, BOOKING_STATUS.DISPUTED].includes(booking.status)) {
      booking.status = BOOKING_STATUS.DISPUTED;
      await booking.save();
    }
  }

  const dispute = await Dispute.create({
    booking: booking?._id || null,
    job: booking?.job || null,
    reporter: user._id,
    reporterRole: user.role,
    againstUser,
    type,
    priority,
    isSos: type === DISPUTE_TYPE.SOS_EMERGENCY,
    status: DISPUTE_STATUS.OPEN,
    title,
    description,
    evidenceUrls,
  });

  if (againstUser) {
    await dispatchNotification({
      recipient: againstUser,
      type: NOTIFICATION_TYPE.DISPUTE_UPDATE,
      title: `Dispute Raised: ${title}`,
      body: `A ${type.replace('_', ' ').toLowerCase()} dispute was opened for your booking.`,
      titleHi: `विवाद दर्ज: ${title}`,
      bodyHi: 'आपकी बुकिंग के संबंध में एक विवाद दर्ज किया गया है।',
      data: { disputeId: dispute._id.toString(), bookingId: booking?._id?.toString() || null },
      dedupeKey: `dispute-created:${dispute._id}:${againstUser}`,
      socketEvent: 'dispute:update',
    });
  }

  emitToRole(ROLES.ADMIN, 'dispute:new', {
    eventId: `admin-dispute:${dispute._id}`,
    dispute: dispute.toObject(),
  });

  await recordAuditLog({
    actor: user._id,
    actorRole: user.role,
    action: 'DISPUTE_CREATED',
    entityType: 'Dispute',
    entityId: dispute._id,
    after: { type, priority, bookingId: booking?._id?.toString() || null },
    req,
  });

  return dispute;
};

export const triggerSosAlert = async ({
  user,
  bookingId = null,
  description = 'Emergency SOS alert triggered by user',
  location = undefined,
  req = null,
}) => {
  let booking = null;
  let againstUser = null;

  if (bookingId) {
    booking = await Booking.findById(bookingId);
    if (booking) {
      const isWorker = booking.worker.toString() === user._id.toString();
      const isHirer = booking.hirer.toString() === user._id.toString();
      if (isWorker || isHirer) {
        againstUser = isWorker ? booking.hirer : booking.worker;
      } else {
        booking = null;
      }
    }
  }

  const sosReport = await Dispute.create({
    booking: booking?._id || null,
    job: booking?.job || null,
    reporter: user._id,
    reporterRole: user.role,
    againstUser,
    type: DISPUTE_TYPE.SOS_EMERGENCY,
    priority: DISPUTE_PRIORITY.CRITICAL,
    isSos: true,
    status: DISPUTE_STATUS.OPEN,
    title: `SOS EMERGENCY — ${user.name || user.phone}`,
    description,
    ...(location ? { sosLocation: location } : {}),
  });

  // Notify all active admins in real time
  const admins = await User.find({ role: ROLES.ADMIN, isActive: true, isBlocked: false })
    .select('_id')
    .lean();

  await Promise.all(
    admins.map((admin) =>
      dispatchNotification({
        recipient: admin._id,
        type: NOTIFICATION_TYPE.SOS_ALERT,
        title: `CRITICAL SOS: ${user.name || user.phone}`,
        body: description,
        titleHi: `आपातकालीन SOS अलर्ट: ${user.name || user.phone}`,
        bodyHi: description,
        data: {
          disputeId: sosReport._id.toString(),
          reporterId: user._id.toString(),
          reporterPhone: user.phone,
          sosLocation: location || null,
        },
        dedupeKey: `sos-admin:${sosReport._id}:${admin._id}`,
        socketEvent: 'sos:alert',
        socketPayload: {
          sos: sosReport.toObject(),
          reporterPhone: user.phone,
        },
      })
    )
  );

  emitToRole(ROLES.ADMIN, 'sos:alert', {
    eventId: `sos-role:${sosReport._id}`,
    sos: sosReport.toObject(),
    reporterPhone: user.phone,
  });

  await recordAuditLog({
    actor: user._id,
    actorRole: user.role,
    action: 'SOS_TRIGGERED',
    entityType: 'Dispute',
    entityId: sosReport._id,
    after: { priority: DISPUTE_PRIORITY.CRITICAL, sosLocation: location || null },
    req,
  });

  return sosReport;
};

export const listMyDisputes = async ({ userId, isSosOnly = false, page = 1, limit = 20 }) => {
  const filter = {
    $or: [{ reporter: userId }, { againstUser: userId }],
    ...(isSosOnly ? { isSos: true } : {}),
  };
  const skip = (page - 1) * limit;

  const [disputes, total] = await Promise.all([
    Dispute.find(filter)
      .populate('reporter', 'name phone role')
      .populate('againstUser', 'name phone role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Dispute.countDocuments(filter),
  ]);

  return {
    disputes,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

export const getDisputeById = async ({ disputeId, user }) => {
  const dispute = await Dispute.findById(disputeId)
    .populate('reporter', 'name phone role')
    .populate('againstUser', 'name phone role')
    .populate('resolvedBy', 'name role')
    .lean();

  if (!dispute) {
    throw ApiError.notFound('Dispute not found', 'DISPUTE_NOT_FOUND');
  }

  const isParty =
    dispute.reporter?._id?.toString() === user._id.toString() ||
    dispute.againstUser?._id?.toString() === user._id.toString();

  if (!isParty && user.role !== ROLES.ADMIN) {
    throw ApiError.forbidden('Access denied', 'FORBIDDEN');
  }

  return dispute;
};
