import { z } from 'zod';
import { objectIdSchema, paginationQuerySchema } from './common.validator.js';

export const createConversationSchema = {
  body: z.object({
    recipientId: objectIdSchema,
    bookingId: objectIdSchema.optional(),
  }),
};

export const conversationIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  query: paginationQuerySchema,
};

export const sendMessageSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    body: z.string().trim().min(1, 'Message cannot be empty').max(1000),
    isQuickReply: z.boolean().optional().default(false),
  }),
};

export const contactsQuerySchema = {
  query: z.object({
    role: z.enum(['worker', 'hirer']).optional(),
    search: z.string().trim().max(60).optional(),
  }),
};
