import { env } from '../config/env.js';
import {
  BOOKING_STATE_TRANSITIONS,
  BOOKING_STATUS,
  JOB_STATUS,
  NOTIFICATION_TYPE,
  ROLES,
} from '../constants/enums.js';
import { Booking } from '../models/Booking.js';
import { Job } from '../models/Job.js';
import { WorkerProfile } from '../models/WorkerProfile.js';
import { ApiError } from '../utils/ApiError.js';
import { generateNumericOtp, hashWithPepper, verifyHashedValue } from '../utils/crypto.js';
import { computeWorkerTrustScore } from '../utils/trustScore.js';
import { recordAuditLog } from './audit.service.js';
import { dispatchNotification } from './notification.service.js';
import { createPaymentLinkForBooking } from './payment.service.js';

export const canTransitionBooking = (fromStatus, toStatus) => {
  const allowed = BOOKING_STATE_TRANSITIONS[fromStatus] || [];
  return allowed.includes(toStatus);
};

const ensureBookingAccess = (booking, user) => {
  const isWorker = booking.worker?._id
    ? booking.worker._id.toString() === user._id.toString()
    : booking.worker.toString() === user._id.toString();
  const isHirer = booking.hirer?._id
    ? booking.hirer._id.toString() === user._id.toString()
    : booking.hirer.toString() === user._id.toString();

  if (!isWorker && !isHirer && user.role !== ROLES.ADMIN) {
    throw ApiError.forbidden('You do not have access to this booking', 'FORBIDDEN');
  }

  return { isWorker, isHirer };
};

