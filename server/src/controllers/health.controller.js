import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as healthService from '../services/health.service.js';

export const checkLiveness = asyncHandler(async (_req, res) => {
  const status = healthService.getLivenessStatus();
  return ApiResponse.success(res, status, 'ChowkConnect API is healthy');
});

export const checkReadiness = asyncHandler(async (_req, res) => {
  const status = await healthService.getReadinessStatus();
  const statusCode = status.ready ? 200 : 503;
  return ApiResponse.success(
    res,
    status,
    status.ready ? 'All dependencies ready' : 'One or more dependencies degraded',
    statusCode
  );
});
