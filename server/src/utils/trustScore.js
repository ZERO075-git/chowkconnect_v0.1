import { VERIFICATION_STATUS } from '../constants/enums.js';

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

/**
 * Transparent Worker Trust Score (0 - 100):
 * - Base account score: 45
 * - Identity verification bonus: +20 (VERIFIED), -5 (REJECTED), 0 (otherwise)
 * - Rating quality & volume: up to +25 (confidence-weighted by up to 10 ratings)
 * - Completion track record: +1 per completed job (max +10), -3 per cancelled booking
 */
export const computeWorkerTrustScore = ({
  verificationStatus = VERIFICATION_STATUS.UNSUBMITTED,
  averageRating = 0,
  totalRatings = 0,
  completedJobsCount = 0,
  cancelledBookingsCount = 0,
}) => {
  let score = 45;

  if (verificationStatus === VERIFICATION_STATUS.VERIFIED) {
    score += 20;
  } else if (verificationStatus === VERIFICATION_STATUS.REJECTED) {
    score -= 5;
  }

  const ratingConfidence = Math.min(totalRatings, 10) / 10;
  const ratingPoints = (averageRating / 5) * 25 * ratingConfidence;
  score += ratingPoints;

  const completionBonus = Math.min(completedJobsCount, 10);
  const cancellationPenalty = cancelledBookingsCount * 3;
  score += completionBonus - cancellationPenalty;

  return Math.round(clamp(score, 0, 100));
};

/**
 * Transparent Hirer Trust Score (0 - 100):
 * - Base score: 60
 * - Rating quality & volume: up to +25
 * - Completed bookings bonus: +1.5 per completed booking (max +15)
 */
export const computeHirerTrustScore = ({
  averageRating = 0,
  totalRatings = 0,
  totalBookingsCompleted = 0,
}) => {
  const ratingConfidence = Math.min(totalRatings, 10) / 10;
  const ratingPoints = (averageRating / 5) * 25 * ratingConfidence;
  const completionBonus = Math.min(totalBookingsCompleted * 1.5, 15);
  return Math.round(clamp(60 + ratingPoints + completionBonus, 0, 100));
};

export const computeWorkerBadges = ({
  verificationStatus,
  averageRating = 0,
  totalRatings = 0,
  completedJobsCount = 0,
  cancelledBookingsCount = 0,
  workExperience = [],
}) => {
  const badges = [];
  if (verificationStatus === VERIFICATION_STATUS.VERIFIED) {
    badges.push('ID Verified');
  }
  if (totalRatings >= 1 && averageRating >= 4.5) {
    badges.push('Top Rated');
  }
  if (completedJobsCount >= 10) {
    badges.push('10+ Jobs Pro');
  } else if (completedJobsCount >= 1 && cancelledBookingsCount === 0) {
    badges.push('On-Time Pro');
  }
  if (Array.isArray(workExperience) && workExperience.length >= 1) {
    badges.push('Experienced Craft');
  }
  return badges;
};
