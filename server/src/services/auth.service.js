import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { smsAdapter } from '../config/integrations.js';
import { OTP_PURPOSE, PUBLIC_REGISTRATION_ROLES, ROLES } from '../constants/enums.js';
import { HirerProfile } from '../models/HirerProfile.js';
import { OtpSession } from '../models/OtpSession.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { User } from '../models/User.js';
import { WorkerProfile } from '../models/WorkerProfile.js';
import { ApiError } from '../utils/ApiError.js';
import {
  generateNumericOtp,
  generateRandomToken,
  hashPassword,
  hashToken,
  hashWithPepper,
  verifyHashedValue,
  verifyPassword,
} from '../utils/crypto.js';
import { recordAuditLog } from './audit.service.js';

const parseDurationMs = (durationStr) => {
  const match = /^(\d+)([smhd])$/.exec(String(durationStr));
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const amount = Number(match[1]);
  const unit = match[2];
  const multipliers = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return amount * multipliers[unit];
};

const signAccessToken = (user) =>
  jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      phone: user.phone || null,
      email: user.email || null,
      type: 'access',
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN }
  );

const issueTokenPair = async ({ user, familyId = null, ipAddress = '', userAgent = '' }) => {
  const accessToken = signAccessToken(user);
  const rawRefreshToken = generateRandomToken(48);
  const tokenHash = hashToken(rawRefreshToken);
  const tokenFamilyId = familyId || crypto.randomUUID();
  const expiresAt = new Date(Date.now() + parseDurationMs(env.JWT_REFRESH_EXPIRES_IN));

  await RefreshToken.create({
    user: user._id,
    tokenHash,
    familyId: tokenFamilyId,
    expiresAt,
    createdByIp: ipAddress,
    userAgent,
  });

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    refreshExpiresAt: expiresAt,
  };
};

export const requestLoginOtp = async ({ phone, ipAddress = '' }) => {
  const existingUser = await User.findOne({ phone });
  if (existingUser && (!existingUser.isActive || existingUser.isBlocked)) {
    throw ApiError.forbidden(
      existingUser.blockedReason || 'Account is blocked. Contact support.',
      'ACCOUNT_BLOCKED'
    );
  }

  const latestSession = await OtpSession.findOne({
    phone,
    purpose: OTP_PURPOSE.LOGIN,
    consumedAt: null,
  }).sort({ createdAt: -1 });

  if (latestSession) {
    const elapsedSec = Math.floor((Date.now() - latestSession.lastSentAt.getTime()) / 1000);
    if (elapsedSec < env.OTP_RESEND_COOLDOWN_SECONDS) {
      const waitSeconds = env.OTP_RESEND_COOLDOWN_SECONDS - elapsedSec;
      throw ApiError.tooManyRequests(
        `Please wait ${waitSeconds}s before requesting another OTP`,
        'OTP_RESEND_COOLDOWN'
      );
    }
  }

  const otp = generateNumericOtp(6);
  const otpHash = hashWithPepper(otp);
  const expiresAt = new Date(Date.now() + env.OTP_EXPIRY_SECONDS * 1000);

  await OtpSession.create({
    phone,
    purpose: OTP_PURPOSE.LOGIN,
    otpHash,
    maxAttempts: env.OTP_MAX_ATTEMPTS,
    resendCount: latestSession ? latestSession.resendCount + 1 : 0,
    lastSentAt: new Date(),
    expiresAt,
    ipAddress,
  });

  await smsAdapter.sendOtp({ phone, otp, purpose: OTP_PURPOSE.LOGIN });

  const result = {
    phone,
    isExistingUser: Boolean(existingUser),
    existingRole: existingUser ? existingUser.role : null,
    expiresInSeconds: env.OTP_EXPIRY_SECONDS,
    resendCooldownSeconds: env.OTP_RESEND_COOLDOWN_SECONDS,
  };

  if (!env.isProduction && env.OTP_DEV_ECHO) {
    result.devOtp = otp;
  }

  return result;
};

