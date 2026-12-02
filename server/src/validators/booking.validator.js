import { z } from 'zod';
import { BOOKING_STATUS } from '../constants/enums.js';
import { objectIdSchema, paginationQuerySchema } from './common.validator.js';

export const listBookingsQuerySchema = {
  query: paginationQuerySchema.extend({
    status: z.enum(Object.values(BOOKING_STATUS)).optional(),
  }),
};

export const bookingIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const verifyAttendanceOtpSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    otp: z
      .string()
      .trim()
      .regex(/^\d{6}$/, 'Attendance OTP must be a 6-digit code'),
  }),
};

export const cancelBookingSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      reason: z.string().trim().max(300).optional().default('Cancelled by user'),
    })
    .optional()
    .default({ reason: 'Cancelled by user' }),
};

export const addBookingBonusSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    bonusAmountInr: z.coerce.number().min(0).max(50000),
    bonusReason: z.string().trim().max(200).optional().default('Overtime / tool allowance'),
  }),
};

export const dailyCheckInSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    dayNumber: z.coerce.number().int().min(1).max(90),
    action: z.enum(['CHECK_IN', 'CHECK_OUT']).default('CHECK_IN'),
    notes: z.string().trim().max(200).optional().default(''),
  }),
};
