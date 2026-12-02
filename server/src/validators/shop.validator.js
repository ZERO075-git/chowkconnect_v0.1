import { z } from 'zod';
import { PRODUCT_UNITS, SEARCH_RADII_KM, SHOP_CATEGORIES } from '../constants/enums.js';
import { geoPointInputSchema, objectIdSchema, paginationQuerySchema } from './common.validator.js';

export const nearbyShopsQuerySchema = {
  query: paginationQuerySchema.extend({
    lat: z.coerce.number().min(-90).max(90).default(28.6139),
    lng: z.coerce.number().min(-180).max(180).default(77.209),
    radiusKm: z
      .coerce
      .number()
      .refine((v) => SEARCH_RADII_KM.includes(v), {
        message: 'Radius must be 5, 10, or 20 km',
      })
      .default(10),
    category: z.enum(SHOP_CATEGORIES).optional(),
    search: z.string().trim().max(80).optional(),
  }),
};

export const compareProductsQuerySchema = {
  query: z.object({
    query: z.string().trim().max(80).optional().default(''),
    category: z.enum(SHOP_CATEGORIES).optional(),
    lat: z.coerce.number().min(-90).max(90).default(28.6139),
    lng: z.coerce.number().min(-180).max(180).default(77.209),
    radiusKm: z
      .coerce
      .number()
      .refine((v) => SEARCH_RADII_KM.includes(v), {
        message: 'Radius must be 5, 10, or 20 km',
      })
      .default(20),
    inStockOnly: z.enum(['true', 'false']).optional(),
  }),
};

export const shopIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const createShopSchema = {
  body: z.object({
    name: z.string().trim().min(2).max(120),
    category: z.enum(SHOP_CATEGORIES),
    description: z.string().trim().max(400).optional().default(''),
    phone: z.string().trim().max(20).optional().default(''),
    location: geoPointInputSchema,
    address: z
      .object({
        line1: z.string().trim().max(150).optional().default(''),
        area: z.string().trim().max(100).optional().default(''),
        city: z.string().trim().max(80).optional().default(''),
        pincode: z.string().trim().max(10).optional().default(''),
      })
      .optional()
      .default({}),
    openingHours: z.string().trim().max(60).optional().default('08:30 AM – 08:30 PM'),
    isOpenNow: z.boolean().optional().default(true),
  }),
};

export const addShopProductSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    name: z.string().trim().min(2).max(140),
    brand: z.string().trim().max(80).optional().default(''),
    category: z.enum(SHOP_CATEGORIES),
    unit: z.enum(PRODUCT_UNITS).default('piece'),
    priceInr: z.coerce.number().min(1),
    mrpInr: z.coerce.number().min(1).optional(),
    inStock: z.boolean().default(true),
    stockQty: z.coerce.number().int().min(0).default(20),
    specs: z.string().trim().max(300).optional().default(''),
  }),
};

export const updateShopProductSchema = {
  params: z.object({
    shopId: objectIdSchema,
    productId: objectIdSchema,
  }),
  body: z.object({
    priceInr: z.coerce.number().min(1).optional(),
    inStock: z.boolean().optional(),
    stockQty: z.coerce.number().int().min(0).optional(),
  }),
};
