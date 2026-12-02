import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../constants/enums.js';
import * as paymentController from '../controllers/payment.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { sensitiveWriteRateLimiter } from '../middleware/rateLimit.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { objectIdSchema, paginationQuerySchema } from '../validators/common.validator.js';

const router = Router();

// Public webhook endpoint authenticated via X-Razorpay-Signature HMAC-SHA256
router.post('/webhook', paymentController.razorpayWebhook);

router.use(authenticate);

router.post(
  '/bookings/:bookingId/create-link',
  sensitiveWriteRateLimiter,
  validate({ params: z.object({ bookingId: objectIdSchema }) }),
  paymentController.createPaymentLink
);

router.post(
  '/bookings/:bookingId/reconcile',
  sensitiveWriteRateLimiter,
  validate({ params: z.object({ bookingId: objectIdSchema }) }),
  paymentController.reconcilePayment
);

router.post(
  '/mock-complete/:paymentLinkId',
  authorize(ROLES.HIRER),
  sensitiveWriteRateLimiter,
  validate({ params: z.object({ paymentLinkId: z.string().min(5) }) }),
  paymentController.mockCompletePayment
);

router.get(
  '/ledger',
  authorize(ROLES.WORKER),
  validate({ query: paginationQuerySchema }),
  paymentController.getWageLedger
);

router.get(
  '/history',
  authorize(ROLES.HIRER),
  validate({ query: paginationQuerySchema }),
  paymentController.getHirerPayments
);

export default router;
