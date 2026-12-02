import pino from 'pino';
import { env } from '../config/env.js';

export const logger = pino({
  level: env.isTest ? 'silent' : env.isProduction ? 'info' : 'debug',
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      '*.otp',
      '*.otpHash',
      '*.tokenHash',
      '*.password',
      '*.secret',
    ],
    censor: '[REDACTED]',
  },
  base: {
    service: 'chowkconnect-api',
    env: env.NODE_ENV,
  },
});
