import { Router } from 'express';
import { z } from 'zod';
import * as notificationController from '../controllers/notification.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { objectIdSchema, paginationQuerySchema } from '../validators/common.validator.js';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  validate({ query: paginationQuerySchema }),
  notificationController.getNotifications
);

router.patch('/read-all', notificationController.markAllAsRead);

router.patch(
  '/:id/read',
  validate({ params: z.object({ id: objectIdSchema }) }),
  notificationController.markAsRead
);

export default router;
