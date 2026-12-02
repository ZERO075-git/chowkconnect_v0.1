import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const extractBearerToken = (req) => {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
};

export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    throw ApiError.unauthorized('Access token is required', 'MISSING_ACCESS_TOKEN');
  }

  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
  if (decoded.type !== 'access' || !decoded.sub) {
    throw ApiError.unauthorized('Invalid access token', 'INVALID_TOKEN_TYPE');
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw ApiError.unauthorized('User account no longer exists', 'USER_NOT_FOUND');
  }
  if (!user.isActive || user.isBlocked) {
    throw ApiError.forbidden(
      user.blockedReason || 'Account is deactivated or blocked',
      'ACCOUNT_BLOCKED'
    );
  }

  req.user = user;
  req.auth = decoded;
  next();
});

export const authorize = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(ApiError.unauthorized('Authentication required', 'UNAUTHORIZED'));
  }
  if (!allowedRoles.includes(req.user.role)) {
    return next(
      ApiError.forbidden(
        `Role '${req.user.role}' is not permitted to perform this action`,
        'FORBIDDEN_ROLE'
      )
    );
  }
  return next();
};
