import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { apiRateLimiter } from './middleware/rateLimit.middleware.js';
import { sanitizeRequest } from './middleware/sanitize.middleware.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import { PUBLIC_UPLOAD_DIR } from './services/storage.service.js';
import apiV1Routes from './routes/index.js';

export const createApp = () => {
  const app = express();

  // Trust reverse proxy (Render / Nginx / Docker) for accurate IP rate limiting
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || env.corsOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Razorpay-Signature', 'X-Request-Id'],
    })
  );

  app.use(compression());
  app.use(cookieParser());

  // Capture rawBody for Razorpay webhook HMAC verification while parsing JSON
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        if (req.originalUrl.includes('/payments/webhook')) {
          req.rawBody = buf.toString('utf8');
        }
      },
    })
  );
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(sanitizeRequest);

  // Serve only public avatars when local-mock storage is active (private identity docs are never static-served)
  app.use(
    '/uploads/avatars',
    express.static(path.join(PUBLIC_UPLOAD_DIR, 'avatars'), {
      maxAge: '7d',
      index: false,
    })
  );

  app.get('/', (_req, res) => {
    res.json({
      success: true,
      service: 'ChowkConnect API',
      version: 'v1',
      health: '/api/v1/health',
    });
  });

  app.use('/api/v1', apiRateLimiter, apiV1Routes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
