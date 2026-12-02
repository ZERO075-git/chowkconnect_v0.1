import { WAGE_RATE_GUIDE } from '../constants/enums.js';
import * as jobService from '../services/job.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getWageGuide = asyncHandler(async (_req, res) => {
  return ApiResponse.success(res, { wageGuide: WAGE_RATE_GUIDE }, 'Wage rate guide loaded');
});

export const createJob = asyncHandler(async (req, res) => {
  const result = await jobService.createJobAndNotifyWorkers({
    hirerUser: req.user,
    payload: req.body,
    req,
  });
  return ApiResponse.created(res, result, 'Job posted and nearby workers alerted');
});

export const getNearbyJobs = asyncHandler(async (req, res) => {
  const result = await jobService.listNearbyJobsForWorker({
    workerUser: req.user,
    query: req.query,
  });
  return ApiResponse.success(
    res,
    {
      isVerifiedWorker: result.isVerifiedWorker,
      verificationStatus: result.verificationStatus,
      jobs: result.jobs,
    },
    'Nearby jobs fetched',
    200,
    result.pagination
  );
});

export const getMyPostedJobs = asyncHandler(async (req, res) => {
  const result = await jobService.listHirerJobs({
    hirerId: req.user._id,
    status: req.query.status,
    page: req.query.page,
    limit: req.query.limit,
  });
  return ApiResponse.success(res, { jobs: result.jobs }, 'Posted jobs fetched', 200, result.pagination);
});

export const getMyApplications = asyncHandler(async (req, res) => {
  const result = await jobService.listWorkerApplications({
    workerId: req.user._id,
    page: req.query.page,
    limit: req.query.limit,
  });
  return ApiResponse.success(
    res,
    { applications: result.applications },
    'Job applications fetched',
    200,
    result.pagination
  );
});

export const getJobDetails = asyncHandler(async (req, res) => {
  const job = await jobService.getJobById({ jobId: req.params.id, user: req.user });
  return ApiResponse.success(res, { job }, 'Job details fetched');
});

export const acceptJob = asyncHandler(async (req, res) => {
  const result = await jobService.acceptJobFirstWins({
    jobId: req.params.id,
    workerUser: req.user,
    req,
  });
  return ApiResponse.created(res, result, 'Job accepted and booking confirmed');
});

export const applyJob = asyncHandler(async (req, res) => {
  const job = await jobService.applyForJobSelection({
    jobId: req.params.id,
    workerUser: req.user,
    proposedWage: req.body.proposedWage,
    note: req.body.note,
    req,
  });
  return ApiResponse.success(res, { job }, 'Application submitted');
});

export const getApplicants = asyncHandler(async (req, res) => {
  const result = await jobService.getJobApplicantsForHirer({
    jobId: req.params.id,
    hirerUser: req.user,
  });
  return ApiResponse.success(res, result, 'Job applicants fetched');
});

export const selectApplicant = asyncHandler(async (req, res) => {
  const result = await jobService.selectJobApplicant({
    jobId: req.params.id,
    workerId: req.params.workerId,
    hirerUser: req.user,
    req,
  });
  return ApiResponse.created(res, result, 'Applicant selected and booking confirmed');
});

export const rejectApplicant = asyncHandler(async (req, res) => {
  const job = await jobService.rejectJobApplicant({
    jobId: req.params.id,
    workerId: req.params.workerId,
    hirerUser: req.user,
  });
  return ApiResponse.success(res, { job }, 'Applicant rejected');
});

export const cancelJob = asyncHandler(async (req, res) => {
  const job = await jobService.cancelJobPosting({
    jobId: req.params.id,
    user: req.user,
    reason: req.body.reason,
    req,
  });
  return ApiResponse.success(res, { job }, 'Job cancelled');
});
