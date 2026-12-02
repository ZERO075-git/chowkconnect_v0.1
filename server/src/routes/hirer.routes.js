import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../constants/enums.js';
import * as hirerController from '../controllers/hirer.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { sensitiveWriteRateLimiter } from '../middleware/rateLimit.middleware.js';
import { uploadAvatarMiddleware } from '../middleware/upload.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { objectIdSchema } from '../validators/common.validator.js';
import { hirerIdParamSchema, upsertHirerProfileSchema } from '../validators/hirer.validator.js';

const router = Router();

router.get('/me', authenticate, authorize(ROLES.HIRER), hirerController.getMyProfile);

router.put(
  '/me',
  authenticate,
  authorize(ROLES.HIRER),
  sensitiveWriteRateLimiter,
  validate(upsertHirerProfileSchema),
  hirerController.upsertMyProfile
);

router.post(
  '/me/avatar',
  authenticate,
  authorize(ROLES.HIRER),
  sensitiveWriteRateLimiter,
  uploadAvatarMiddleware,
  hirerController.uploadAvatar
);

router.get('/favorites', authenticate, authorize(ROLES.HIRER), hirerController.getFavorites);
router.post(
  '/favorites/:workerId',
  authenticate,
  authorize(ROLES.HIRER),
  validate({ params: z.object({ workerId: objectIdSchema }) }),
  hirerController.addFavorite
);
router.delete(
  '/favorites/:workerId',
  authenticate,
  authorize(ROLES.HIRER),
  validate({ params: z.object({ workerId: objectIdSchema }) }),
  hirerController.removeFavorite
);

router.get(
  '/:id',
  authenticate,
  validate(hirerIdParamSchema),
  hirerController.getPublicHirer
);

export default router;
