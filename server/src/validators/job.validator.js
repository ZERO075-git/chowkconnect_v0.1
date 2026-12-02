import { z } from 'zod';
import {
  ACCEPTANCE_MODE,
  JOB_STATUS,
  SEARCH_RADII_KM,
  WORKER_SKILLS,
} from '../constants/enums.js';
import { geoPointInputSchema, objectIdSchema, paginationQuerySchema } from './common.validator.js';

export const createJobSchema = {
  body: z.object({
    title: z.string().trim().min(3, 'Job title must be at least 3 characters').max(120),
    description: z.string().trim().max(1000).optional().default(''),
    skill: z.enum(WORKER_SKILLS),
    workersNeeded: z.coerce.number().int().min(1).max(50).default(1),
    wagePerDay: z.coerce.number().min(100, 'Minimum daily wage is ₹100').max(50000),
    workDate: z.coerce.date(),
    durationDays: z.coerce.number().int().min(1).max(90).default(1),
    startTimeSlot: z.string().trim().max(20).optional().default('09:00'),
    location: geoPointInputSchema,
    address: z
      .object({
        area: z.string().trim().max(120).optional().default(''),
        city: z.string().trim().max(80).optional().default(''),
        landmark: z.string().trim().max(120).optional().default(''),
        pincode: z
          .string()
          .trim()
          .regex(/^\d{6}$/, 'Pincode must be 6 digits')
          .optional(),
      })
      .optional()
      .default({}),
    searchRadiusKm: z
      .coerce
      .number()
      .refine((v) => SEARCH_RADII_KM.includes(v), {
        message: 'Search radius must be 5, 10, or 20 km',
      })
      .default(10),
    acceptanceMode: z
      .enum(Object.values(ACCEPTANCE_MODE))
      .default(ACCEPTANCE_MODE.FIRST_ACCEPT_WINS),
    invitedWorkerId: objectIdSchema.optional(),
    expiresInHours: z.coerce.number().min(1).max(168).default(24),
  }),
};

export const nearbyJobsQuerySchema = {
  query: paginationQuerySchema.extend({
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    radiusKm: z
      .coerce
      .number()
      .refine((v) => SEARCH_RADII_KM.includes(v), {
        message: 'Radius must be 5, 10, or 20 km',
      })
      .optional(),
    skill: z.enum(WORKER_SKILLS).optional(),
    minWage: z.coerce.number().min(0).optional(),
  }),
};

export const listMyJobsQuerySchema = {
  query: paginationQuerySchema.extend({
    status: z.enum(Object.values(JOB_STATUS)).optional(),
  }),
};

export const jobIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const applyJobSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    proposedWage: z.coerce.number().min(100).max(50000).optional(),
    note: z.string().trim().max(250).optional().default(''),
  }),
};

export const applicantDecisionSchema = {
  params: z.object({
    id: objectIdSchema,
    workerId: objectIdSchema,
  }),
};

export const cancelJobSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      reason: z.string().trim().max(300).optional().default('Cancelled by hirer'),
    })
    .optional()
    .default({ reason: 'Cancelled by hirer' }),
};
