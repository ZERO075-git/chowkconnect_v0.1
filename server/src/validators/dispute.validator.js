import { z } from 'zod';
import { DISPUTE_PRIORITY, DISPUTE_TYPE } from '../constants/enums.js';
import { geoPointInputSchema, objectIdSchema, paginationQuerySchema } from './common.validator.js';

export const createDisputeSchema = {
  body: z.object({
    bookingId: objectIdSchema.optional(),
    type: z.enum(Object.values(DISPUTE_TYPE)).default(DISPUTE_TYPE.OTHER),
    priority: z.enum(Object.values(DISPUTE_PRIORITY)).default(DISPUTE_PRIORITY.MEDIUM),
    title: z.string().trim().min(3).max(140),
    description: z.string().trim().min(5).max(1500),
    evidenceUrls: z.array(z.string().trim().url()).max(5).optional().default([]),
  }),
};

export const triggerSosSchema = {
  body: z.object({
    bookingId: objectIdSchema.optional(),
    description: z
      .string()
      .trim()
      .min(3)
      .max(1000)
      .optional()
      .default('Emergency SOS alert triggered by user'),
    location: geoPointInputSchema.optional(),
  }),
};

export const disputeIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const listMyDisputesQuerySchema = {
  query: paginationQuerySchema,
};
