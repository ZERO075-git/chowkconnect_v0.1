import mongoose from 'mongoose';
import { BOOKING_STATUS, ROLES } from '../constants/enums.js';
import { Booking } from '../models/Booking.js';
import { HirerProfile } from '../models/HirerProfile.js';
import { Rating } from '../models/Rating.js';
import { WorkerProfile } from '../models/WorkerProfile.js';
import { ApiError } from '../utils/ApiError.js';
import { computeHirerTrustScore, computeWorkerTrustScore } from '../utils/trustScore.js';
import { recordAuditLog } from './audit.service.js';

export const recalculateUserTrustAndRating = async (userId, role) => {
  const agg = await Rating.aggregate([
    {
      $match: {
        ratee: new mongoose.Types.ObjectId(userId),
        isHidden: false,
      },
    },
    {
      $group: {
        _id: null,
        avgScore: { $avg: '$score' },
        count: { $sum: 1 },
      },
    },
  ]);

  const averageRating = agg?.[0]?.avgScore ? Math.round(agg[0].avgScore * 100) / 100 : 0;
  const totalRatings = agg?.[0]?.count || 0;

  if (role === ROLES.WORKER) {
    const profile = await WorkerProfile.findOne({ user: userId });
    if (profile) {
      profile.averageRating = averageRating;
      profile.totalRatings = totalRatings;
      profile.trustScore = computeWorkerTrustScore(profile);
      await profile.save();
      return profile;
    }
  } else if (role === ROLES.HIRER) {
    const profile = await HirerProfile.findOne({ user: userId });
    if (profile) {
      profile.averageRating = averageRating;
      profile.totalRatings = totalRatings;
      profile.trustScore = computeHirerTrustScore(profile);
      await profile.save();
      return profile;
    }
  }

  return null;
};

export const submitBookingRating = async ({ user, bookingId, score, tags = [], comment = '', req = null }) => {
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw ApiError.notFound('Booking not found', 'BOOKING_NOT_FOUND');
  }

  if (booking.status !== BOOKING_STATUS.PAID) {
    throw ApiError.conflict(
      'Ratings can only be submitted after booking payment is completed (PAID)',
      'BOOKING_NOT_PAID'
    );
  }

  const isWorker = booking.worker.toString() === user._id.toString();
  const isHirer = booking.hirer.toString() === user._id.toString();

  if (!isWorker && !isHirer) {
    throw ApiError.forbidden('You did not participate in this booking', 'FORBIDDEN');
  }

  const raterRole = isWorker ? ROLES.WORKER : ROLES.HIRER;
  const ratee = isWorker ? booking.hirer : booking.worker;
  const rateeRole = isWorker ? ROLES.HIRER : ROLES.WORKER;

  let rating;
  try {
    rating = await Rating.create({
      booking: booking._id,
      job: booking.job,
      rater: user._id,
      raterRole,
      ratee,
      rateeRole,
      score,
      tags,
      comment,
    });
  } catch (err) {
    if (err?.code === 11000) {
      throw ApiError.conflict('You have already rated this booking', 'ALREADY_RATED');
    }
    throw err;
  }

  const updatedProfile = await recalculateUserTrustAndRating(ratee, rateeRole);

  await recordAuditLog({
    actor: user._id,
    actorRole: user.role,
    action: 'RATING_SUBMITTED',
    entityType: 'Rating',
    entityId: rating._id,
    after: {
      bookingId: booking._id.toString(),
      ratee: ratee.toString(),
      score,
      updatedTrustScore: updatedProfile?.trustScore,
    },
    req,
  });

  return {
    rating,
    updatedTrustScore: updatedProfile?.trustScore ?? null,
    updatedAverageRating: updatedProfile?.averageRating ?? null,
  };
};

export const listRatingsForUser = async ({ userId, page = 1, limit = 20 }) => {
  const filter = { ratee: userId, isHidden: false };
  const skip = (page - 1) * limit;

  const [ratings, total] = await Promise.all([
    Rating.find(filter)
      .populate('rater', 'name role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Rating.countDocuments(filter),
  ]);

  return {
    ratings,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

export const listMyRatings = async ({ userId, page = 1, limit = 20 }) => {
  const skip = (page - 1) * limit;
  const [given, received] = await Promise.all([
    Rating.find({ rater: userId })
      .populate('ratee', 'name role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Rating.find({ ratee: userId, isHidden: false })
      .populate('rater', 'name role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
  ]);

  return { given, received };
};
