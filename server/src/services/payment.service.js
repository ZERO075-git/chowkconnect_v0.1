import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { isRazorpayConfigured, paymentAdapter } from '../config/integrations.js';
import {
  BOOKING_STATUS,
  JOB_STATUS,
  LEDGER_ENTRY_TYPE,
  NOTIFICATION_TYPE,
  PAYMENT_STATUS,
} from '../constants/enums.js';
import { Booking } from '../models/Booking.js';
import { HirerProfile } from '../models/HirerProfile.js';
import { Job } from '../models/Job.js';
import { LedgerEntry } from '../models/LedgerEntry.js';
import { User } from '../models/User.js';
import { WorkerProfile } from '../models/WorkerProfile.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyHmacSha256 } from '../utils/crypto.js';
import {
  computeHirerTrustScore,
  computeWorkerBadges,
  computeWorkerTrustScore,
} from '../utils/trustScore.js';
import { recordAuditLog } from './audit.service.js';
import { dispatchNotification } from './notification.service.js';

export const createPaymentLinkForBooking = async ({ booking, req = null }) => {
  if (![BOOKING_STATUS.ENDED, BOOKING_STATUS.PAID].includes(booking.status)) {
    throw ApiError.conflict(
      'Payment link can only be generated after End OTP attendance is verified',
      'BOOKING_NOT_ENDED'
    );
  }

  if (booking.payment?.status === PAYMENT_STATUS.PAID || booking.status === BOOKING_STATUS.PAID) {
    return booking;
  }

  if (
    booking.payment?.status === PAYMENT_STATUS.LINK_CREATED &&
    booking.payment?.paymentLinkUrl
  ) {
    return booking;
  }

  const amountPaise = Math.round(booking.totalAmount * 100);
  const referenceId = `cc_bk_${booking._id.toString()}`;
  const hirerUser = await User.findById(booking.hirer).select('name phone').lean();

  let paymentLinkId;
  let paymentLinkUrl;
  let provider = 'mock';

  if (isRazorpayConfigured) {
    provider = 'razorpay';
    const link = await paymentAdapter.client.paymentLink.create({
      amount: amountPaise,
      currency: 'INR',
      accept_partial: false,
      reference_id: referenceId,
      description: `ChowkConnect wage payment for booking ${booking._id}`,
      customer: {
        name: hirerUser?.name || 'ChowkConnect Hirer',
        contact: hirerUser?.phone || '',
      },
      notify: {
        sms: false,
        email: false,
      },
      upi_link: true,
      callback_url: `${env.CLIENT_URL}/hirer/bookings`,
      callback_method: 'get',
      notes: {
        bookingId: booking._id.toString(),
        workerId: booking.worker.toString(),
        hirerId: booking.hirer.toString(),
      },
    });
    paymentLinkId = link.id;
    paymentLinkUrl = link.short_url;
  } else {
    paymentLinkId = `plink_mock_${crypto.randomBytes(8).toString('hex')}`;
    paymentLinkUrl = `${env.CLIENT_URL}/hirer/bookings?mockPayLink=${paymentLinkId}&bookingId=${booking._id}`;
  }

  booking.payment = {
    ...(booking.payment?.toObject ? booking.payment.toObject() : booking.payment || {}),
    status: PAYMENT_STATUS.LINK_CREATED,
    provider,
    paymentLinkId,
    paymentLinkUrl,
    referenceId,
    amountPaise,
    currency: 'INR',
  };
  await booking.save();

  await dispatchNotification({
    recipient: booking.hirer,
    type: NOTIFICATION_TYPE.PAYMENT_LINK,
    title: `UPI Payment Ready: ₹${booking.totalAmount}`,
    body: `Work completed! Please pay ₹${booking.totalAmount} via UPI link to settle worker wages.`,
    titleHi: `यूपीआई भुगतान तैयार: ₹${booking.totalAmount}`,
    bodyHi: `काम पूरा हो गया! कामगार की मजदूरी देने के लिए ₹${booking.totalAmount} का भुगतान करें।`,
    data: {
      bookingId: booking._id.toString(),
      paymentLinkId,
      paymentLinkUrl,
      amountInr: booking.totalAmount,
    },
    dedupeKey: `payment-link:${booking._id}:${paymentLinkId}`,
    socketEvent: 'payment:link',
    socketPayload: {
      bookingId: booking._id.toString(),
      paymentLinkUrl,
      amountInr: booking.totalAmount,
    },
  });

  await recordAuditLog({
    actor: booking.hirer,
    actorRole: 'system',
    action: 'PAYMENT_LINK_CREATED',
    entityType: 'Booking',
    entityId: booking._id,
    after: { provider, paymentLinkId, amountPaise },
    req,
  });

  return booking;
};

