import * as workerService from '../services/worker.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getMyProfile = asyncHandler(async (req, res) => {
  const profile = await workerService.getMyWorkerProfile(req.user._id);
  return ApiResponse.success(res, { profile }, 'Worker profile fetched');
});

export const upsertMyProfile = asyncHandler(async (req, res) => {
  const profile = await workerService.upsertMyWorkerProfile({
    user: req.user,
    payload: req.body,
    req,
  });
  return ApiResponse.success(res, { profile }, 'Worker profile saved');
});

export const toggleAvailability = asyncHandler(async (req, res) => {
  const profile = await workerService.updateMyAvailability({
    userId: req.user._id,
    isAvailable: req.body.isAvailable,
  });
  return ApiResponse.success(res, { profile }, 'Availability updated');
});

export const uploadAvatar = asyncHandler(async (req, res) => {
  const result = await workerService.uploadMyWorkerAvatar({
    user: req.user,
    file: req.file,
  });
  return ApiResponse.success(res, result, 'Profile avatar updated');
});

export const uploadIdentityDocument = asyncHandler(async (req, res) => {
  const profile = await workerService.submitMyIdentityDocument({
    user: req.user,
    docType: req.body.docType,
    docNumber: req.body.docNumber,
    files: req.files,
    req,
  });
  return ApiResponse.success(
    res,
    { profile },
    'Identity document submitted for admin verification'
  );
});

export const getPublicWorker = asyncHandler(async (req, res) => {
  const worker = await workerService.getPublicWorkerProfileById(req.params.id);
  return ApiResponse.success(res, { worker }, 'Worker profile fetched');
});

export const discoverWorkers = asyncHandler(async (req, res) => {
  const result = await workerService.discoverVerifiedWorkers(req.query);
  return ApiResponse.success(
    res,
    { workers: result.workers },
    'Nearby verified workers fetched',
    200,
    result.pagination
  );
});

export const getMyIdCard = asyncHandler(async (req, res) => {
  const card = await workerService.getWorkerDigitalIdCard(req.user._id);
  return ApiResponse.success(res, { card }, 'Digital worker ID card generated');
});

export const verifyWorkerCard = asyncHandler(async (req, res) => {
  const card = await workerService.getWorkerDigitalIdCard(req.params.id);
  return ApiResponse.success(res, { card }, 'Worker card verified');
});
