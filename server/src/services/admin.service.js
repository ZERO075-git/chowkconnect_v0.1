import {
  BOOKING_STATUS,
  DISPUTE_STATUS,
  JOB_STATUS,
  NOTIFICATION_CHANNEL,
  NOTIFICATION_TYPE,
  ROLES,
  VERIFICATION_STATUS,
} from '../constants/enums.js';
import { AuditLog } from '../models/AuditLog.js';
import { Booking } from '../models/Booking.js';
import { Dispute } from '../models/Dispute.js';
import { Job } from '../models/Job.js';
import { LedgerEntry } from '../models/LedgerEntry.js';
import { Notification } from '../models/Notification.js';
import { Rating } from '../models/Rating.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { User } from '../models/User.js';
import { WorkerProfile } from '../models/WorkerProfile.js';
import { ApiError } from '../utils/ApiError.js';
import { computeWorkerTrustScore } from '../utils/trustScore.js';
import { recordAuditLog } from './audit.service.js';
import { getReadinessStatus } from './health.service.js';
import { dispatchNotification } from './notification.service.js';
import { recalculateUserTrustAndRating } from './rating.service.js';
import { getPrivateDocumentAccess } from './storage.service.js';

export const listWorkersForVerification = async ({ status, page = 1, limit = 20 }) => {
  const filter = {};
  if (status) {
    filter.verificationStatus = status;
  }

  const skip = (page - 1) * limit;
  const [workers, total] = await Promise.all([
    WorkerProfile.find(filter)
      .populate('user', 'phone name isActive isBlocked createdAt')
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    WorkerProfile.countDocuments(filter),
  ]);

  return {
    workers,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

export const verifyWorkerProfile = async ({
  workerProfileId,
  adminUser,
  decision,
  rejectionReason = null,
  req = null,
}) => {
  const profile = await WorkerProfile.findById(workerProfileId);
  if (!profile) {
    throw ApiError.notFound('Worker profile not found', 'WORKER_NOT_FOUND');
  }

  if (!profile.identityDocument?.frontUrl) {
    throw ApiError.badRequest(
      'Worker has not uploaded an identity document yet',
      'MISSING_IDENTITY_DOCUMENT'
    );
  }

  const previousStatus = profile.verificationStatus;

  profile.verificationStatus = decision;
  profile.verifiedBy = adminUser._id;
  profile.verifiedAt = new Date();
  profile.rejectionReason = decision === VERIFICATION_STATUS.REJECTED ? rejectionReason : null;
  profile.trustScore = computeWorkerTrustScore(profile);

  await profile.save();

  await Notification.create({
    recipient: profile.user,
    type: NOTIFICATION_TYPE.VERIFICATION_UPDATE,
    channel: NOTIFICATION_CHANNEL.IN_APP,
    title:
      decision === VERIFICATION_STATUS.VERIFIED
        ? 'Identity Verified!'
        : 'Identity Verification Rejected',
    body:
      decision === VERIFICATION_STATUS.VERIFIED
        ? 'Your profile is now verified. You will receive nearby verified job alerts.'
        : `Your verification was rejected: ${rejectionReason}`,
    titleHi:
      decision === VERIFICATION_STATUS.VERIFIED
        ? 'पहचान सत्यापित हो गई!'
        : 'पहचान सत्यापन अस्वीकृत',
    bodyHi:
      decision === VERIFICATION_STATUS.VERIFIED
        ? 'आपका प्रोफ़ाइल अब सत्यापित है। अब आपको नज़दीकी काम की सूचनाएं मिलेंगी।'
        : `आपका सत्यापन अस्वीकृत हुआ: ${rejectionReason}`,
    data: {
      workerProfileId: profile._id.toString(),
      verificationStatus: decision,
    },
    deliveryStatus: 'SENT',
  });

  await recordAuditLog({
    actor: adminUser._id,
    actorRole: adminUser.role,
    action:
      decision === VERIFICATION_STATUS.VERIFIED ? 'WORKER_VERIFIED' : 'WORKER_REJECTED',
    entityType: 'WorkerProfile',
    entityId: profile._id,
    before: { verificationStatus: previousStatus },
    after: {
      verificationStatus: profile.verificationStatus,
      rejectionReason: profile.rejectionReason,
      trustScore: profile.trustScore,
    },
    req,
  });

  return profile;
};

export const accessWorkerIdentityDocument = async ({
  workerProfileId,
  side,
  adminUser,
  req = null,
}) => {
  const profile = await WorkerProfile.findById(workerProfileId).lean();
  if (!profile) {
    throw ApiError.notFound('Worker profile not found', 'WORKER_NOT_FOUND');
  }

  const publicId =
    side === 'front'
      ? profile.identityDocument?.frontPublicId
      : profile.identityDocument?.backPublicId;
  const url =
    side === 'front'
      ? profile.identityDocument?.frontUrl
      : profile.identityDocument?.backUrl;

  const access = await getPrivateDocumentAccess({ publicId, url });

  await recordAuditLog({
    actor: adminUser._id,
    actorRole: adminUser.role,
    action: 'ADMIN_VIEWED_IDENTITY_DOC',
    entityType: 'WorkerProfile',
    entityId: profile._id,
    metadata: { side },
    req,
  });

  return access;
};

export const getAdminAnalytics = async () => {
  const [
    totalUsers,
    workersCount,
    hirersCount,
    verifiedWorkers,
    pendingVerifications,
    openJobs,
    totalJobs,
    paidBookings,
    totalBookings,
    openDisputes,
    openSosAlerts,
    gmvAgg,
    dailyTrend,
  ] = await Promise.all([
    User.countDocuments({}),
    User.countDocuments({ role: ROLES.WORKER }),
    User.countDocuments({ role: ROLES.HIRER }),
    WorkerProfile.countDocuments({ verificationStatus: VERIFICATION_STATUS.VERIFIED }),
    WorkerProfile.countDocuments({ verificationStatus: VERIFICATION_STATUS.PENDING }),
    Job.countDocuments({ status: JOB_STATUS.OPEN }),
    Job.countDocuments({}),
    Booking.countDocuments({ status: BOOKING_STATUS.PAID }),
    Booking.countDocuments({}),
    Dispute.countDocuments({ status: { $in: [DISPUTE_STATUS.OPEN, DISPUTE_STATUS.UNDER_REVIEW] } }),
    Dispute.countDocuments({
      isSos: true,
      status: { $in: [DISPUTE_STATUS.OPEN, DISPUTE_STATUS.UNDER_REVIEW] },
    }),
    LedgerEntry.aggregate([
      { $match: { direction: 'CREDIT' } },
      { $group: { _id: null, totalWageVolumeInr: { $sum: '$amountInr' } } },
    ]),
    Booking.aggregate([
      {
        $match: {
          createdAt: { $gte: new Date(Date.now() - 7 * 86400000) },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          bookings: { $sum: 1 },
          volumeInr: { $sum: '$totalAmount' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  return {
    overview: {
      totalUsers,
      workersCount,
      hirersCount,
      verifiedWorkers,
      pendingVerifications,
      openJobs,
      totalJobs,
      paidBookings,
      totalBookings,
      openDisputes,
      openSosAlerts,
      totalWageVolumeInr: gmvAgg?.[0]?.totalWageVolumeInr || 0,
    },
    dailyTrend: dailyTrend.map((d) => ({
      date: d._id,
      bookings: d.bookings,
      volumeInr: d.volumeInr,
    })),
  };
};

export const getAdminSystemHealth = async () => {
  const readiness = await getReadinessStatus();
  const mem = process.memoryUsage();
  return {
    ...readiness,
    process: {
      uptimeSeconds: Math.round(process.uptime()),
      rssMb: Math.round(mem.rss / 1024 / 1024),
      heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
      nodeVersion: process.version,
    },
  };
};

export const listAdminUsers = async ({ role, isBlocked, search, page = 1, limit = 20 }) => {
  const filter = {};
  if (role) filter.role = role;
  if (isBlocked === 'true') filter.isBlocked = true;
  if (isBlocked === 'false') filter.isBlocked = false;
  if (search) {
    filter.$or = [
      { phone: { $regex: search, $options: 'i' } },
      { name: { $regex: search, $options: 'i' } },
    ];
  }

  const skip = (page - 1) * limit;
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    User.countDocuments(filter),
  ]);

  return {
    users,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};

export const setUserBlockedState = async ({
  userId,
  adminUser,
  isBlocked,
  blockedReason = '',
  req = null,
}) => {
  if (userId === adminUser._id.toString()) {
    throw ApiError.badRequest('Admins cannot block their own account', 'CANNOT_BLOCK_SELF');
  }

  const user = await User.findById(userId);
  if (!user) throw ApiError.notFound('User not found', 'USER_NOT_FOUND');

  const prev = { isBlocked: user.isBlocked, blockedReason: user.blockedReason };
  user.isBlocked = isBlocked;
  user.blockedReason = isBlocked ? blockedReason || 'Blocked by administrator' : null;
  await user.save();

  if (isBlocked) {
    await RefreshToken.updateMany(
      { user: user._id, revokedAt: null },
      { $set: { revokedAt: new Date(), revokedReason: 'ACCOUNT_BLOCKED' } }
    );
  }

  await recordAuditLog({
    actor: adminUser._id,
    actorRole: adminUser.role,
    action: isBlocked ? 'USER_BLOCKED' : 'USER_UNBLOCKED',
    entityType: 'User',
    entityId: user._id,
    before: prev,
    after: { isBlocked: user.isBlocked, blockedReason: user.blockedReason },
    req,
  });

  return user;
};

export const listAdminDisputes = async ({ status, isSos, page = 1, limit = 20 }) => {
  const filter = {};
  if (status) filter.status = status;
  if (isSos === 'true') filter.isSos = true;
  if (isSos === 'false') filter.isSos = false;

  const skip = (page - 1) * limit;
  const [disputes, total] = await Promise.all([
    Dispute.find(filter)
      .populate('reporter', 'name phone role')
      .populate('againstUser', 'name phone role')
      .populate('resolvedBy', 'name role')
      .sort({ isSos: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Dispute.countDocuments(filter),
  ]);

  return {
    disputes,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};

export const resolveAdminDispute = async ({
  disputeId,
  adminUser,
  status,
  resolutionNote,
  bookingResolutionStatus = null,
  req = null,
}) => {
  const dispute = await Dispute.findById(disputeId);
  if (!dispute) throw ApiError.notFound('Dispute not found', 'DISPUTE_NOT_FOUND');

  const prev = { status: dispute.status, resolutionNote: dispute.resolutionNote };
  dispute.status = status;
  dispute.resolutionNote = resolutionNote;
  if ([DISPUTE_STATUS.RESOLVED, DISPUTE_STATUS.REJECTED].includes(status)) {
    dispute.resolvedBy = adminUser._id;
    dispute.resolvedAt = new Date();
  }
  await dispute.save();

  if (dispute.booking && bookingResolutionStatus) {
    await Booking.findOneAndUpdate(
      { _id: dispute.booking, status: BOOKING_STATUS.DISPUTED },
      {
        $set: {
          status: bookingResolutionStatus,
          ...(bookingResolutionStatus === BOOKING_STATUS.CANCELLED
            ? { cancelledAt: new Date(), cancelledBy: adminUser._id, cancellationReason: resolutionNote }
            : {}),
        },
      }
    );
  }

  const recipients = [dispute.reporter, dispute.againstUser].filter(Boolean);
  await Promise.all(
    recipients.map((uid) =>
      dispatchNotification({
        recipient: uid,
        type: NOTIFICATION_TYPE.DISPUTE_UPDATE,
        title: `Dispute ${status}: ${dispute.title}`,
        body: resolutionNote,
        titleHi: `विवाद स्थिति ${status}: ${dispute.title}`,
        bodyHi: resolutionNote,
        data: { disputeId: dispute._id.toString(), status },
        dedupeKey: `dispute-resolved:${dispute._id}:${status}:${uid}`,
        socketEvent: 'dispute:update',
      })
    )
  );

  await recordAuditLog({
    actor: adminUser._id,
    actorRole: adminUser.role,
    action: 'DISPUTE_UPDATED',
    entityType: 'Dispute',
    entityId: dispute._id,
    before: prev,
    after: { status: dispute.status, resolutionNote, bookingResolutionStatus },
    req,
  });

  return dispute;
};

export const listAdminRatings = async ({ page = 1, limit = 20 }) => {
  const skip = (page - 1) * limit;
  const [ratings, total] = await Promise.all([
    Rating.find({})
      .populate('rater', 'name phone role')
      .populate('ratee', 'name phone role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Rating.countDocuments({}),
  ]);

  return {
    ratings,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};

export const moderateRating = async ({
  ratingId,
  adminUser,
  isHidden,
  moderationReason,
  req = null,
}) => {
  const rating = await Rating.findById(ratingId);
  if (!rating) throw ApiError.notFound('Rating not found', 'RATING_NOT_FOUND');

  const prev = { isHidden: rating.isHidden };
  rating.isHidden = isHidden;
  rating.isModerated = true;
  rating.moderatedBy = adminUser._id;
  rating.moderationReason = moderationReason;
  await rating.save();

  await recalculateUserTrustAndRating(rating.ratee, rating.rateeRole);

  await recordAuditLog({
    actor: adminUser._id,
    actorRole: adminUser.role,
    action: 'RATING_MODERATED',
    entityType: 'Rating',
    entityId: rating._id,
    before: prev,
    after: { isHidden, moderationReason },
    req,
  });

  return rating;
};

export const listAdminJobs = async ({ status, page = 1, limit = 20 }) => {
  const filter = status ? { status } : {};
  const skip = (page - 1) * limit;
  const [jobs, total] = await Promise.all([
    Job.find(filter).populate('hirer', 'name phone').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Job.countDocuments(filter),
  ]);
  return {
    jobs,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};

export const listAdminBookings = async ({ status, page = 1, limit = 20 }) => {
  const filter = status ? { status } : {};
  const skip = (page - 1) * limit;
  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .populate('job', 'title skill')
      .populate('worker', 'name phone')
      .populate('hirer', 'name phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Booking.countDocuments(filter),
  ]);
  return {
    bookings,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};

export const listAdminPayments = async ({ page = 1, limit = 20 }) => {
  const skip = (page - 1) * limit;
  const [entries, total] = await Promise.all([
    LedgerEntry.find({})
      .populate('worker', 'name phone')
      .populate('hirer', 'name phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    LedgerEntry.countDocuments({}),
  ]);
  return {
    payments: entries,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};

export const listAdminAuditLogs = async ({ action, entityType, page = 1, limit = 30 }) => {
  const filter = {};
  if (action) filter.action = action;
  if (entityType) filter.entityType = entityType;

  const skip = (page - 1) * limit;
  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .populate('actor', 'name phone role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  return {
    logs,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};