const settleBookingPaymentIdempotently = async ({
  booking,
  paymentId,
  orderId = null,
  amountPaise,
  currency = 'INR',
  eventId = null,
  req = null,
}) => {
  if (currency && currency !== 'INR') {
    throw ApiError.badRequest(`Unsupported currency: ${currency}`, 'INVALID_CURRENCY');
  }

  const expectedPaise = booking.payment?.amountPaise || Math.round(booking.totalAmount * 100);
  if (Number(amountPaise) !== expectedPaise) {
    throw ApiError.badRequest(
      `Payment amount mismatch: expected ${expectedPaise} paise, got ${amountPaise}`,
      'PAYMENT_AMOUNT_MISMATCH'
    );
  }

  if (
    booking.status === BOOKING_STATUS.PAID ||
    booking.payment?.status === PAYMENT_STATUS.PAID ||
    (eventId && booking.payment?.webhookEventIds?.includes(eventId))
  ) {
    return { booking, deduplicated: true };
  }

  if (![BOOKING_STATUS.ENDED, BOOKING_STATUS.DISPUTED].includes(booking.status)) {
    throw ApiError.conflict(
      `Cannot settle payment for booking in '${booking.status}' status`,
      'INVALID_BOOKING_STATE_FOR_PAYMENT'
    );
  }

  const paidAt = new Date();
  const updatedEventIds = eventId
    ? [...new Set([...(booking.payment?.webhookEventIds || []), eventId])]
    : booking.payment?.webhookEventIds || [];

  // Atomic conditional update prevents concurrent duplicate webhook race conditions
  const updatedBooking = await Booking.findOneAndUpdate(
    {
      _id: booking._id,
      status: { $in: [BOOKING_STATUS.ENDED, BOOKING_STATUS.DISPUTED] },
      'payment.status': { $ne: PAYMENT_STATUS.PAID },
    },
    {
      $set: {
        status: BOOKING_STATUS.PAID,
        paidAt,
        'payment.status': PAYMENT_STATUS.PAID,
        'payment.paymentId': paymentId,
        ...(orderId ? { 'payment.orderId': orderId } : {}),
        'payment.paidAt': paidAt,
        'payment.webhookEventIds': updatedEventIds,
      },
    },
    { new: true }
  );

  if (!updatedBooking) {
    const latest = await Booking.findById(booking._id);
    return { booking: latest, deduplicated: true };
  }

  // Idempotent immutable Wage Ledger creation (unique index on { booking, type })
  const lastEntry = await LedgerEntry.findOne({ worker: updatedBooking.worker })
    .sort({ createdAt: -1 })
    .lean();
  const previousBalance = lastEntry?.balanceAfterInr || 0;
  const newBalance = previousBalance + updatedBooking.totalAmount;

  let ledgerEntry;
  try {
    ledgerEntry = await LedgerEntry.create({
      worker: updatedBooking.worker,
      hirer: updatedBooking.hirer,
      booking: updatedBooking._id,
      type: LEDGER_ENTRY_TYPE.WAGE_CREDIT,
      direction: 'CREDIT',
      amountInr: updatedBooking.totalAmount,
      balanceAfterInr: newBalance,
      currency: 'INR',
      referenceId: updatedBooking.payment?.referenceId || updatedBooking.payment?.paymentLinkId,
      paymentId,
      description: `Wage credit for ${updatedBooking.durationDays} day(s) booking`,
      metadata: { eventId },
    });
  } catch (err) {
    if (err?.code === 11000) {
      ledgerEntry = await LedgerEntry.findOne({
        booking: updatedBooking._id,
        type: LEDGER_ENTRY_TYPE.WAGE_CREDIT,
      });
    } else {
      throw err;
    }
  }

  // Update worker & hirer stats + trust scores
  const workerProfile = await WorkerProfile.findOneAndUpdate(
    { user: updatedBooking.worker },
    { $inc: { completedJobsCount: 1 } },
    { new: true }
  );
  if (workerProfile) {
    workerProfile.trustScore = computeWorkerTrustScore(workerProfile);
    workerProfile.badges = computeWorkerBadges(workerProfile);
    await workerProfile.save();
  }

  const hirerProfile = await HirerProfile.findOneAndUpdate(
    { user: updatedBooking.hirer },
    { $inc: { totalBookingsCompleted: 1 } },
    { new: true }
  );
  if (hirerProfile) {
    hirerProfile.trustScore = computeHirerTrustScore(hirerProfile);
    await hirerProfile.save();
  }

  // Complete parent Job if all non-cancelled bookings for the job are PAID
  const unpaidCount = await Booking.countDocuments({
    job: updatedBooking.job,
    status: { $nin: [BOOKING_STATUS.PAID, BOOKING_STATUS.CANCELLED] },
  });
  const parentJob = await Job.findById(updatedBooking.job).select('workersFilled workersNeeded status');
  if (parentJob && unpaidCount === 0 && parentJob.workersFilled >= parentJob.workersNeeded) {
    await Job.updateOne(
      { _id: parentJob._id, status: { $in: [JOB_STATUS.FILLED, JOB_STATUS.IN_PROGRESS] } },
      { $set: { status: JOB_STATUS.COMPLETED } }
    );
  }

  await Promise.all([
    dispatchNotification({
      recipient: updatedBooking.worker,
      type: NOTIFICATION_TYPE.PAYMENT_CONFIRMED,
      title: `Wage Credited: ₹${updatedBooking.totalAmount}`,
      body: `₹${updatedBooking.totalAmount} confirmed and added to your ChowkConnect wage ledger.`,
      titleHi: `मजदूरी प्राप्त: ₹${updatedBooking.totalAmount}`,
      bodyHi: `₹${updatedBooking.totalAmount} का भुगतान सफल हुआ और आपके खाते में जुड़ गया।`,
      data: { bookingId: updatedBooking._id.toString(), paymentId, amountInr: updatedBooking.totalAmount },
      dedupeKey: `payment-paid-worker:${updatedBooking._id}`,
      socketEvent: 'payment:confirmed',
      socketPayload: { bookingId: updatedBooking._id.toString(), amountInr: updatedBooking.totalAmount },
    }),
    dispatchNotification({
      recipient: updatedBooking.hirer,
      type: NOTIFICATION_TYPE.PAYMENT_CONFIRMED,
      title: `Payment Confirmed: ₹${updatedBooking.totalAmount}`,
      body: `Your payment (${paymentId}) for booking is complete.`,
      titleHi: `भुगतान सफल: ₹${updatedBooking.totalAmount}`,
      bodyHi: `आपका ₹${updatedBooking.totalAmount} का भुगतान सफलतापूर्वक पूरा हुआ।`,
      data: { bookingId: updatedBooking._id.toString(), paymentId, amountInr: updatedBooking.totalAmount },
      dedupeKey: `payment-paid-hirer:${updatedBooking._id}`,
      socketEvent: 'payment:confirmed',
      socketPayload: { bookingId: updatedBooking._id.toString(), amountInr: updatedBooking.totalAmount },
    }),
  ]);

  await recordAuditLog({
    actor: updatedBooking.hirer,
    actorRole: 'webhook',
    action: 'PAYMENT_WEBHOOK_PROCESSED',
    entityType: 'Booking',
    entityId: updatedBooking._id,
    after: { paymentId, amountInr: updatedBooking.totalAmount, ledgerEntryId: ledgerEntry?._id },
    req,
  });

  return { booking: updatedBooking, ledgerEntry, deduplicated: false };
};

