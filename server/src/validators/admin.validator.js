import { z } from 'zod';
import {
  BOOKING_STATUS,
  DISPUTE_STATUS,
  JOB_STATUS,
  ROLES,
  VERIFICATION_STATUS,
} from '../constants/enums.js';
import { objectIdSchema, paginationQuerySchema } from './common.validator.js';

export const listWorkersAdminQuerySchema = {
  query: paginationQuerySchema.extend({
    status: z.enum(Object.values(VERIFICATION_STATUS)).optional(),
  }),
};

export const verifyWorkerSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      decision: z.enum([VERIFICATION_STATUS.VERIFIED, VERIFICATION_STATUS.REJECTED]),
      rejectionReason: z.string().trim().max(300).optional(),
    })
    .refine(
      (data) =>
        data.decision !== VERIFICATION_STATUS.REJECTED ||
        (data.rejectionReason && data.rejectionReason.length >= 5),
      {
        message: 'A clear rejection reason (min 5 characters) is required when rejecting',
        path: ['rejectionReason'],
      }
    ),
};

export const workerDocSideParamSchema = {
  params: z.object({
    id: objectIdSchema,
    side: z.enum(['front', 'back']),
  }),
};

export const listUsersAdminQuerySchema = {
  query: paginationQuerySchema.extend({
    role: z.enum(Object.values(ROLES)).optional(),
    isBlocked: z.enum(['true', 'false']).optional(),
    search: z.string().trim().max(60).optional(),
  }),
};

export const blockUserSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    isBlocked: z.boolean(),
    blockedReason: z.string().trim().max(300).optional().default(''),
  }),
};

export const listDisputesAdminQuerySchema = {
  query: paginationQuerySchema.extend({
    status: z.enum(Object.values(DISPUTE_STATUS)).optional(),
    isSos: z.enum(['true', 'false']).optional(),
  }),
};

export const resolveDisputeSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    status: z.enum([
      DISPUTE_STATUS.UNDER_REVIEW,
      DISPUTE_STATUS.RESOLVED,
      DISPUTE_STATUS.REJECTED,
    ]),
    resolutionNote: z.string().trim().min(3).max(1000),
    bookingResolutionStatus: z
      .enum([BOOKING_STATUS.PAID, BOOKING_STATUS.CANCELLED])
      .optional(),
  }),
};

export const moderateRatingSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    isHidden: z.boolean(),
    moderationReason: z.string().trim().min(3).max(300),
  }),
};

export const listJobsAdminQuerySchema = {
  query: paginationQuerySchema.extend({
    status: z.enum(Object.values(JOB_STATUS)).optional(),
  }),
};

export const listBookingsAdminQuerySchema = {
  query: paginationQuerySchema.extend({
    status: z.enum(Object.values(BOOKING_STATUS)).optional(),
  }),
};

export const listAuditLogsQuerySchema = {
  query: paginationQuerySchema.extend({
    action: z.string().trim().max(80).optional(),
    entityType: z.string().trim().max(60).optional(),
  }),
};
