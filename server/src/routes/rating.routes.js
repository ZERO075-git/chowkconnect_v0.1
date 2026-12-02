import { Router } from 'express';
import { ROLES } from '../constants/enums.js';
import * as ratingController from '../controllers/rating.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { sensitiveWriteRateLimiter } from '../middleware/rateLimit.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { paginationQuerySchema } from '../validators/common.validator.js';
import { createRatingSchema, userIdParamSchema } from '../validators/rating.validator.js';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  authorize(ROLES.WORKER, ROLES.HIRER),
  sensitiveWriteRateLimiter,
  validate(createRatingSchema),
  ratingController.createRating
);

router.get(
  '/mine',
  authorize(ROLES.WORKER, ROLES.HIRER),
  validate({ query: paginationQuerySchema }),
  ratingController.getMyRatings
);

router.get('/user/:userId', validate(userIdParamSchema), ratingController.getUserRatings);

export default router;
