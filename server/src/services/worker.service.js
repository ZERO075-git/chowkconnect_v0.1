import { VERIFICATION_STATUS } from '../constants/enums.js';
import { User } from '../models/User.js';
import { WorkerProfile } from '../models/WorkerProfile.js';
import { ApiError } from '../utils/ApiError.js';
import { fuzzGeoCoordinates } from '../utils/crypto.js';
import { computeWorkerBadges, computeWorkerTrustScore } from '../utils/trustScore.js';
import { recordAuditLog } from './audit.service.js';
import { uploadPrivateIdentityDocument, uploadPublicAvatar } from './storage.service.js';

const maskDocumentNumber = (raw) => {
  const cleaned = String(raw || '').replace(/\s+/g, '');
  if (cleaned.length <= 4) return 'XXXX';
  return `${'X'.repeat(cleaned.length - 4)}${cleaned.slice(-4)}`;
};

export const toPublicWorkerView = (profile) => {
  if (!profile) return null;
  const obj = typeof profile.toObject === 'function' ? profile.toObject() : { ...profile };
  const coords = obj.location?.coordinates;

  return {
    id: obj._id.toString(),
    user: obj.user?._id ? obj.user._id.toString() : obj.user?.toString(),
    displayName: obj.displayName,
    profileImage: obj.profileImage?.url || '',
    headline: obj.headline || '',
    bio: obj.bio || '',
    workExperience: obj.workExperience || [],
    certifications: obj.certifications || [],
    badges: obj.badges?.length ? obj.badges : computeWorkerBadges(obj),
    skills: obj.skills || [],
    experienceYears: obj.experienceYears || 0,
    dailyRate: obj.dailyRate,
    workingRadiusKm: obj.workingRadiusKm,
    approximateLocation: coords
      ? { type: 'Point', coordinates: fuzzGeoCoordinates(coords, 3) }
      : null,
    locality: obj.locality || {},
    isAvailable: obj.isAvailable,
    verificationStatus: obj.verificationStatus,
    isVerified: obj.verificationStatus === VERIFICATION_STATUS.VERIFIED,
    averageRating: obj.averageRating || 0,
    totalRatings: obj.totalRatings || 0,
    trustScore: obj.trustScore ?? 50,
    completedJobsCount: obj.completedJobsCount || 0,
    createdAt: obj.createdAt,
  };
};

export const getMyWorkerProfile = async (userId) => {
  const profile = await WorkerProfile.findOne({ user: userId }).lean();
  if (!profile) {
    return null;
  }
  return profile;
};