export const handleRazorpayWebhook = async ({ rawBody, payload, signature, eventIdHeader, req }) => {
  if (!env.RAZORPAY_WEBHOOK_SECRET) {
    throw ApiError.badRequest(
      'Webhook secret is not configured on the server',
      'WEBHOOK_SECRET_MISSING'
    );
  }

  const bodyToVerify = rawBody || JSON.stringify(payload);
  const isValid = verifyHmacSha256(bodyToVerify, signature, env.RAZORPAY_WEBHOOK_SECRET);

  if (!isValid) {
    throw ApiError.unauthorized('Invalid Razorpay webhook signature', 'INVALID_WEBHOOK_SIGNATURE');
  }

  const event = payload?.event;
  if (!['payment_link.paid', 'payment.captured'].includes(event)) {
    return { ignored: true, event };
  }

  const plinkEntity = payload?.payload?.payment_link?.entity;
  const paymentEntity = payload?.payload?.payment?.entity;

  const paymentLinkId = plinkEntity?.id || paymentEntity?.notes?.paymentLinkId || null;
  const bookingIdFromNotes =
    plinkEntity?.notes?.bookingId || paymentEntity?.notes?.bookingId || null;
  const paymentId = paymentEntity?.id || `pay_${crypto.randomBytes(6).toString('hex')}`;
  const orderId = paymentEntity?.order_id || plinkEntity?.order_id || null;
  const amountPaise = paymentEntity?.amount ?? plinkEntity?.amount_paid ?? plinkEntity?.amount;
  const currency = paymentEntity?.currency || plinkEntity?.currency || 'INR';
  const eventId = eventIdHeader || payload?.id || `${event}:${paymentId}`;

  const query = paymentLinkId
    ? { 'payment.paymentLinkId': paymentLinkId }
    : bookingIdFromNotes && mongoose.isValidObjectId(bookingIdFromNotes)
      ? { _id: bookingIdFromNotes }
      : null;

  if (!query) {
    throw ApiError.badRequest('Webhook missing payment link or booking identifier', 'MISSING_REFERENCE');
  }

  const booking = await Booking.findOne(query);
  if (!booking) {
    throw ApiError.notFound('Booking not found for payment webhook', 'BOOKING_NOT_FOUND');
  }

  return settleBookingPaymentIdempotently({
    booking,
    paymentId,
    orderId,
    amountPaise,
    currency,
    eventId,
    req,
  });
};

