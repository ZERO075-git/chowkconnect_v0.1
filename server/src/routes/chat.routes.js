import { Router } from 'express';
import * as chatController from '../controllers/chat.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  contactsQuerySchema,
  conversationIdParamSchema,
  createConversationSchema,
  sendMessageSchema,
} from '../validators/chat.validator.js';

const router = Router();

router.use(authenticate);

router.get('/contacts', validate(contactsQuerySchema), chatController.getContacts);
router.get('/conversations', chatController.getConversations);
router.post('/conversations', validate(createConversationSchema), chatController.startConversation);
router.get(
  '/conversations/:id/messages',
  validate(conversationIdParamSchema),
  chatController.getMessages
);
router.post(
  '/conversations/:id/messages',
  validate(sendMessageSchema),
  chatController.sendMessage
);

export default router;
