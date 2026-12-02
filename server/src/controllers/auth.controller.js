import { env } from '../config/env.js';
import * as authService from '../services/auth.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const REFRESH_COOKIE_NAME = 'cc_refresh_token';

const setRefreshCookie = (res, token, expiresAt) => {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: env.isProduction ? 'none' : 'lax',
    expires: expiresAt,
    path: '/api/v1/auth',
  });
};

const clearRefreshCookie = (res) => {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: env.isProduction ? 'none' : 'lax',
    path: '/api/v1/auth',
  });
};

export const requestOtp = asyncHandler(async (req, res) => {
  const data = await authService.requestLoginOtp({
    phone: req.body.phone,
    ipAddress: req.ip,
  });
  return ApiResponse.success(res, data, 'OTP sent successfully');
});

export const registerEmail = asyncHandler(async (req, res) => {
  const result = await authService.registerWithEmail({
    ...req.body,
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || '',
    req,
  });

  setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);

  return ApiResponse.created(
    res,
    {
      isNewUser: result.isNewUser,
      user: result.user,
      profile: result.profile,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    },
    'Registration successful'
  );
});

export const loginEmail = asyncHandler(async (req, res) => {
  const result = await authService.loginWithEmail({
    ...req.body,
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || '',
  });

  setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);

  return ApiResponse.success(
    res,
    {
      isNewUser: result.isNewUser,
      user: result.user,
      profile: result.profile,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    },
    'Login successful'
  );
});

export const verifyOtp = asyncHandler(async (req, res) => {
  const result = await authService.verifyLoginOtp({
    ...req.body,
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || '',
    req,
  });

  setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);

  return ApiResponse.success(
    res,
    {
      isNewUser: result.isNewUser,
      user: result.user,
      profile: result.profile,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    },
    result.isNewUser ? 'Registration successful' : 'Login successful'
  );
});

export const refreshToken = asyncHandler(async (req, res) => {
  const incomingToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
  const result = await authService.rotateRefreshToken({
    rawRefreshToken: incomingToken,
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || '',
  });

  setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);

  return ApiResponse.success(
    res,
    {
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    },
    'Token refreshed'
  );
});

export const logout = asyncHandler(async (req, res) => {
  const incomingToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
  await authService.logoutUser({
    rawRefreshToken: incomingToken,
    userId: req.user?._id,
  });
  clearRefreshCookie(res);
  return ApiResponse.success(res, { loggedOut: true }, 'Logged out successfully');
});

export const getMe = asyncHandler(async (req, res) => {
  const data = await authService.getCurrentUserWithProfile(req.user);
  return ApiResponse.success(res, data, 'Authenticated user loaded');
});

export const updateLanguage = asyncHandler(async (req, res) => {
  const user = await authService.updateUserLanguage(req.user, req.body.preferredLanguage);
  return ApiResponse.success(res, { user }, 'Language preference updated');
});