/**
 * Safe development-only simulator: constructs a signed Razorpay-style webhook payload
 * and passes it through the exact same signature-verified webhook handler.
 */
export const simulateMockPaymentViaWebhook = async ({ paymentLinkId, hirerUser, req }) => {
  if (env.isProduction || isRazorpayConfigured) {
    throw ApiError.forbidden('Mock payment simulation is disabled in production/Razorpay mode', 'FORBIDDEN');
  }

  const booking = await Booking.findOne({
    'payment.paymentLinkId': paymentLinkId,
    hirer: hirerUser._id,
  });
  if (!booking) {
    throw ApiError.notFound('Payment link not found for this hirer', 'PAYMENT_LINK_NOT_FOUND');
  }

  const simulatedPayload = {
    id: `evt_mock_${crypto.randomBytes(6).toString('hex')}`,
    event: 'payment_link.paid',
    payload: {
      payment_link: {
        entity: {
          id: paymentLinkId,
          amount: booking.payment.amountPaise,
          amount_paid: booking.payment.amountPaise,
          currency: 'INR',
          notes: { bookingId: booking._id.toString() },
        },
      },
      payment: {
        entity: {
          id: `pay_mock_${crypto.randomBytes(6).toString('hex')}`,
          amount: booking.payment.amountPaise,
          currency: 'INR',
        },
      },
    },
  };

  const rawBody = JSON.stringify(simulatedPayload);
  const signature = crypto
    .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');

  return handleRazorpayWebhook({
    rawBody,
    payload: simulatedPayload,
    signature,
    eventIdHeader: simulatedPayload.id,
    req,
  });
};

