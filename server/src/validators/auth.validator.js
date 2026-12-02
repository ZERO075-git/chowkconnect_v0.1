import { z } from 'zod';
import { PUBLIC_REGISTRATION_ROLES } from '../constants/enums.js';
import { indianPhoneSchema } from './common.validator.js';

export const requestOtpSchema = {
  body: z.object({
    phone: indianPhoneSchema,
    role: z.enum(PUBLIC_REGISTRATION_ROLES).optional(),
  }),
};

export const verifyOtpSchema = {
  body: z.object({
    phone: indianPhoneSchema,
    otp: z
      .string()
      .trim()
      .regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
    role: z.enum(PUBLIC_REGISTRATION_ROLES).optional(),
    name: z.string().trim().min(2).max(80).optional(),
    preferredLanguage: z.enum(['en']).optional(),
  }),
};

export const emailRegisterSchema = {
  body: z.object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Enter a valid Gmail or email address'),
    password: z
      .string()
      .min(6, 'Password must be at least 6 characters')
      .max(128),
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
    role: z.enum(PUBLIC_REGISTRATION_ROLES, {
      message: 'Choose worker or hirer role',
    }),
    phone: indianPhoneSchema.optional(),
  }),
};

export const emailLoginSchema = {
  body: z.object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Enter a valid Gmail or email address'),
    password: z.string().min(1, 'Password is required').max(128),
  }),
};

export const refreshTokenSchema = {
  body: z
    .object({
      refreshToken: z.string().min(10).optional(),
    })
    .optional()
    .default({}),
};

export const updateLanguageSchema = {
  body: z.object({
    preferredLanguage: z.enum(['en']),
  }),
};
