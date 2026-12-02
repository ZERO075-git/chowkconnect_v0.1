import { Router } from 'express';
import { ROLES } from '../constants/enums.js';
import * as disputeController from '../controllers/dispute.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { listMyDisputesQuerySchema, triggerSosSchema } from '../validators/dispute.validator.js';

const router = Router();

router.use(authenticate, authorize(ROLES.WORKER, ROLES.HIRER));

router.post('/', validate(triggerSosSchema), disputeController.triggerSos);
router.get('/mine', validate(listMyDisputesQuerySchema), disputeController.getMySosAlerts);

export default router;