export const reconcileBookingPayment = async ({ bookingId, user, req }) => {
  const booking = await Booking.findById(bookingId);
  if (!booking) throw ApiError.notFound('Booking not found', 'BOOKING_NOT_FOUND');

  const isParty =
    booking.hirer.toString() === user._id.toString() ||
    booking.worker.toString() === user._id.toString() ||
    user.role === 'admin';
  if (!isParty) throw ApiError.forbidden('Not authorized to reconcile this booking', 'FORBIDDEN');

  if (booking.status === BOOKING_STATUS.PAID) {
    return { booking, reconciled: false, message: 'Booking already PAID' };
  }

  if (!isRazorpayConfigured || !booking.payment?.paymentLinkId) {
    return { booking, reconciled: false, message: 'No remote Razorpay payment link to reconcile' };
  }

  const link = await paymentAdapter.client.paymentLink.fetch(booking.payment.paymentLinkId);
  if (link.status === 'paid') {
    const paymentId = link.payments?.[0]?.payment_id || `pay_reconcile_${link.id}`;
    const res = await settleBookingPaymentIdempotently({
      booking,
      paymentId,
      amountPaise: link.amount_paid || link.amount,
      currency: link.currency || 'INR',
      eventId: `reconcile:${link.id}`,
      req,
    });
    return { ...res, reconciled: true };
  }

  return { booking, reconciled: false, remoteStatus: link.status };
};

export const getWorkerWageLedger = async ({ workerId, page = 1, limit = 20 }) => {
  const skip = (page - 1) * limit;
  const [entries, total, stats] = await Promise.all([
    LedgerEntry.find({ worker: workerId })
      .populate('booking', 'workDate durationDays totalAmount status')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    LedgerEntry.countDocuments({ worker: workerId }),
    LedgerEntry.aggregate([
      { $match: { worker: new mongoose.Types.ObjectId(workerId), direction: 'CREDIT' } },
      {
        $group: {
          _id: null,
          totalEarnedInr: { $sum: '$amountInr' },
          totalEntries: { $sum: 1 },
        },
      },
    ]),
  ]);

  return {
    entries,
    summary: {
      totalEarnedInr: stats?.[0]?.totalEarnedInr || 0,
      totalEntries: stats?.[0]?.totalEntries || 0,
      currentBalanceInr: entries?.[0]?.balanceAfterInr || stats?.[0]?.totalEarnedInr || 0,
    },
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

export const getHirerPaymentHistory = async ({ hirerId, page = 1, limit = 20 }) => {
  const skip = (page - 1) * limit;
  const filter = { hirer: hirerId };

  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .populate('job', 'title skill')
      .populate('worker', 'name phone')
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Booking.countDocuments(filter),
  ]);

  return {
    payments: bookings.map((b) => ({
      bookingId: b._id,
      jobTitle: b.job?.title || 'Job',
      skill: b.job?.skill || '',
      workerName: b.worker?.name || b.worker?.phone || 'Worker',
      totalAmount: b.totalAmount,
      bookingStatus: b.status,
      payment: b.payment,
      workDate: b.workDate,
      paidAt: b.paidAt,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};
