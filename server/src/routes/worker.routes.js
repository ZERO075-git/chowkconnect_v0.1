import { Router } from 'express';
import { ROLES } from '../constants/enums.js';
import * as workerController from '../controllers/worker.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { sensitiveWriteRateLimiter } from '../middleware/rateLimit.middleware.js';
import {
  uploadAvatarMiddleware,
  uploadIdentityDocsMiddleware,
} from '../middleware/upload.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  discoverWorkersQuerySchema,
  toggleAvailabilitySchema,
  uploadIdentityDocSchema,
  upsertWorkerProfileSchema,
  workerIdParamSchema,
} from '../validators/worker.validator.js';

const router = Router();

router.get('/me', authenticate, authorize(ROLES.WORKER), workerController.getMyProfile);
router.get('/me/id-card', authenticate, authorize(ROLES.WORKER), workerController.getMyIdCard);

router.put(
  '/me',
  authenticate,
  authorize(ROLES.WORKER),
  sensitiveWriteRateLimiter,
  validate(upsertWorkerProfileSchema),
  workerController.upsertMyProfile
);

router.patch(
  '/me/availability',
  authenticate,
  authorize(ROLES.WORKER),
  validate(toggleAvailabilitySchema),
  workerController.toggleAvailability
);

router.post(
  '/me/avatar',
  authenticate,
  authorize(ROLES.WORKER),
  sensitiveWriteRateLimiter,
  uploadAvatarMiddleware,
  workerController.uploadAvatar
);

router.post(
  '/me/identity-document',
  authenticate,
  authorize(ROLES.WORKER),
  sensitiveWriteRateLimiter,
  uploadIdentityDocsMiddleware,
  validate(uploadIdentityDocSchema),
  workerController.uploadIdentityDocument
);

router.get(
  '/discover',
  authenticate,
  authorize(ROLES.HIRER, ROLES.ADMIN),
  validate(discoverWorkersQuerySchema),
  workerController.discoverWorkers
);

router.get(
  '/:id/verify-card',
  validate(workerIdParamSchema),
  workerController.verifyWorkerCard
);

router.get(
  '/:id',
  authenticate,
  validate(workerIdParamSchema),
  workerController.getPublicWorker
);

export default router;