export const verifyLoginOtp = async ({
  phone,
  otp,
  role,
  name,
  preferredLanguage,
  ipAddress = '',
  userAgent = '',
  req = null,
}) => {
  const session = await OtpSession.findOne({
    phone,
    purpose: OTP_PURPOSE.LOGIN,
    consumedAt: null,
  })
    .select('+otpHash')
    .sort({ createdAt: -1 });

  if (!session) {
    throw ApiError.badRequest('No active OTP found. Please request a new OTP.', 'OTP_NOT_FOUND');
  }

  if (session.expiresAt.getTime() < Date.now()) {
    throw ApiError.badRequest('OTP has expired. Please request a new OTP.', 'OTP_EXPIRED');
  }

  if (session.attempts >= session.maxAttempts) {
    throw ApiError.tooManyRequests(
      'Maximum OTP verification attempts exceeded. Request a new OTP.',
      'OTP_MAX_ATTEMPTS'
    );
  }

  const isMatch = verifyHashedValue(otp, session.otpHash);
  if (!isMatch) {
    session.attempts += 1;
    await session.save();
    const remaining = Math.max(0, session.maxAttempts - session.attempts);
    throw ApiError.badRequest(
      remaining > 0
        ? `Invalid OTP. ${remaining} attempt(s) remaining.`
        : 'Invalid OTP. Maximum attempts reached; request a new OTP.',
      'INVALID_OTP',
      { attemptsRemaining: remaining }
    );
  }

  session.consumedAt = new Date();
  await session.save();

  let user = await User.findOne({ phone });
  let isNewUser = false;

  if (!user) {
    if (!role || !PUBLIC_REGISTRATION_ROLES.includes(role)) {
      throw ApiError.badRequest(
        'Please choose your account role (worker or hirer) to complete registration',
        'ROLE_REQUIRED'
      );
    }

    user = await User.create({
      phone,
      role,
      name: name || '',
      preferredLanguage: preferredLanguage || 'en',
      phoneVerifiedAt: new Date(),
      lastLoginAt: new Date(),
    });
    isNewUser = true;

    await recordAuditLog({
      actor: user._id,
      actorRole: user.role,
      action: 'USER_REGISTERED',
      entityType: 'User',
      entityId: user._id,
      after: { phone: user.phone, role: user.role },
      req,
    });
  } else {
    if (!user.isActive || user.isBlocked) {
      throw ApiError.forbidden(
        user.blockedReason || 'Account is blocked. Contact support.',
        'ACCOUNT_BLOCKED'
      );
    }
    // Never trust frontend role for an existing account
    user.phoneVerifiedAt = user.phoneVerifiedAt || new Date();
    user.lastLoginAt = new Date();
    if (name && !user.name) user.name = name;
    await user.save();
  }

  const tokens = await issueTokenPair({ user, ipAddress, userAgent });
  const profileSummary = await getProfileSummaryForUser(user);

  return {
    isNewUser,
    user: sanitizeUser(user),
    profile: profileSummary,
    ...tokens,
  };
};

export const rotateRefreshToken = async ({ rawRefreshToken, ipAddress = '', userAgent = '' }) => {
  if (!rawRefreshToken) {
    throw ApiError.unauthorized('Refresh token is required', 'MISSING_REFRESH_TOKEN');
  }

  const tokenHash = hashToken(rawRefreshToken);
  const stored = await RefreshToken.findOne({ tokenHash });

  if (!stored) {
    throw ApiError.unauthorized('Invalid refresh token', 'INVALID_REFRESH_TOKEN');
  }

  // Reuse detection: if token was already revoked or rotated, compromise is suspected -> revoke whole family
  if (stored.revokedAt || stored.replacedByTokenHash) {
    await RefreshToken.updateMany(
      { familyId: stored.familyId, revokedAt: null },
      { $set: { revokedAt: new Date(), revokedReason: 'TOKEN_REUSE_DETECTED' } }
    );
    throw ApiError.unauthorized(
      'Refresh token reuse detected. Please log in again.',
      'TOKEN_REUSE_DETECTED'
    );
  }

  if (stored.expiresAt.getTime() < Date.now()) {
    stored.revokedAt = new Date();
    stored.revokedReason = 'EXPIRED';
    await stored.save();
    throw ApiError.unauthorized('Refresh token expired. Please log in again.', 'REFRESH_EXPIRED');
  }

  const user = await User.findById(stored.user);
  if (!user || !user.isActive || user.isBlocked) {
    throw ApiError.forbidden('Account is inactive or blocked', 'ACCOUNT_BLOCKED');
  }

  const nextTokens = await issueTokenPair({
    user,
    familyId: stored.familyId,
    ipAddress,
    userAgent,
  });

  stored.replacedByTokenHash = hashToken(nextTokens.refreshToken);
  stored.revokedAt = new Date();
  stored.revokedReason = 'ROTATED';
  await stored.save();

  return {
    user: sanitizeUser(user),
    ...nextTokens,
  };
};

