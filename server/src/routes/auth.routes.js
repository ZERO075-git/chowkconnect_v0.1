import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authOtpRateLimiter } from '../middleware/rateLimit.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  emailLoginSchema,
  emailRegisterSchema,
  refreshTokenSchema,
  requestOtpSchema,
  updateLanguageSchema,
  verifyOtpSchema,
} from '../validators/auth.validator.js';

const router = Router();

router.post(
  '/email/register',
  authOtpRateLimiter,
  validate(emailRegisterSchema),
  authController.registerEmail
);

router.post(
  '/email/login',
  authOtpRateLimiter,
  validate(emailLoginSchema),
  authController.loginEmail
);

router.post(
  '/request-otp',
  authOtpRateLimiter,
  validate(requestOtpSchema),
  authController.requestOtp
);

router.post(
  '/verify-otp',
  authOtpRateLimiter,
  validate(verifyOtpSchema),
  authController.verifyOtp
);

router.post('/refresh', validate(refreshTokenSchema), authController.refreshToken);
router.post('/logout', authController.logout);

router.get('/me', authenticate, authController.getMe);
router.patch(
  '/me/language',
  authenticate,
  validate(updateLanguageSchema),
  authController.updateLanguage
);

export default router;
