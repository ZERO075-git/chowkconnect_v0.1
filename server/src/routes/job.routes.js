import { Router } from 'express';
import { ROLES } from '../constants/enums.js';
import * as jobController from '../controllers/job.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { sensitiveWriteRateLimiter } from '../middleware/rateLimit.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { paginationQuerySchema } from '../validators/common.validator.js';
import {
  applicantDecisionSchema,
  applyJobSchema,
  cancelJobSchema,
  createJobSchema,
  jobIdParamSchema,
  listMyJobsQuerySchema,
  nearbyJobsQuerySchema,
} from '../validators/job.validator.js';

const router = Router();

router.get('/wage-guide', jobController.getWageGuide);

router.use(authenticate);

// Hirer creates & lists own jobs
router.post(
  '/',
  authorize(ROLES.HIRER),
  sensitiveWriteRateLimiter,
  validate(createJobSchema),
  jobController.createJob
);

router.get(
  '/mine',
  authorize(ROLES.HIRER),
  validate(listMyJobsQuerySchema),
  jobController.getMyPostedJobs
);

// Worker discovers nearby jobs & views applications
router.get(
  '/nearby',
  authorize(ROLES.WORKER),
  validate(nearbyJobsQuerySchema),
  jobController.getNearbyJobs
);

router.get(
  '/my-applications',
  authorize(ROLES.WORKER),
  validate({ query: paginationQuerySchema }),
  jobController.getMyApplications
);

// Shared details
router.get('/:id', validate(jobIdParamSchema), jobController.getJobDetails);

// Worker acceptance & application
router.post(
  '/:id/accept',
  authorize(ROLES.WORKER),
  sensitiveWriteRateLimiter,
  validate(jobIdParamSchema),
  jobController.acceptJob
);

router.post(
  '/:id/apply',
  authorize(ROLES.WORKER),
  sensitiveWriteRateLimiter,
  validate(applyJobSchema),
  jobController.applyJob
);

// Hirer applicant management & cancellation
router.get(
  '/:id/applicants',
  authorize(ROLES.HIRER, ROLES.ADMIN),
  validate(jobIdParamSchema),
  jobController.getApplicants
);

router.post(
  '/:id/applicants/:workerId/select',
  authorize(ROLES.HIRER),
  sensitiveWriteRateLimiter,
  validate(applicantDecisionSchema),
  jobController.selectApplicant
);

router.post(
  '/:id/applicants/:workerId/reject',
  authorize(ROLES.HIRER),
  sensitiveWriteRateLimiter,
  validate(applicantDecisionSchema),
  jobController.rejectApplicant
);

router.patch(
  '/:id/cancel',
  authorize(ROLES.HIRER, ROLES.ADMIN),
  sensitiveWriteRateLimiter,
  validate(cancelJobSchema),
  jobController.cancelJob
);

export default router;
