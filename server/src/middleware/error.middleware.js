import { ZodError } from 'zod';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

export const notFoundHandler = (req, _res, next) => {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`, 'ROUTE_NOT_FOUND'));
};

export const errorHandler = (err, req, res, _next) => {
  let error = err;

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    error = ApiError.badRequest('Validation failed', 'VALIDATION_ERROR', details);
  } else if (err?.name === 'ValidationError' && err?.errors) {
    const details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    error = ApiError.badRequest('Database validation failed', 'MONGOOSE_VALIDATION_ERROR', details);
  } else if (err?.name === 'CastError') {
    error = ApiError.badRequest(`Invalid ${err.path}: ${err.value}`, 'INVALID_ID');
  } else if (err?.code === 11000) {
    const fields = Object.keys(err.keyPattern || err.keyValue || {});
    error = ApiError.conflict(
      `Duplicate value for ${fields.join(', ') || 'unique field'}`,
      'DUPLICATE_KEY',
      { fields }
    );
  } else if (err?.name === 'JsonWebTokenError') {
    error = ApiError.unauthorized('Invalid authentication token', 'INVALID_TOKEN');
  } else if (err?.name === 'TokenExpiredError') {
    error = ApiError.unauthorized('Authentication token expired', 'TOKEN_EXPIRED');
  } else if (!(err instanceof ApiError)) {
    error = new ApiError(
      err?.statusCode || 500,
      env.isProduction ? 'Internal server error' : err?.message || 'Internal server error',
      'INTERNAL_ERROR'
    );
  }

  if (error.statusCode >= 500) {
    logger.error(
      { err, path: req.originalUrl, method: req.method },
      'Unhandled server error'
    );
  }

  const payload = {
    success: false,
    message: error.message,
    code: error.code,
  };

  if (error.details) {
    payload.details = error.details;
  }

  if (!env.isProduction && error.statusCode >= 500 && err?.stack) {
    payload.stack = err.stack;
  }

  return res.status(error.statusCode).json(payload);
};
