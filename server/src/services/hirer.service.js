import { FavoriteWorker } from '../models/FavoriteWorker.js';
import { HirerProfile } from '../models/HirerProfile.js';
import { User } from '../models/User.js';
import { WorkerProfile } from '../models/WorkerProfile.js';
import { ApiError } from '../utils/ApiError.js';
import { computeHirerTrustScore } from '../utils/trustScore.js';
import { recordAuditLog } from './audit.service.js';
import { uploadPublicAvatar } from './storage.service.js';
import { toPublicWorkerView } from './worker.service.js';

export const getMyHirerProfile = async (userId) => {
  return HirerProfile.findOne({ user: userId }).lean();
};

export const upsertMyHirerProfile = async ({ user, payload, req = null }) => {
  const existing = await HirerProfile.findOne({ user: user._id });

  const trustScore = computeHirerTrustScore({
    averageRating: existing?.averageRating || 0,
    totalRatings: existing?.totalRatings || 0,
    totalBookingsCompleted: existing?.totalBookingsCompleted || 0,
  });

  const updateFields = {
    displayName: payload.displayName,
    hirerType: payload.hirerType,
    companyName: payload.companyName ?? '',
    gstNumber: payload.gstNumber ?? '',
    address: payload.address ?? {},
    trustScore,
  };

  if (payload.defaultLocation) {
    updateFields.defaultLocation = payload.defaultLocation;
  }

  const profile = await HirerProfile.findOneAndUpdate(
    { user: user._id },
    { $set: updateFields },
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
    action: existing ? 'HIRER_PROFILE_UPDATED' : 'HIRER_PROFILE_CREATED',
    entityType: 'HirerProfile',
    entityId: profile._id,
    after: { hirerType: profile.hirerType, city: profile.address?.city },
    req,
  });

  return profile;
};

export const uploadMyHirerAvatar = async ({ user, file }) => {
  if (!file) {
    throw ApiError.badRequest('Avatar image file is required', 'FILE_REQUIRED');
  }

  const uploaded = await uploadPublicAvatar({
    buffer: file.buffer,
    mimetype: file.mimetype,
    userId: user._id.toString(),
  });

  await User.findByIdAndUpdate(user._id, { $set: { avatarUrl: uploaded.url } });

  const profile = await HirerProfile.findOneAndUpdate(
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

export const getPublicHirerProfile = async (id) => {
  const profile = await HirerProfile.findOne({
    $or: [{ _id: id }, { user: id }],
  }).lean();

  if (!profile) {
    throw ApiError.notFound('Hirer profile not found', 'HIRER_NOT_FOUND');
  }

  return {
    id: profile._id.toString(),
    user: profile.user.toString(),
    displayName: profile.displayName,
    hirerType: profile.hirerType,
    companyName: profile.companyName,
    profileImage: profile.profileImage?.url || '',
    city: profile.address?.city || '',
    area: profile.address?.area || '',
    averageRating: profile.averageRating,
    totalRatings: profile.totalRatings,
    trustScore: profile.trustScore,
    totalJobsPosted: profile.totalJobsPosted,
    totalBookingsCompleted: profile.totalBookingsCompleted,
  };
};

export const listFavoriteWorkers = async (hirerId) => {
  const favorites = await FavoriteWorker.find({ hirer: hirerId })
    .sort({ createdAt: -1 })
    .lean();

  const workerUserIds = favorites.map((f) => f.worker);
  const profiles = await WorkerProfile.find({ user: { $in: workerUserIds } }).lean();
  const profileMap = new Map(profiles.map((p) => [p.user.toString(), toPublicWorkerView(p)]));

  return favorites
    .map((f) => ({
      id: f._id.toString(),
      workerUserId: f.worker.toString(),
      note: f.note || '',
      savedAt: f.createdAt,
      workerProfile: profileMap.get(f.worker.toString()) || null,
    }))
    .filter((item) => item.workerProfile !== null);
};

export const addFavoriteWorker = async ({ hirerId, workerUserId, note = '' }) => {
  const profile = await WorkerProfile.findOne({
    $or: [{ user: workerUserId }, { _id: workerUserId }],
  });
  if (!profile) throw ApiError.notFound('Worker not found', 'WORKER_NOT_FOUND');

  const fav = await FavoriteWorker.findOneAndUpdate(
    { hirer: hirerId, worker: profile.user },
    { $set: { note } },
    { upsert: true, new: true }
  );
  return fav;
};

export const removeFavoriteWorker = async ({ hirerId, workerUserId }) => {
  await FavoriteWorker.deleteOne({ hirer: hirerId, worker: workerUserId });
  return { removed: true };
};
