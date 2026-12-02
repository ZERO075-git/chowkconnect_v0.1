import crypto from 'node:crypto';
import { env } from '../config/env.js';

export const generateNumericOtp = (digits = 6) => {
  const min = 10 ** (digits - 1);
  const max = 10 ** digits;
  return String(crypto.randomInt(min, max));
};

export const hashWithPepper = (value, pepper = env.OTP_PEPPER) => {
  return crypto.createHmac('sha256', pepper).update(String(value)).digest('hex');
};

export const verifyHashedValue = (plainValue, expectedHash, pepper = env.OTP_PEPPER) => {
  const candidate = hashWithPepper(plainValue, pepper);
  const a = Buffer.from(candidate, 'hex');
  const b = Buffer.from(String(expectedHash), 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
};

export const hashToken = (token) => {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
};

export const generateRandomToken = (bytes = 48) => {
  return crypto.randomBytes(bytes).toString('hex');
};

export const verifyHmacSha256 = (payload, signature, secret) => {
  if (!payload || !signature || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(String(signature), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
};

export const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
};

export const verifyPassword = (password, storedHash) => {
  if (!password || !storedHash || !String(storedHash).includes(':')) return false;
  const [salt, keyHex] = String(storedHash).split(':');
  const expectedBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(String(password), salt, 64);
  if (expectedBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, derivedBuf);
};

/**
 * Fuzzes exact coordinates (~250m-400m jitter) when returning worker location publicly
 * to protect exact home coordinates before booking confirmation.
 */
export const fuzzGeoCoordinates = ([lng, lat], precision = 3) => {
  const factor = 10 ** precision;
  return [Math.round(lng * factor) / factor, Math.round(lat * factor) / factor];
};
