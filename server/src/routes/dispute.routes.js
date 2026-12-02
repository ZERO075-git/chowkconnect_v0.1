import { Router } from 'express';
import { ROLES } from '../constants/enums.js';
import * as disputeController from '../controllers/dispute.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { sensitiveWriteRateLimiter } from '../middleware/rateLimit.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createDisputeSchema,
  disputeIdParamSchema,
  listMyDisputesQuerySchema,
} from '../validators/dispute.validator.js';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  authorize(ROLES.WORKER, ROLES.HIRER),
  sensitiveWriteRateLimiter,
  validate(createDisputeSchema),
  disputeController.createDispute
);

router.get(
  '/mine',
  authorize(ROLES.WORKER, ROLES.HIRER),
  validate(listMyDisputesQuerySchema),
  disputeController.getMyDisputes
);

router.get('/:id', validate(disputeIdParamSchema), disputeController.getDisputeDetails);

export default router;
