import { z } from 'zod';
import { HIRER_TYPE } from '../constants/enums.js';
import { geoPointInputSchema, objectIdSchema } from './common.validator.js';

export const upsertHirerProfileSchema = {
  body: z.object({
    displayName: z.string().trim().min(2).max(80),
    hirerType: z.enum(Object.values(HIRER_TYPE)).default(HIRER_TYPE.HOUSEHOLD),
    companyName: z.string().trim().max(120).optional().default(''),
    gstNumber: z.string().trim().max(20).optional().default(''),
    defaultLocation: geoPointInputSchema.optional(),
    address: z
      .object({
        line1: z.string().trim().max(150).optional().default(''),
        area: z.string().trim().max(100).optional().default(''),
        city: z.string().trim().max(80).optional().default(''),
        state: z.string().trim().max(80).optional().default(''),
        pincode: z
          .string()
          .trim()
          .regex(/^\d{6}$/, 'Pincode must be 6 digits')
          .optional(),
      })
      .optional()
      .default({}),
  }),
};

export const hirerIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};