export const listBookingsForUser = async ({ user, status, page = 1, limit = 20 }) => {
  const filter = {};
  if (user.role === ROLES.WORKER) {
    filter.worker = user._id;
  } else if (user.role === ROLES.HIRER) {
    filter.hirer = user._id;
  }
  if (status) {
    filter.status = status;
  }

  const skip = (page - 1) * limit;
  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .populate('job', 'title skill address acceptanceMode startTimeSlot')
      .populate('worker', 'name phone')
      .populate('hirer', 'name phone')
      .sort({ workDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Booking.countDocuments(filter),
  ]);

  return {
    bookings,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

export const getBookingById = async ({ bookingId, user }) => {
  const booking = await Booking.findById(bookingId)
    .populate('job', 'title description skill address acceptanceMode startTimeSlot')
    .populate('worker', 'name phone')
    .populate('hirer', 'name phone')
    .lean();

  if (!booking) {
    throw ApiError.notFound('Booking not found', 'BOOKING_NOT_FOUND');
  }

  ensureBookingAccess(booking, user);
  return booking;
};

export const generateAttendanceOtp = async ({ bookingId, hirerUser, kind, req = null }) => {
  const field = kind === 'start' ? 'startOtp' : 'endOtp';
  const expectedStatus = kind === 'start' ? BOOKING_STATUS.CONFIRMED : BOOKING_STATUS.STARTED;

  const booking = await Booking.findById(bookingId).select(`+${field}.hash`);
  if (!booking) {
    throw ApiError.notFound('Booking not found', 'BOOKING_NOT_FOUND');
  }
  if (booking.hirer.toString() !== hirerUser._id.toString()) {
    throw ApiError.forbidden('Only the hirer can generate attendance OTPs', 'FORBIDDEN');
  }
  if (booking.status !== expectedStatus) {
    throw ApiError.conflict(
      `Cannot generate ${kind} OTP when booking status is '${booking.status}'`,
      'INVALID_BOOKING_STATE'
    );
  }
  if (booking[field]?.used) {
    throw ApiError.conflict(`${kind.toUpperCase()} OTP has already been verified`, 'OTP_ALREADY_USED');
  }

  const plainOtp = generateNumericOtp(6);
  const otpHash = hashWithPepper(plainOtp);
  const expiresAt = new Date(Date.now() + env.ATTENDANCE_OTP_EXPIRY_SECONDS * 1000);

  booking[field] = {
    hash: otpHash,
    expiresAt,
    attempts: 0,
    maxAttempts: env.OTP_MAX_ATTEMPTS,
    lockedUntil: null,
    verifiedAt: null,
    used: false,
  };
  await booking.save();

  await recordAuditLog({
    actor: hirerUser._id,
    actorRole: hirerUser.role,
    action: kind === 'start' ? 'BOOKING_START_OTP_GENERATED' : 'BOOKING_END_OTP_GENERATED',
    entityType: 'Booking',
    entityId: booking._id,
    req,
  });

  return {
    bookingId: booking._id.toString(),
    kind,
    otp: plainOtp,
    expiresAt,
    expiresInSeconds: env.ATTENDANCE_OTP_EXPIRY_SECONDS,
  };
};

export const verifyAttendanceOtp = async ({ bookingId, workerUser, otp, kind, req = null }) => {
  const field = kind === 'start' ? 'startOtp' : 'endOtp';
  const targetStatus = kind === 'start' ? BOOKING_STATUS.STARTED : BOOKING_STATUS.ENDED;

  const booking = await Booking.findById(bookingId).select(`+${field}.hash`);
  if (!booking) {
    throw ApiError.notFound('Booking not found', 'BOOKING_NOT_FOUND');
  }
  if (booking.worker.toString() !== workerUser._id.toString()) {
    throw ApiError.forbidden('Only the assigned worker can submit attendance OTP', 'FORBIDDEN');
  }
  if (!canTransitionBooking(booking.status, targetStatus)) {
    throw ApiError.conflict(
      `Cannot transition booking from '${booking.status}' to '${targetStatus}'`,
      'INVALID_STATE_TRANSITION'
    );
  }

  const otpRecord = booking[field];
  if (!otpRecord || !otpRecord.hash) {
    throw ApiError.badRequest(
      `Hirer has not generated the ${kind} OTP yet`,
      'ATTENDANCE_OTP_NOT_GENERATED'
    );
  }
  if (otpRecord.used) {
    throw ApiError.conflict(
      `${kind.toUpperCase()} OTP has already been used (replay blocked)`,
      'OTP_ALREADY_USED'
    );
  }
  if (otpRecord.expiresAt && otpRecord.expiresAt.getTime() < Date.now()) {
    throw ApiError.badRequest(
      `${kind.toUpperCase()} OTP has expired. Ask the hirer to generate a new code.`,
      'OTP_EXPIRED'
    );
  }
  if (otpRecord.attempts >= otpRecord.maxAttempts) {
    throw ApiError.tooManyRequests(
      'Maximum OTP attempts reached. Ask the hirer to generate a fresh code.',
      'OTP_MAX_ATTEMPTS'
    );
  }

  const valid = verifyHashedValue(otp, otpRecord.hash);
  if (!valid) {
    otpRecord.attempts += 1;
    if (otpRecord.attempts >= otpRecord.maxAttempts) {
      otpRecord.lockedUntil = new Date(Date.now() + 10 * 60 * 1000);
    }
    await booking.save();

    const remaining = Math.max(0, otpRecord.maxAttempts - otpRecord.attempts);
    throw ApiError.badRequest(
      remaining > 0
        ? `Invalid ${kind} OTP. ${remaining} attempt(s) left.`
        : `Invalid ${kind} OTP. Maximum attempts reached; ask hirer to regenerate.`,
      'INVALID_ATTENDANCE_OTP',
      { attemptsRemaining: remaining }
    );
  }

  const now = new Date();
  otpRecord.used = true;
  otpRecord.verifiedAt = now;
  booking.status = targetStatus;

  if (kind === 'start') {
    booking.startedAt = now;
    await booking.save();

    await Job.updateOne(
      { _id: booking.job, status: { $in: [JOB_STATUS.OPEN, JOB_STATUS.FILLED] } },
      { $set: { status: JOB_STATUS.IN_PROGRESS } }
    );

    await dispatchNotification({
      recipient: booking.hirer,
      type: NOTIFICATION_TYPE.BOOKING_STARTED,
      title: 'Work Started (Start OTP Verified)',
      body: `Worker checked in at ${now.toLocaleTimeString()} via Start OTP.`,
      titleHi: 'काम शुरू हुआ (स्टार्ट ओटीपी सत्यापित)',
      bodyHi: 'कामगार ने स्टार्ट ओटीपी के ज़रिए काम शुरू कर दिया है।',
      data: { bookingId: booking._id.toString() },
      dedupeKey: `booking-started:${booking._id}`,
      socketEvent: 'booking:started',
      socketPayload: { bookingId: booking._id.toString(), startedAt: now },
    });

    await recordAuditLog({
      actor: workerUser._id,
      actorRole: workerUser.role,
      action: 'BOOKING_START_OTP_VERIFIED',
      entityType: 'Booking',
      entityId: booking._id,
      after: { status: booking.status, startedAt: now },
      req,
    });

    return { booking };
  }

  // End OTP verified -> mark ENDED and immediately create Razorpay UPI payment link
  booking.endedAt = now;
  await booking.save();

  await createPaymentLinkForBooking({ booking, req });

  await dispatchNotification({
    recipient: booking.hirer,
    type: NOTIFICATION_TYPE.BOOKING_ENDED,
    title: 'Work Completed (End OTP Verified)',
    body: `Work ended! UPI payment link for ₹${booking.totalAmount} is ready.`,
    titleHi: 'काम पूरा हुआ (एंड ओटीपी सत्यापित)',
    bodyHi: `काम पूरा हो गया! ₹${booking.totalAmount} का यूपीआई भुगतान लिंक तैयार है।`,
    data: { bookingId: booking._id.toString(), totalAmount: booking.totalAmount },
    dedupeKey: `booking-ended:${booking._id}`,
    socketEvent: 'booking:ended',
    socketPayload: { bookingId: booking._id.toString(), endedAt: now },
  });

  await recordAuditLog({
    actor: workerUser._id,
    actorRole: workerUser.role,
    action: 'BOOKING_END_OTP_VERIFIED',
    entityType: 'Booking',
    entityId: booking._id,
    after: {
      status: booking.status,
      endedAt: now,
      paymentLinkId: booking.payment?.paymentLinkId,
    },
    req,
  });

  return { booking };
};

export const cancelBooking = async ({ bookingId, user, reason, req = null }) => {
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw ApiError.notFound('Booking not found', 'BOOKING_NOT_FOUND');
  }

  const { isWorker } = ensureBookingAccess(booking, user);

  if (!canTransitionBooking(booking.status, BOOKING_STATUS.CANCELLED)) {
    throw ApiError.conflict(
      `Cannot cancel booking in '${booking.status}' status`,
      'INVALID_STATE_TRANSITION'
    );
  }

  const prevStatus = booking.status;
  booking.status = BOOKING_STATUS.CANCELLED;
  booking.cancelledAt = new Date();
  booking.cancelledBy = user._id;
  booking.cancellationReason = reason;
  await booking.save();

  // Release slot back to Job if job hasn't completed/cancelled/expired
  const job = await Job.findById(booking.job);
  if (job && [JOB_STATUS.OPEN, JOB_STATUS.FILLED].includes(job.status)) {
    job.workersFilled = Math.max(0, job.workersFilled - 1);
    if (job.status === JOB_STATUS.FILLED && job.expiresAt > new Date()) {
      job.status = JOB_STATUS.OPEN;
    }
    await job.save();
  }

  if (isWorker) {
    const wp = await WorkerProfile.findOneAndUpdate(
      { user: booking.worker },
      { $inc: { cancelledBookingsCount: 1 } },
      { new: true }
    );
    if (wp) {
      wp.trustScore = computeWorkerTrustScore(wp);
      await wp.save();
    }
  }

  const notifyRecipient = isWorker ? booking.hirer : booking.worker;
  await dispatchNotification({
    recipient: notifyRecipient,
    type: NOTIFICATION_TYPE.REMINDER,
    title: 'Booking Cancelled',
    body: `Booking was cancelled. Reason: ${reason}`,
    titleHi: 'बुकिंग रद्द हुई',
    bodyHi: `बुकिंग रद्द कर दी गई। कारण: ${reason}`,
    data: { bookingId: booking._id.toString() },
    dedupeKey: `booking-cancelled:${booking._id}`,
    socketEvent: 'booking:cancelled',
  });

  await recordAuditLog({
    actor: user._id,
    actorRole: user.role,
    action: 'BOOKING_CANCELLED',
    entityType: 'Booking',
    entityId: booking._id,
    before: { status: prevStatus },
    after: { status: booking.status, reason },
    req,
  });

  return booking;
};

export const updateBookingBonus = async ({
  bookingId,
  hirerUser,
  bonusAmountInr,
  bonusReason,
}) => {
  const booking = await Booking.findById(bookingId);
  if (!booking) throw ApiError.notFound('Booking not found', 'BOOKING_NOT_FOUND');

  if (booking.hirer.toString() !== hirerUser._id.toString()) {
    throw ApiError.forbidden('Only the hirer can add overtime or bonus amounts', 'FORBIDDEN');
  }

  if (![BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.STARTED, BOOKING_STATUS.ENDED].includes(booking.status)) {
    throw ApiError.conflict(
      'Bonus can only be updated before payment is completed',
      'INVALID_BOOKING_STATE'
    );
  }

  booking.bonusAmountInr = bonusAmountInr;
  booking.bonusReason = bonusReason || '';
  booking.totalAmount = booking.agreedWage * booking.durationDays + bonusAmountInr;

  if (booking.payment && booking.payment.status === 'LINK_CREATED') {
    // Reset stale link so updated amount generates a fresh UPI link
    booking.payment.status = 'PENDING';
    booking.payment.paymentLinkId = null;
    booking.payment.paymentLinkUrl = null;
  }

  await booking.save();

  if (booking.status === BOOKING_STATUS.ENDED) {
    await createPaymentLinkForBooking({ booking });
  }

  return booking;
};

export const recordDailyCheckIn = async ({
  bookingId,
  workerUser,
  dayNumber,
  action,
  notes = '',
}) => {
  const booking = await Booking.findById(bookingId);
  if (!booking) throw ApiError.notFound('Booking not found', 'BOOKING_NOT_FOUND');

  if (booking.worker.toString() !== workerUser._id.toString()) {
    throw ApiError.forbidden('Only the assigned worker can log daily check-ins', 'FORBIDDEN');
  }
  if (booking.status !== BOOKING_STATUS.STARTED) {
    throw ApiError.conflict('Booking must be STARTED to log daily shift check-ins', 'INVALID_BOOKING_STATE');
  }
  if (dayNumber > booking.durationDays) {
    throw ApiError.badRequest(
      `Day number cannot exceed booking duration (${booking.durationDays} days)`,
      'INVALID_DAY_NUMBER'
    );
  }

  const now = new Date();
  let entry = booking.dailyCheckIns.find((d) => d.dayNumber === dayNumber);
  if (!entry) {
    booking.dailyCheckIns.push({
      dayNumber,
      date: now,
      checkedInAt: action === 'CHECK_IN' ? now : null,
      checkedOutAt: action === 'CHECK_OUT' ? now : null,
      notes,
    });
  } else {
    if (action === 'CHECK_IN' && !entry.checkedInAt) entry.checkedInAt = now;
    if (action === 'CHECK_OUT') entry.checkedOutAt = now;
    if (notes) entry.notes = notes;
  }

  await booking.save();
  return booking;
};

export const getBookingReceipt = async ({ bookingId, user }) => {
  const booking = await Booking.findById(bookingId)
    .populate('job', 'title skill address')
    .populate('worker', 'name phone email')
    .populate('hirer', 'name phone email')
    .lean();

  if (!booking) throw ApiError.notFound('Booking not found', 'BOOKING_NOT_FOUND');
  ensureBookingAccess(booking, user);

  const receiptNumber =
    booking.receiptNumber || `CC-RCPT-${booking._id.toString().slice(-8).toUpperCase()}`;

  if (!booking.receiptNumber) {
    await Booking.updateOne({ _id: booking._id }, { $set: { receiptNumber } });
  }

  return {
    receiptNumber,
    bookingId: booking._id.toString(),
    issuedAt: booking.paidAt || booking.endedAt || booking.updatedAt,
    status: booking.status,
    jobTitle: booking.job?.title || 'Service Booking',
    skill: booking.job?.skill || '',
    siteAddress: booking.job?.address || {},
    worker: {
      name: booking.worker?.name || 'Worker',
      contact: booking.worker?.phone || booking.worker?.email || '',
    },
    hirer: {
      name: booking.hirer?.name || 'Hirer',
      contact: booking.hirer?.phone || booking.hirer?.email || '',
    },
    agreedWage: booking.agreedWage,
    durationDays: booking.durationDays,
    baseWagesInr: booking.agreedWage * booking.durationDays,
    bonusAmountInr: booking.bonusAmountInr || 0,
    bonusReason: booking.bonusReason || '',
    totalAmountInr: booking.totalAmount,
    paymentId: booking.payment?.paymentId || null,
    paymentStatus: booking.payment?.status || 'PENDING',
  };
};
