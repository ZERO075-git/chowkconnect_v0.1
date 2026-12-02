import { Router } from 'express';
import { ROLES } from '../constants/enums.js';
import * as adminController from '../controllers/admin.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { paginationQuerySchema } from '../validators/common.validator.js';
import {
  blockUserSchema,
  listAuditLogsQuerySchema,
  listBookingsAdminQuerySchema,
  listDisputesAdminQuerySchema,
  listJobsAdminQuerySchema,
  listUsersAdminQuerySchema,
  listWorkersAdminQuerySchema,
  moderateRatingSchema,
  resolveDisputeSchema,
  verifyWorkerSchema,
  workerDocSideParamSchema,
} from '../validators/admin.validator.js';

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/analytics', adminController.getAnalytics);
router.get('/system-health', adminController.getSystemHealth);

router.get('/workers', validate(listWorkersAdminQuerySchema), adminController.listWorkers);
router.patch('/workers/:id/verify', validate(verifyWorkerSchema), adminController.verifyWorker);
router.get(
  '/workers/:id/identity-document/:side',
  validate(workerDocSideParamSchema),
  adminController.viewWorkerIdentityDoc
);

router.get('/users', validate(listUsersAdminQuerySchema), adminController.listUsers);
router.patch('/users/:id/block', validate(blockUserSchema), adminController.blockUser);

router.get('/disputes', validate(listDisputesAdminQuerySchema), adminController.listDisputes);
router.patch('/disputes/:id/resolve', validate(resolveDisputeSchema), adminController.resolveDispute);

router.get('/ratings', validate({ query: paginationQuerySchema }), adminController.listRatings);
router.patch('/ratings/:id/moderate', validate(moderateRatingSchema), adminController.moderateRating);

router.get('/jobs', validate(listJobsAdminQuerySchema), adminController.listJobs);
router.get('/bookings', validate(listBookingsAdminQuerySchema), adminController.listBookings);
router.get('/payments', validate({ query: paginationQuerySchema }), adminController.listPayments);
router.get('/audit-logs', validate(listAuditLogsQuerySchema), adminController.listAuditLogs);

export default router;