export const logoutUser = async ({ rawRefreshToken, userId }) => {
  if (rawRefreshToken) {
    const tokenHash = hashToken(rawRefreshToken);
    const stored = await RefreshToken.findOne({ tokenHash });
    if (stored) {
      await RefreshToken.updateMany(
        { familyId: stored.familyId, revokedAt: null },
        { $set: { revokedAt: new Date(), revokedReason: 'USER_LOGOUT' } }
      );
    }
  } else if (userId) {
    await RefreshToken.updateMany(
      { user: userId, revokedAt: null },
      { $set: { revokedAt: new Date(), revokedReason: 'USER_LOGOUT' } }
    );
  }
  return { loggedOut: true };
};

export const getCurrentUserWithProfile = async (user) => {
  const profile = await getProfileSummaryForUser(user);
  return {
    user: sanitizeUser(user),
    profile,
  };
};

export const updateUserLanguage = async (user, preferredLanguage) => {
  user.preferredLanguage = preferredLanguage;
  await user.save();
  return sanitizeUser(user);
};

export const getProfileSummaryForUser = async (user) => {
  if (user.role === ROLES.WORKER) {
    return WorkerProfile.findOne({ user: user._id }).lean();
  }
  if (user.role === ROLES.HIRER) {
    return HirerProfile.findOne({ user: user._id }).lean();
  }
  return null;
};

export const registerWithEmail = async ({
  email,
  password,
  name,
  role,
  phone = undefined,
  ipAddress = '',
  userAgent = '',
  req = null,
}) => {
  if (!PUBLIC_REGISTRATION_ROLES.includes(role)) {
    throw ApiError.badRequest(
      'Please choose worker or hirer role to register',
      'ROLE_REQUIRED'
    );
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existingEmail = await User.findOne({ email: normalizedEmail });
  if (existingEmail) {
    throw ApiError.conflict(
      'An account with this Gmail / email already exists. Please log in.',
      'EMAIL_ALREADY_REGISTERED'
    );
  }

  if (phone) {
    const existingPhone = await User.findOne({ phone });
    if (existingPhone) {
      throw ApiError.conflict(
        'An account with this mobile number already exists.',
        'PHONE_ALREADY_REGISTERED'
      );
    }
  }

  const passwordHash = hashPassword(password);
  const user = await User.create({
    email: normalizedEmail,
    ...(phone ? { phone } : {}),
    passwordHash,
    authProvider: 'email_password',
    name,
    role,
    preferredLanguage: 'en',
    emailVerifiedAt: new Date(),
    lastLoginAt: new Date(),
  });

  await recordAuditLog({
    actor: user._id,
    actorRole: user.role,
    action: 'USER_REGISTERED_EMAIL',
    entityType: 'User',
    entityId: user._id,
    after: { email: user.email, role: user.role },
    req,
  });

  const tokens = await issueTokenPair({ user, ipAddress, userAgent });
  const profileSummary = await getProfileSummaryForUser(user);

  return {
    isNewUser: true,
    user: sanitizeUser(user),
    profile: profileSummary,
    ...tokens,
  };
};

export const loginWithEmail = async ({
  email,
  password,
  ipAddress = '',
  userAgent = '',
}) => {
  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
    throw ApiError.unauthorized('Invalid Gmail / email or password', 'INVALID_CREDENTIALS');
  }

  if (!user.isActive || user.isBlocked) {
    throw ApiError.forbidden(
      user.blockedReason || 'Account is blocked. Contact support.',
      'ACCOUNT_BLOCKED'
    );
  }

  user.lastLoginAt = new Date();
  await user.save();

  const tokens = await issueTokenPair({ user, ipAddress, userAgent });
  const profileSummary = await getProfileSummaryForUser(user);

  return {
    isNewUser: false,
    user: sanitizeUser(user),
    profile: profileSummary,
    ...tokens,
  };
};

export const sanitizeUser = (user) => ({
  id: user._id.toString(),
  phone: user.phone || null,
  email: user.email || null,
  authProvider: user.authProvider || 'phone_otp',
  name: user.name,
  role: user.role,
  avatarUrl: user.avatarUrl,
  preferredLanguage: user.preferredLanguage,
  isActive: user.isActive,
  phoneVerifiedAt: user.phoneVerifiedAt,
  emailVerifiedAt: user.emailVerifiedAt,
  lastLoginAt: user.lastLoginAt,
  createdAt: user.createdAt,
});
