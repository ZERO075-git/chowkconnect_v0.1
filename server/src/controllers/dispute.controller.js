import * as disputeService from '../services/dispute.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createDispute = asyncHandler(async (req, res) => {
  const dispute = await disputeService.createDisputeReport({
    user: req.user,
    ...req.body,
    req,
  });
  return ApiResponse.created(res, { dispute }, 'Dispute submitted for review');
});

export const getMyDisputes = asyncHandler(async (req, res) => {
  const result = await disputeService.listMyDisputes({
    userId: req.user._id,
    page: req.query.page,
    limit: req.query.limit,
  });
  return ApiResponse.success(
    res,
    { disputes: result.disputes },
    'Disputes fetched',
    200,
    result.pagination
  );
});

export const getDisputeDetails = asyncHandler(async (req, res) => {
  const dispute = await disputeService.getDisputeById({
    disputeId: req.params.id,
    user: req.user,
  });
  return ApiResponse.success(res, { dispute }, 'Dispute fetched');
});

export const triggerSos = asyncHandler(async (req, res) => {
  const sos = await disputeService.triggerSosAlert({
    user: req.user,
    ...req.body,
    req,
  });
  return ApiResponse.created(res, { sos }, 'SOS alert dispatched to ChowkConnect safety team');
});

export const getMySosAlerts = asyncHandler(async (req, res) => {
  const result = await disputeService.listMyDisputes({
    userId: req.user._id,
    isSosOnly: true,
    page: req.query.page,
    limit: req.query.limit,
  });
  return ApiResponse.success(
    res,
    { sosAlerts: result.disputes },
    'SOS history fetched',
    200,
    result.pagination
  );
});
