import { z } from 'zod';
import { objectIdSchema, paginationQuerySchema } from './common.validator.js';

export const createRatingSchema = {
  body: z.object({
    bookingId: objectIdSchema,
    score: z.coerce.number().int().min(1, 'Rating must be 1 to 5').max(5),
    tags: z.array(z.string().trim().max(40)).max(6).optional().default([]),
    comment: z.string().trim().max(500).optional().default(''),
  }),
};

export const userIdParamSchema = {
  params: z.object({
    userId: objectIdSchema,
  }),
  query: paginationQuerySchema,
};
