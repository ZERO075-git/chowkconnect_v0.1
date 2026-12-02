import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const createLimiter = ({ windowMs, max, message, code }) =>
  rateLimit({
    windowMs,
    max: env.isTest ? Math.max(max, 200) : max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(ApiError.tooManyRequests(message, code));
    },
  });

export const apiRateLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: 'Too many requests from this IP, please try again shortly.',
  code: 'API_RATE_LIMIT',
});

export const authOtpRateLimiter = createLimiter({
  windowMs: 10 * 60 * 1000,
  max: 10,
  message: 'Too many OTP requests. Please wait before trying again.',
  code: 'OTP_RATE_LIMIT',
});

export const sensitiveWriteRateLimiter = createLimiter({
  windowMs: 5 * 60 * 1000,
  max: 60,
  message: 'Too many write actions. Please slow down.',
  code: 'WRITE_RATE_LIMIT',
});
