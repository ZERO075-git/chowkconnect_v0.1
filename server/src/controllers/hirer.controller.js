import * as hirerService from '../services/hirer.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getMyProfile = asyncHandler(async (req, res) => {
  const profile = await hirerService.getMyHirerProfile(req.user._id);
  return ApiResponse.success(res, { profile }, 'Hirer profile fetched');
});

export const upsertMyProfile = asyncHandler(async (req, res) => {
  const profile = await hirerService.upsertMyHirerProfile({
    user: req.user,
    payload: req.body,
    req,
  });
  return ApiResponse.success(res, { profile }, 'Hirer profile saved');
});

export const uploadAvatar = asyncHandler(async (req, res) => {
  const result = await hirerService.uploadMyHirerAvatar({
    user: req.user,
    file: req.file,
  });
  return ApiResponse.success(res, result, 'Hirer avatar updated');
});

export const getPublicHirer = asyncHandler(async (req, res) => {
  const hirer = await hirerService.getPublicHirerProfile(req.params.id);
  return ApiResponse.success(res, { hirer }, 'Hirer profile fetched');
});

export const getFavorites = asyncHandler(async (req, res) => {
  const favorites = await hirerService.listFavoriteWorkers(req.user._id);
  return ApiResponse.success(res, { favorites }, 'Favorite workers loaded');
});

export const addFavorite = asyncHandler(async (req, res) => {
  const favorite = await hirerService.addFavoriteWorker({
    hirerId: req.user._id,
    workerUserId: req.params.workerId,
    note: req.body?.note || '',
  });
  return ApiResponse.created(res, { favorite }, 'Worker saved to favorites');
});

export const removeFavorite = asyncHandler(async (req, res) => {
  const result = await hirerService.removeFavoriteWorker({
    hirerId: req.user._id,
    workerUserId: req.params.workerId,
  });
  return ApiResponse.success(res, result, 'Worker removed from favorites');
});
