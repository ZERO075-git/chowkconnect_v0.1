import { z } from 'zod';
import { ID_DOCUMENT_TYPES, SEARCH_RADII_KM, WORKER_SKILLS } from '../constants/enums.js';
import { geoPointInputSchema, objectIdSchema } from './common.validator.js';

const workExperienceItemSchema = z.object({
  roleTitle: z.string().trim().min(2).max(100),
  companyOrSite: z.string().trim().min(2).max(120),
  location: z.string().trim().max(100).optional().default(''),
  startDate: z.string().trim().max(30).optional().default(''),
  endDate: z.string().trim().max(30).optional().default(''),
  isCurrent: z.boolean().optional().default(false),
  description: z.string().trim().max(400).optional().default(''),
});

export const upsertWorkerProfileSchema = {
  body: z.object({
    displayName: z.string().trim().min(2).max(80),
    headline: z.string().trim().max(140).optional().default(''),
    bio: z.string().trim().max(600).optional().default(''),
    workExperience: z.array(workExperienceItemSchema).max(15).optional(),
    certifications: z.array(z.string().trim().min(2).max(100)).max(15).optional(),
    skills: z
      .array(z.enum(WORKER_SKILLS))
      .min(1, 'Select at least one skill')
      .max(10),
    experienceYears: z.coerce.number().int().min(0).max(60).default(0),
    dailyRate: z.coerce.number().min(100, 'Minimum daily rate is ₹100').max(50000),
    workingRadiusKm: z
      .coerce
      .number()
      .refine((v) => SEARCH_RADII_KM.includes(v), {
        message: 'Working radius must be 5, 10, or 20 km',
      })
      .default(10),
    location: geoPointInputSchema,
    locality: z
      .object({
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
    isAvailable: z.boolean().optional(),
  }),
};

export const toggleAvailabilitySchema = {
  body: z.object({
    isAvailable: z.boolean(),
  }),
};

export const uploadIdentityDocSchema = {
  body: z.object({
    docType: z.enum(ID_DOCUMENT_TYPES),
    docNumber: z.string().trim().min(4).max(32),
  }),
};

export const workerIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const discoverWorkersQuerySchema = {
  query: z.object({
    lat: z.coerce.number().min(-90).max(90),
    lng: z.coerce.number().min(-180).max(180),
    radiusKm: z
      .coerce
      .number()
      .refine((v) => SEARCH_RADII_KM.includes(v), {
        message: 'Radius must be 5, 10, or 20 km',
      })
      .default(10),
    skill: z.enum(WORKER_SKILLS).optional(),
    maxDailyRate: z.coerce.number().min(100).max(50000).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  }),
};