export const upsertMyWorkerProfile = async ({ user, payload, req = null }) => {
  const existing = await WorkerProfile.findOne({ user: user._id });

  const trustScore = computeWorkerTrustScore({
    verificationStatus: existing?.verificationStatus || VERIFICATION_STATUS.UNSUBMITTED,
    averageRating: existing?.averageRating || 0,
    totalRatings: existing?.totalRatings || 0,
    completedJobsCount: existing?.completedJobsCount || 0,
    cancelledBookingsCount: existing?.cancelledBookingsCount || 0,
  });

  const uniqueSkills = [...new Set(payload.skills)];

  const nextExp =
    payload.workExperience !== undefined
      ? payload.workExperience
      : existing?.workExperience || [];
  const nextCerts =
    payload.certifications !== undefined
      ? payload.certifications
      : existing?.certifications || [];

  const badges = computeWorkerBadges({
    verificationStatus: existing?.verificationStatus || VERIFICATION_STATUS.UNSUBMITTED,
    averageRating: existing?.averageRating || 0,
    totalRatings: existing?.totalRatings || 0,
    completedJobsCount: existing?.completedJobsCount || 0,
    cancelledBookingsCount: existing?.cancelledBookingsCount || 0,
    workExperience: nextExp,
  });

  const profile = await WorkerProfile.findOneAndUpdate(
    { user: user._id },
    {
      $set: {
        displayName: payload.displayName,
        headline: payload.headline ?? existing?.headline ?? '',
        bio: payload.bio ?? '',
        workExperience: nextExp,
        certifications: nextCerts,
        badges,
        skills: uniqueSkills,
        experienceYears: payload.experienceYears ?? 0,
        dailyRate: payload.dailyRate,
        workingRadiusKm: payload.workingRadiusKm ?? 10,
        location: payload.location,
        locality: payload.locality ?? {},
        ...(typeof payload.isAvailable === 'boolean' ? { isAvailable: payload.isAvailable } : {}),
        trustScore,
      },
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  );

  if (payload.displayName && user.name !== payload.displayName) {
    await User.findByIdAndUpdate(user._id, { $set: { name: payload.displayName } });
  }

  await recordAuditLog({
    actor: user._id,
    actorRole: user.role,
    action: existing ? 'WORKER_PROFILE_UPDATED' : 'WORKER_PROFILE_CREATED',
    entityType: 'WorkerProfile',
    entityId: profile._id,
    after: { skills: profile.skills, dailyRate: profile.dailyRate },
    req,
  });

  return profile;
};

export const updateMyAvailability = async ({ userId, isAvailable }) => {
  const profile = await WorkerProfile.findOneAndUpdate(
    { user: userId },
    { $set: { isAvailable } },
    { new: true }
  );

  if (!profile) {
    throw ApiError.notFound(
      'Please complete your worker profile before toggling availability',
      'WORKER_PROFILE_NOT_FOUND'
    );
  }

  return profile;
};

export const uploadMyWorkerAvatar = async ({ user, file }) => {
  if (!file) {
    throw ApiError.badRequest('Avatar image file is required', 'FILE_REQUIRED');
  }

  const uploaded = await uploadPublicAvatar({
    buffer: file.buffer,
    mimetype: file.mimetype,
    userId: user._id.toString(),
  });

  await User.findByIdAndUpdate(user._id, { $set: { avatarUrl: uploaded.url } });

  const profile = await WorkerProfile.findOneAndUpdate(
    { user: user._id },
    { $set: { profileImage: { url: uploaded.url, publicId: uploaded.publicId } } },
    { new: true }
  );

  return {
    avatarUrl: uploaded.url,
    provider: uploaded.provider,
    profile,
  };
};

export const submitMyIdentityDocument = async ({ user, docType, docNumber, files, req = null }) => {
  const existing = await WorkerProfile.findOne({ user: user._id });
  if (!existing) {
    throw ApiError.badRequest(
      'Please create your worker profile before uploading identity documents',
      'WORKER_PROFILE_REQUIRED'
    );
  }

  const frontFile = files?.front?.[0];
  const backFile = files?.back?.[0];

  if (!frontFile) {
    throw ApiError.badRequest('Front side of identity document is required', 'FRONT_DOC_REQUIRED');
  }

  const frontUpload = await uploadPrivateIdentityDocument({
    buffer: frontFile.buffer,
    mimetype: frontFile.mimetype,
    userId: user._id.toString(),
    side: 'front',
  });

  let backUpload = null;
  if (backFile) {
    backUpload = await uploadPrivateIdentityDocument({
      buffer: backFile.buffer,
      mimetype: backFile.mimetype,
      userId: user._id.toString(),
      side: 'back',
    });
  }

  existing.identityDocument = {
    docType,
    maskedNumber: maskDocumentNumber(docNumber),
    frontUrl: frontUpload.url,
    frontPublicId: frontUpload.publicId,
    backUrl: backUpload?.url || '',
    backPublicId: backUpload?.publicId || '',
    uploadedAt: new Date(),
  };
  existing.verificationStatus = VERIFICATION_STATUS.PENDING;
  existing.rejectionReason = null;
  existing.verifiedBy = null;
  existing.verifiedAt = null;
  existing.trustScore = computeWorkerTrustScore(existing);

  await existing.save();

  await recordAuditLog({
    actor: user._id,
    actorRole: user.role,
    action: 'WORKER_IDENTITY_SUBMITTED',
    entityType: 'WorkerProfile',
    entityId: existing._id,
    after: { docType, maskedNumber: existing.identityDocument.maskedNumber, status: 'PENDING' },
    req,
  });

  return existing;
};

export const getPublicWorkerProfileById = async (workerProfileOrUserId) => {
  const profile = await WorkerProfile.findOne({
    $or: [{ _id: workerProfileOrUserId }, { user: workerProfileOrUserId }],
  });

  if (!profile) {
    throw ApiError.notFound('Worker profile not found', 'WORKER_NOT_FOUND');
  }

  return toPublicWorkerView(profile);
};

export const discoverVerifiedWorkers = async ({
  lat,
  lng,
  radiusKm = 10,
  skill,
  maxDailyRate,
  page = 1,
  limit = 20,
}) => {
  const matchQuery = {
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    isAvailable: true,
  };

  if (skill) {
    matchQuery.skills = skill;
  }
  if (maxDailyRate) {
    matchQuery.dailyRate = { $lte: Number(maxDailyRate) };
  }

  const skip = (page - 1) * limit;

  const pipeline = [
    {
      $geoNear: {
        near: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
        distanceField: 'distanceMeters',
        maxDistance: Number(radiusKm) * 1000,
        spherical: true,
        query: matchQuery,
      },
    },
    { $sort: { trustScore: -1, distanceMeters: 1 } },
    {
      $facet: {
        items: [{ $skip: skip }, { $limit: Number(limit) }],
        totalCount: [{ $count: 'count' }],
      },
    },
  ];

  const [agg] = await WorkerProfile.aggregate(pipeline);
  const items = agg?.items || [];
  const total = agg?.totalCount?.[0]?.count || 0;

  return {
    workers: items.map((doc) => ({
      ...toPublicWorkerView(doc),
      distanceKm: Math.round((doc.distanceMeters / 1000) * 10) / 10,
    })),
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

export const getWorkerDigitalIdCard = async (workerUserOrProfileId) => {
  const profile = await WorkerProfile.findOne({
    $or: [{ _id: workerUserOrProfileId }, { user: workerUserOrProfileId }],
  })
    .populate('user', 'name phone email createdAt')
    .lean();

  if (!profile) {
    throw ApiError.notFound('Worker profile not found', 'WORKER_NOT_FOUND');
  }

  return {
    cardId: `CC-ID-${profile._id.toString().slice(-8).toUpperCase()}`,
    profileId: profile._id.toString(),
    userId: profile.user?._id?.toString() || profile.user?.toString(),
    displayName: profile.displayName,
    headline: profile.headline || '',
    profileImage: profile.profileImage?.url || '',
    skills: profile.skills || [],
    dailyRate: profile.dailyRate,
    locality: profile.locality || {},
    verificationStatus: profile.verificationStatus,
    isVerified: profile.verificationStatus === VERIFICATION_STATUS.VERIFIED,
    trustScore: profile.trustScore,
    averageRating: profile.averageRating,
    completedJobsCount: profile.completedJobsCount,
    badges: profile.badges?.length ? profile.badges : computeWorkerBadges(profile),
    issuedAt: profile.createdAt,
  };
};
