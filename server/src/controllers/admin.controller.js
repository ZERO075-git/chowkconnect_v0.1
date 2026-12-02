import * as adminService from '../services/admin.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listWorkers = asyncHandler(async (req, res) => {
  const { status, page, limit } = req.query;
  const result = await adminService.listWorkersForVerification({ status, page, limit });
  return ApiResponse.success(
    res,
    { workers: result.workers },
    'Workers loaded for verification review',
    200,
    result.pagination
  );
});

export const verifyWorker = asyncHandler(async (req, res) => {
  const profile = await adminService.verifyWorkerProfile({
    workerProfileId: req.params.id,
    adminUser: req.user,
    decision: req.body.decision,
    rejectionReason: req.body.rejectionReason,
    req,
  });
  return ApiResponse.success(res, { profile }, `Worker ${req.body.decision.toLowerCase()}`);
});

export const viewWorkerIdentityDoc = asyncHandler(async (req, res) => {
  const access = await adminService.accessWorkerIdentityDocument({
    workerProfileId: req.params.id,
    side: req.params.side,
    adminUser: req.user,
    req,
  });

  if (access.mode === 'local-file') {
    return res.sendFile(access.filePath);
  }

  return ApiResponse.success(res, { signedUrl: access.url }, 'Signed document URL generated');
});

export const getAnalytics = asyncHandler(async (_req, res) => {
  const data = await adminService.getAdminAnalytics();
  return ApiResponse.success(res, data, 'Admin analytics fetched');
});

export const getSystemHealth = asyncHandler(async (_req, res) => {
  const data = await adminService.getAdminSystemHealth();
  return ApiResponse.success(res, data, 'System health fetched');
});

export const listUsers = asyncHandler(async (req, res) => {
  const result = await adminService.listAdminUsers(req.query);
  return ApiResponse.success(res, { users: result.users }, 'Users fetched', 200, result.pagination);
});

export const blockUser = asyncHandler(async (req, res) => {
  const user = await adminService.setUserBlockedState({
    userId: req.params.id,
    adminUser: req.user,
    isBlocked: req.body.isBlocked,
    blockedReason: req.body.blockedReason,
    req,
  });
  return ApiResponse.success(
    res,
    { user },
    req.body.isBlocked ? 'User blocked' : 'User unblocked'
  );
});

export const listDisputes = asyncHandler(async (req, res) => {
  const result = await adminService.listAdminDisputes(req.query);
  return ApiResponse.success(
    res,
    { disputes: result.disputes },
    'Disputes fetched',
    200,
    result.pagination
  );
});

export const resolveDispute = asyncHandler(async (req, res) => {
  const dispute = await adminService.resolveAdminDispute({
    disputeId: req.params.id,
    adminUser: req.user,
    status: req.body.status,
    resolutionNote: req.body.resolutionNote,
    bookingResolutionStatus: req.body.bookingResolutionStatus,
    req,
  });
  return ApiResponse.success(res, { dispute }, 'Dispute updated');
});

export const listRatings = asyncHandler(async (req, res) => {
  const result = await adminService.listAdminRatings(req.query);
  return ApiResponse.success(
    res,
    { ratings: result.ratings },
    'Ratings fetched',
    200,
    result.pagination
  );
});

export const moderateRating = asyncHandler(async (req, res) => {
  const rating = await adminService.moderateRating({
    ratingId: req.params.id,
    adminUser: req.user,
    isHidden: req.body.isHidden,
    moderationReason: req.body.moderationReason,
    req,
  });
  return ApiResponse.success(res, { rating }, 'Rating moderated');
});

export const listJobs = asyncHandler(async (req, res) => {
  const result = await adminService.listAdminJobs(req.query);
  return ApiResponse.success(res, { jobs: result.jobs }, 'Jobs fetched', 200, result.pagination);
});

export const listBookings = asyncHandler(async (req, res) => {
  const result = await adminService.listAdminBookings(req.query);
  return ApiResponse.success(
    res,
    { bookings: result.bookings },
    'Bookings fetched',
    200,
    result.pagination
  );
});

export const listPayments = asyncHandler(async (req, res) => {
  const result = await adminService.listAdminPayments(req.query);
  return ApiResponse.success(
    res,
    { payments: result.payments },
    'Payments fetched',
    200,
    result.pagination
  );
});

export const listAuditLogs = asyncHandler(async (req, res) => {
  const result = await adminService.listAdminAuditLogs(req.query);
  return ApiResponse.success(res, { logs: result.logs }, 'Audit logs fetched', 200, result.pagination);
});
