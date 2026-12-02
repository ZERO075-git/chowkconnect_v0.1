import { Router } from 'express';
import { ROLES } from '../constants/enums.js';
import * as bookingController from '../controllers/booking.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { sensitiveWriteRateLimiter } from '../middleware/rateLimit.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  addBookingBonusSchema,
  bookingIdParamSchema,
  cancelBookingSchema,
  dailyCheckInSchema,
  listBookingsQuerySchema,
  verifyAttendanceOtpSchema,
} from '../validators/booking.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', validate(listBookingsQuerySchema), bookingController.listBookings);
router.get('/:id', validate(bookingIdParamSchema), bookingController.getBookingDetails);

router.post(
  '/:id/start-otp',
  authorize(ROLES.HIRER),
  sensitiveWriteRateLimiter,
  validate(bookingIdParamSchema),
  bookingController.generateStartOtp
);

router.post(
  '/:id/verify-start-otp',
  authorize(ROLES.WORKER),
  sensitiveWriteRateLimiter,
  validate(verifyAttendanceOtpSchema),
  bookingController.verifyStartOtp
);

router.post(
  '/:id/end-otp',
  authorize(ROLES.HIRER),
  sensitiveWriteRateLimiter,
  validate(bookingIdParamSchema),
  bookingController.generateEndOtp
);

router.post(
  '/:id/verify-end-otp',
  authorize(ROLES.WORKER),
  sensitiveWriteRateLimiter,
  validate(verifyAttendanceOtpSchema),
  bookingController.verifyEndOtp
);

router.patch(
  '/:id/cancel',
  sensitiveWriteRateLimiter,
  validate(cancelBookingSchema),
  bookingController.cancelBooking
);

router.patch(
  '/:id/bonus',
  authorize(ROLES.HIRER),
  sensitiveWriteRateLimiter,
  validate(addBookingBonusSchema),
  bookingController.addBonus
);

router.post(
  '/:id/check-in',
  authorize(ROLES.WORKER),
  sensitiveWriteRateLimiter,
  validate(dailyCheckInSchema),
  bookingController.logDailyCheckIn
);

router.get('/:id/receipt', validate(bookingIdParamSchema), bookingController.getReceipt);

export default router;
